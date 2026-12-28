// Shared by status.mjs and check-task.mjs: finds the newest copy of a task file.
// A builder commits its report on task/NNN-slug, often in another worktree, so the copy in this checkout can be behind.

import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";
import { spawnSync } from "node:child_process";

const git = (root, ...args) => {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
};

// branch name -> this project's folder inside the worktree that has it checked out
export function worktrees(root) {
  const prefix = (git(root, "rev-parse", "--show-prefix") || "").trim();
  const map = new Map();
  for (const entry of (git(root, "worktree", "list", "--porcelain") || "").split(/\n\n+/)) {
    const path = entry.match(/^worktree (.*)$/m)?.[1];
    const branch = entry.match(/^branch refs\/heads\/(.*)$/m)?.[1];
    if (path && branch) map.set(branch, join(path, prefix));
  }
  return map;
}

// True only for a regular file that really sits inside dir. A builder controls its worktree, so a link there could point anywhere.
export function isOwnFile(dir, path) {
  try { return lstatSync(path).isFile() && realpathSync(path).startsWith(realpathSync(dir) + sep); }
  catch { return false; }
}

export const taskBranch = file => `task/${file.replace(/\.md$/, "")}`;
export const currentBranch = root => (git(root, "branch", "--show-current") || "").trim();
// The lead's own files are only on the work branch. On a task branch, any other branch or a detached commit, they may be a builder's copies.
export function onWorkBranch(root, work) {
  if (git(root, "rev-parse", "--git-dir") === null) return true; // not a git project: there is only one copy
  const here = currentBranch(root);
  return here !== "" && !here.startsWith("task/") && (!work || here === work);
}

// The last "## Report" or "## Review" section. Both scripts must use this one parser, so they can never disagree about a file.
export function lastSection(text, name) {
  const re = new RegExp(`^## ${name}(?: \\(round (\\d+)\\))?\\s*$`, "gim");
  let m, last = null;
  while ((m = re.exec(text))) last = { index: m.index, round: Number(m[1] || 1) };
  if (!last) return null;
  const rest = text.slice(last.index + 1);
  const end = rest.search(/^## /m);
  const body = end === -1 ? rest : rest.slice(0, end);
  const field = k => (body.match(new RegExp(`^${k}:\\s*(.*)$`, "im")) || [])[1]?.trim() ?? "";
  return { ...last, field };
}

const rounds = text => (text.match(/^## (?:Report|Review)\b/gim) || []).length;

// Returns { brief, text }. brief is this checkout's copy: trust it for rules and for a passed review. The rest is the builder's word.
// text is the copy with the most report and review rounds;
// on a tie this checkout wins, then the task's worktree, then the branch's last commit.
export function readTask(root, file, trees = worktrees(root)) {
  const rel = `.cstack/tasks/${file}`;
  const brief = readFileSync(join(root, rel), "utf8");
  const branch = taskBranch(file);
  const copies = [brief];
  const tree = trees.get(branch);
  if (tree && isOwnFile(tree, join(tree, rel))) copies.push(readFileSync(join(tree, rel), "utf8"));
  const committed = git(root, "show", `refs/heads/${branch}:./${rel}`);
  if (committed !== null) copies.push(committed);
  return { brief, text: copies.reduce((best, c) => (rounds(c) > rounds(best) ? c : best)) };
}
