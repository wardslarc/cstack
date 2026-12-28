#!/usr/bin/env node
// cstack check-task: zero-token gate before a review.
// Checks a built task's branch against its brief: forbidden files, dependency changes, STATE.md edits, secrets.
// Writes a filtered diff (no lockfiles, proof files or generated assets) to .cstack/proof/NNN-diff.patch.
// If the task was built in another worktree and proof/ is gitignored, copies its NNN-* proof files here, so they outlive the worktree.
// Usage: node check-task.mjs <NNN> [project root]   Exit 1 on any FAIL. Writes only to .cstack/proof/.

import { readdirSync, existsSync, writeFileSync, mkdirSync, copyFileSync, statSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { currentBranch, isOwnFile, lastSection, onWorkBranch, readTask, taskBranch, worktrees } from "./task-files.mjs";

const [num, rootArg] = process.argv.slice(2);
if (!num) { console.error("usage: node check-task.mjs <NNN> [project root]"); process.exit(2); }
const root = rootArg || process.cwd();
const tasksDir = join(root, ".cstack", "tasks");
const file = existsSync(tasksDir) && readdirSync(tasksDir).find(f => f.startsWith(num.padStart(3, "0") + "-") || f.startsWith(num + "-"));
if (!file) { console.error(`No task file for ${num} in .cstack/tasks/`); process.exit(2); }
const trees = worktrees(root);
// The rules come from this checkout's brief, the report from wherever the builder left it.
const { brief, text } = readTask(root, file, trees);

const git = (...args) => {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout;
};

// Latest report fields
const report = lastSection(text, "Report");
if (!report) { console.log(`FAIL ${file}: no ## Report yet`); process.exit(1); }
const field = k => report.field(k).split(/\s/)[0];
const stop = msg => { console.log(`FAIL ${file}: ${msg}`); process.exit(1); };
const reported = { branch: field("branch"), base: field("base") };
if (!reported.branch || !reported.base) stop("report needs branch: and base:");

// Work out the range from git, not from the report: otherwise a report could hide commits from this check.
const branch = taskBranch(file);
if (reported.branch !== branch) stop(`report names branch ${reported.branch}, expected ${branch}`);
const here = currentBranch(root);
const statePath = join(root, ".cstack", "STATE.md");
const stateWork = existsSync(statePath) && (readFileSync(statePath, "utf8").match(/^work branch:\s*(\S+)\s*$/im) || [])[1];
const work = stateWork || here;
if (!work || work === branch) stop("cannot tell which branch this task merges into: set `work branch:` in STATE.md");
let base;
try { base = git("merge-base", `refs/heads/${work}`, `refs/heads/${branch}`).trim(); } catch (e) { stop(e.message); }
if (base === git("rev-parse", `refs/heads/${branch}`).trim()) stop(`${branch} has no commits that ${work} does not already have`);
if (!/^[0-9a-f]{7,40}$/i.test(reported.base) || spawnSync("git", ["merge-base", "--is-ancestor", reported.base, base], { cwd: root }).status !== 0)
  stop(`reported base ${reported.base} is not where ${branch} left ${work} (${base.slice(0, 12)})`);
const range = `${base}..refs/heads/${branch}`;

const results = [];
const add = (level, msg) => results.push({ level, msg });
if (!onWorkBranch(root, work)) add("WARN", `not on ${work}, so the brief may be the builder's own copy: switch to ${work} and rerun`);
const verdict = lastSection(text, "Review");
if (verdict && verdict.index > report.index && /^pass/i.test(verdict.field("result"))) add("WARN", "the task branch already carries a passed review: ignore it unless the lead wrote it");

let changed, fromRoot;
// Every changed path, unquoted and with both ends of a rename: fromRoot as git sees it, changed as seen from the project folder.
const prefix = git("rev-parse", "--show-prefix").trim();
try {
  fromRoot = git("diff", "--name-only", "--no-renames", "-z", range).split("\0").filter(Boolean);
  changed = fromRoot.map(f => (f.startsWith(prefix) ? f.slice(prefix.length) : `/${f}`));
}
catch (e) { console.log(`FAIL ${file}: ${e.message}`); process.exit(1); }

// 1. Don't touch
const dontLine = (brief.match(/^-\s*Don'?t touch:\s*(.+)$/im) || [])[1] || "";
const forbidden = dontLine.split(/[,;]/).map(s => s.trim().replace(/^`|`$/g, "")).filter(s => s && !/^(none|n\/a|-)$/i.test(s));
const toRe = p => {
  if (!/[*?]/.test(p)) return new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\/$/, "")}(?:/.*)?$`, "i");
  const re = p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\?/g, ".").replace(/\u0000/g, ".*");
  return new RegExp(`^${re}$`, "i");
};
// A brief may write a path from the project folder (also ../shared) or from the repo root: match both.
const forbiddenRes = forbidden.map(p => [p, [posix.join(prefix, p), posix.normalize(p)].map(x => toRe(x.replace(/^\//, "")))]);
for (const f of fromRoot) for (const [p, res] of forbiddenRes) if (res.some(re => re.test(f))) add("FAIL", `touched forbidden path ${f} (Don't touch: ${p})`);
const nonPaths = forbidden.filter(p => !/[\/.*]/.test(p));
if (nonPaths.length) add("note", `Don't touch has non-path entries (${nonPaths.join(", ")}): checked by name only, review by eye`);

// 2. Dependencies
const DEP_FILES = /(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|requirements[^/]*\.txt|poetry\.lock|pyproject\.toml|Pipfile(\.lock)?|go\.(mod|sum)|Cargo\.(toml|lock)|composer\.(json|lock)|Gemfile(\.lock)?)$/;
const depChanged = changed.filter(f => DEP_FILES.test(f));
if (depChanged.length) {
  const allowed = ((brief.match(/No new dependencies unless listed here:\s*(.+)$/im) || [])[1] || "none").trim();
  if (/^(none|-|n\/a)$/i.test(allowed)) add("FAIL", `dependency files changed but the brief allows none: ${depChanged.join(", ")}`);
  else add("WARN", `dependency files changed (${depChanged.join(", ")}). Allowed: ${allowed}. Confirm nothing else was added.`);
}

const outside = changed.filter(f => f.startsWith("/"));
if (outside.length) add("WARN", `${outside.length} changed file(s) outside this project folder: ${outside.slice(0, 5).join(", ")}`);

// 3. Builder must not edit STATE.md, the plan or another task: a pass written there would look like the lead's after the merge
// (at any depth: a repo can hold several cstack projects)
for (const f of fromRoot) if (/(?:^|\/)\.cstack\/(?:state\.md|plan\.md|decisions\.md|tasks\/.*)$/i.test(f) && f !== `${prefix}.cstack/tasks/${file}`) add("FAIL", `the builder edited ${f} (lead only)`);

// In its own task file it may only add reports: the brief above them has to stay as the lead wrote it
// null only when the file does not exist at that commit. A version that exists but cannot be read stops the check.
const show = ref => {
  if (!git("ls-tree", ref, "--", `.cstack/tasks/${file}`)) return null;
  try { return git("show", `${ref}:./.cstack/tasks/${file}`); } catch { stop(`cannot read the task file at ${ref}, so its history is not checked`); }
};
const briefPart = s => s.split(/^## (?:Report|Review)\b/im)[0].replace(/\r\n/g, "\n").trim();
const before = show(base), after = show(`refs/heads/${branch}`);
if (after === null && before !== null) add("FAIL", "the builder deleted its own task file");
if (after !== null && ![before, brief].some(s => s !== null && briefPart(s) === briefPart(after))) add("FAIL", "the brief was changed on the task branch (lead only, on the work branch)");
// Every review ever committed on this branch, or in the lead's copy, must still be there word for word, with nothing added inside it
const reviews = t => t.replace(/\r\n/g, "\n").split(/^(?=## )/m).filter(x => /^## Review\b/i.test(x)).map(x => x.trim());
const kept = reviews(after ?? text);
const past = git("rev-list", "--full-history", range, "--", `.cstack/tasks/${file}`).split("\n").filter(Boolean).map(show);
const lost = new Set([before, brief, ...past].filter(t => t !== null).flatMap(reviews).filter(r => !kept.includes(r)));
if (lost.size) add("WARN", `${lost.size} earlier review(s) of this task were changed or removed on the task branch: find out who did it before you pass it`);

// 4. Secrets
let gitleaks = false;
try { execFileSync("gitleaks", ["version"], { stdio: "ignore", shell: process.platform === "win32" }); gitleaks = true; } catch {}
if (gitleaks) {
  let r = spawnSync("gitleaks", ["git", "--log-opts", range, "--redact", "--no-banner", "--exit-code", "1", "."], { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
  if (r.status !== 0 && r.status !== 1) r = spawnSync("gitleaks", ["detect", "--log-opts", range, "--redact", "--no-banner", "--exit-code", "1", "--source", "."], { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
  if (r.status === 1) add("FAIL", "gitleaks found a secret in the branch diff (run it yourself for details)");
  else if (r.status !== 0) add("WARN", "NOT SCANNED for secrets: gitleaks failed to run");
  else add("ok", "gitleaks: no secrets in the branch diff");
} else {
  const added = git("diff", "--unified=0", range).split("\n").filter(l => l.startsWith("+") && !l.startsWith("+++"));
  const PATTERNS = [
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
    [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
    [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, "GitHub token"],
    [/\bsk_live_[A-Za-z0-9]{16,}\b/, "Stripe live key"],
    [/\bAIza[0-9A-Za-z_-]{35}\b/, "Google API key"],
    [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, "Slack token"],
    [/(api[_-]?key|secret|token|password|passwd)\s*[:=]\s*["'][^"'\s]{12,}["']/i, "hardcoded credential"],
  ];
  const hits = new Set();
  for (const l of added) for (const [re, name] of PATTERNS) if (re.test(l)) hits.add(name);
  if (hits.size) add("FAIL", `possible secret in added lines: ${[...hits].join(", ")}`);
  add("WARN", "NOT SCANNED for secrets: gitleaks is missing, only a basic pattern check ran");
}

// 5. Filtered diff for the reviewer
const EXCLUDE = [
  "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "poetry.lock", "Pipfile.lock", "go.sum", "Cargo.lock", "composer.lock", "Gemfile.lock",
  ".cstack/proof/**", "**/*.svg", "**/*.snap", "**/__snapshots__/**", "**/*.min.js", "**/*.map", "dist/**", "build/**", "**/*.png", "**/*.jpg", "**/*.webp",
].map(p => `:(top,exclude,glob)${p.startsWith("*") ? p : p.includes("/") ? prefix + p : "**/" + p}`);
const patch = git("diff", range, "--", ":/", ...EXCLUDE);
const stat = git("diff", "--shortstat", range, "--", ":/", ...EXCLUDE).trim();
const proof = join(root, ".cstack", "proof");
mkdirSync(proof, { recursive: true });
const out = join(proof, `${file.match(/^\d+/)[0]}-diff.patch`);
writeFileSync(out, patch);

// 6. Keep gitignored proof from another worktree. Tracked proof arrives with the merge, so copying it would block that merge.
const tree = trees.get(branch);
const from = tree && join(tree, ".cstack", "proof");
if (from && existsSync(from) && realpathSync(from) !== realpathSync(proof)) {
  const id = file.match(/^\d+/)[0];
  let copied = 0;
  for (const f of readdirSync(from).filter(f => f.startsWith(`${id}-`) && f !== `${id}-diff.patch` && f !== `${id}-review.log`)) {
    const src = join(from, f), dest = join(proof, f);
    if (!isOwnFile(tree, src) || lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink() || spawnSync("git", ["check-ignore", "-q", dest], { cwd: root }).status !== 0) continue;
    if (existsSync(dest) && statSync(dest).mtimeMs >= statSync(src).mtimeMs) continue;
    copyFileSync(src, dest);
    copied++;
  }
  if (copied) add("note", `copied ${copied} proof file(s) from ${tree}`);
}

// Report
const fails = results.filter(r => r.level === "FAIL").length;
const warns = results.some(r => r.level === "WARN");
console.log(`${fails ? "FAIL" : warns ? "WARN" : "ok  "} ${file}  (${base.slice(0, 12)}..${branch}, ${changed.length} files changed)`);
for (const r of results) console.log(`  ${r.level.padEnd(4)} ${r.msg}`);
console.log(`  diff  ${stat || "no reviewable changes"} → ${out.replace(root + "/", "")}`);
process.exit(fails ? 1 : 0);
