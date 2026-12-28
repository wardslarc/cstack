// Shared by the script tests: a throwaway cstack project in a git repo, and a runner that never touches this repo.
import { execFile, execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = fileURLToPath(new URL("../skills/dale-mode/scripts/", import.meta.url));
const gitPath = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
const gitEnv = { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };

export const brief = ({ num = "003", tag = "gemini", deps = "none", dont = "none", allowed = "none" } = {}) => `# ${num} Demo [${tag}]

depends on: ${deps}

## Goal
Show a demo.

## Context
- Read: src/a.js

## Do
1. Write it.

## Don't
- Don't touch: ${dont}
- No new dependencies unless listed here: ${allowed}

## Success check
node src/a.js exits 0
`;
export const report = ({ num = "003", base, result = "done", round = 1 }) =>
  `\n## Report (round ${round})\nresult: ${result}\nbuilt by: gemini\nbranch: task/${num}-demo\nbase: ${base}\nattempts: 1\nsessions: 1\n`;
export const review = ({ result = "pass", tier = "light", cross = "yes", round = 1 } = {}) =>
  `\n## Review (round ${round})\nresult: ${result}\ntier: ${tier}\nreviewer: claude\ncross-family: ${cross}\n`;

// gitleaks: exit code of a stand-in (0 clean, 1 found a secret, 2 crash), or null for "not installed"
export function project(t, { tasks = { "003-demo.md": brief() }, ignore = "", gitleaks = 0 } = {}) {
  const top = mkdtempSync(join(tmpdir(), "cstack-test-"));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const bin = join(top, "bin"), dir = join(top, "main");
  mkdirSync(bin);
  symlinkSync(gitPath, join(bin, "git"));
  if (gitleaks !== null) {
    writeFileSync(join(bin, "gitleaks"), `#!/bin/sh\n[ "$1" = version ] && exit 0\nexit ${gitleaks}\n`);
    chmodSync(join(bin, "gitleaks"), 0o755);
  }
  const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: top, ...gitEnv };
  // The scripts only see git and the stand-in, never the machine's own gitleaks.
  const scriptEnv = { ...env, PATH: bin };
  const git = (args, cwd = dir) => execFileSync(gitPath, args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const write = (path, text, root = dir) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
  mkdirSync(dir);
  git(["init", "-qb", "work"]);
  write(".gitignore", ignore);
  write(".cstack/STATE.md", "# Demo project\n\nprofile: work\nwork branch: work\nnext: build 003\n");
  for (const [name, text] of Object.entries(tasks)) write(`.cstack/tasks/${name}`, text);
  git(["add", "-A"]);
  git(["commit", "-qm", "base"]);
  return {
    dir, git, write, base: git(["rev-parse", "HEAD"]),
    commit: (cwd = dir) => { git(["add", "-A"], cwd); git(["commit", "-qm", "change"], cwd); },
    worktree: (num = "003") => { const w = join(top, `main-${num}`); git(["worktree", "add", "-q", w, "-b", `task/${num}-demo`, "work"]); return w; },
    run: (name, args = [], cwd = dir) => new Promise(done => execFile(process.execPath, [join(scripts, name), ...args], { cwd, env: scriptEnv },
      (err, stdout, stderr) => done({ code: err ? err.code : 0, out: stdout + stderr }))),
  };
}

// A task built in its own worktree: code, extra files and report committed on the task branch.
export function built(p, { files = { "src/a.js": "console.log(1)\n" }, text = brief(), ...rest } = {}) {
  const w = p.worktree();
  for (const [f, body] of Object.entries(files)) p.write(f, body, w);
  p.write(".cstack/tasks/003-demo.md", text + report({ base: p.base, ...rest }), w);
  p.commit(w);
  return w;
}
