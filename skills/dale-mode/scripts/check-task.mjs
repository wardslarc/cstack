#!/usr/bin/env node
// cstack check-task: zero-token gate before a review.
// Checks a built task's branch against its brief: forbidden files, dependency changes, STATE.md edits, secrets.
// Writes a filtered diff (no lockfiles, proof files or generated assets) to .cstack/proof/NNN-diff.patch.
// Usage: node check-task.mjs <NNN> [project root]   Exit 1 on any FAIL. Read-only except the patch file.

import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const [num, rootArg] = process.argv.slice(2);
if (!num) { console.error("usage: node check-task.mjs <NNN> [project root]"); process.exit(2); }
const root = rootArg || process.cwd();
const tasksDir = join(root, ".cstack", "tasks");
const file = existsSync(tasksDir) && readdirSync(tasksDir).find(f => f.startsWith(num.padStart(3, "0") + "-") || f.startsWith(num + "-"));
if (!file) { console.error(`No task file for ${num} in .cstack/tasks/`); process.exit(2); }
const text = readFileSync(join(tasksDir, file), "utf8");

const git = (...args) => {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout;
};

// Latest report fields
const reports = [...text.matchAll(/^## Report(?: \(round \d+\))?\s*$/gm)];
if (!reports.length) { console.log(`FAIL ${file}: no ## Report yet`); process.exit(1); }
const lastReport = text.slice(reports.at(-1).index).split(/^## (?!Report)/m)[0];
const field = k => (lastReport.match(new RegExp(`^${k}:\\s*(\\S+)`, "im")) || [])[1];
const branch = field("branch");
const base = field("base");
if (!branch || !base) { console.log(`FAIL ${file}: report needs branch: and base:`); process.exit(1); }
const range = `${base}..${branch}`;

const results = [];
const add = (level, msg) => results.push({ level, msg });

let changed;
try { changed = git("diff", "--name-only", range).split("\n").filter(Boolean); }
catch (e) { console.log(`FAIL ${file}: ${e.message}`); process.exit(1); }

// 1. Don't touch
const dontLine = (text.match(/^-\s*Don'?t touch:\s*(.+)$/im) || [])[1] || "";
const forbidden = dontLine.split(/[,;]/).map(s => s.trim().replace(/^`|`$/g, "")).filter(s => s && !/^(none|n\/a|-)$/i.test(s));
const toRe = p => {
  if (!/[*?]/.test(p)) return new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\/$/, "")}(?:/.*)?$`);
  const re = p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\?/g, ".").replace(/\u0000/g, ".*");
  return new RegExp(`^${re}$`);
};
const forbiddenRes = forbidden.map(p => [p, toRe(p)]);
for (const f of changed) for (const [p, re] of forbiddenRes) if (re.test(f)) add("FAIL", `touched forbidden path ${f} (Don't touch: ${p})`);
const nonPaths = forbidden.filter(p => !/[\/.*]/.test(p));
if (nonPaths.length) add("note", `Don't touch has non-path entries (${nonPaths.join(", ")}): checked by name only, review by eye`);

// 2. Dependencies
const DEP_FILES = /(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|requirements[^/]*\.txt|poetry\.lock|pyproject\.toml|Pipfile(\.lock)?|go\.(mod|sum)|Cargo\.(toml|lock)|composer\.(json|lock)|Gemfile(\.lock)?)$/;
const depChanged = changed.filter(f => DEP_FILES.test(f));
if (depChanged.length) {
  const allowed = ((text.match(/No new dependencies unless listed here:\s*(.+)$/im) || [])[1] || "none").trim();
  if (/^(none|-|n\/a)$/i.test(allowed)) add("FAIL", `dependency files changed but the brief allows none: ${depChanged.join(", ")}`);
  else add("WARN", `dependency files changed (${depChanged.join(", ")}). Allowed: ${allowed}. Confirm nothing else was added.`);
}

// 3. Builder must not edit STATE.md
if (changed.some(f => f === ".cstack/STATE.md")) add("FAIL", "the builder edited .cstack/STATE.md (lead only)");

// 4. Secrets
let gitleaks = false;
try { execFileSync("gitleaks", ["version"], { stdio: "ignore", shell: process.platform === "win32" }); gitleaks = true; } catch {}
if (gitleaks) {
  let r = spawnSync("gitleaks", ["git", "--log-opts", range, "--redact", "--no-banner", "--exit-code", "1", "."], { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
  if (r.status !== 0 && r.status !== 1) r = spawnSync("gitleaks", ["detect", "--log-opts", range, "--redact", "--no-banner", "--exit-code", "1", "--source", "."], { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
  if (r.status === 1) add("FAIL", "gitleaks found a secret in the branch diff (run it yourself for details)");
  else if (r.status !== 0) add("WARN", "gitleaks failed to run; secrets not checked");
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
  add("note", "regex fallback only: install gitleaks for real secret scanning");
}

// 5. Filtered diff for the reviewer
const EXCLUDE = [
  "package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "poetry.lock", "Pipfile.lock", "go.sum", "Cargo.lock", "composer.lock", "Gemfile.lock",
  ".cstack/proof/**", "**/*.svg", "**/*.snap", "**/__snapshots__/**", "**/*.min.js", "**/*.map", "dist/**", "build/**", "**/*.png", "**/*.jpg", "**/*.webp",
].map(p => `:(exclude,glob)${p.includes("/") || p.startsWith("*") ? p : "**/" + p}`);
const patch = git("diff", range, "--", ".", ...EXCLUDE);
const stat = git("diff", "--shortstat", range, "--", ".", ...EXCLUDE).trim();
const proof = join(root, ".cstack", "proof");
mkdirSync(proof, { recursive: true });
const out = join(proof, `${file.match(/^\d+/)[0]}-diff.patch`);
writeFileSync(out, patch);

// Report
const fails = results.filter(r => r.level === "FAIL").length;
console.log(`${fails ? "FAIL" : "ok  "} ${file}  (${range}, ${changed.length} files changed)`);
for (const r of results) console.log(`  ${r.level.padEnd(4)} ${r.msg}`);
console.log(`  diff  ${stat || "no reviewable changes"} → ${out.replace(root + "/", "")}`);
process.exit(fails ? 1 : 0);
