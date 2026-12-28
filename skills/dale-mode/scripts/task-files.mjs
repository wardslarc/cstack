// Shared by status.mjs and check-task.mjs: finds the newest copy of a task file.
// A builder commits its report on task/NNN-slug, often in another worktree, so the copy in this checkout can be behind.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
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

const rounds = text => (text.match(/^## (?:Report|Review)\b/gm) || []).length;

// Returns { brief, text }. brief is this checkout's copy. text is the copy with the most report and review rounds;
// on a tie this checkout wins, then the task's worktree, then the branch's last commit.
export function readTask(root, file, trees = worktrees(root)) {
  const rel = `.cstack/tasks/${file}`;
  const brief = readFileSync(join(root, rel), "utf8");
  const branch = `task/${file.replace(/\.md$/, "")}`;
  const copies = [brief];
  const tree = trees.get(branch);
  if (tree && existsSync(join(tree, rel))) copies.push(readFileSync(join(tree, rel), "utf8"));
  const committed = git(root, "show", `refs/heads/${branch}:./${rel}`);
  if (committed !== null) copies.push(committed);
  return { brief, text: copies.reduce((best, c) => (rounds(c) > rounds(best) ? c : best)) };
}
