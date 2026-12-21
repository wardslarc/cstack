#!/usr/bin/env node
// cstack doctor: checks tools and hook wiring. Read-only. Usage: node doctor.mjs

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = join(here, "..", "..", "..");
const win = process.platform === "win32";

function version(cmd, args = ["--version"]) {
  try {
    const out = execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: win, timeout: 10000 });
    return out.split("\n").find(Boolean)?.trim() || "ok";
  } catch { return null; }
}

const TOOLS = [
  { name: "node", need: "required", hint: "https://nodejs.org" },
  { name: "git", need: "required", hint: "https://git-scm.com" },
  { name: "agy", need: "for Antigravity dispatch", hint: "Antigravity CLI" },
  { name: "npm", need: "dependency audit (Node projects)", hint: "comes with node" },
  { name: "gitleaks", need: "security-check: secrets", hint: "https://github.com/gitleaks/gitleaks#installing (or: brew install gitleaks / winget install gitleaks)" },
  { name: "osv-scanner", need: "security-check: dependencies", hint: "https://google.github.io/osv-scanner/installation/ (or: go install github.com/google/osv-scanner/v2/cmd/osv-scanner@latest)" },
  { name: "semgrep", need: "security-check: static analysis", hint: "pipx install semgrep (or: pip install semgrep)" },
];

console.log("Tools");
let missingRequired = false;
for (const t of TOOLS) {
  const v = version(t.name);
  console.log(`  ${v ? "ok     " : "missing"} ${t.name.padEnd(12)} ${v ? v.slice(0, 50) : `${t.need} → ${t.hint}`}`);
  if (!v && t.need === "required") missingRequired = true;
}

console.log("\nPlugin files");
const files = [
  ["hooks/hooks.json", "Claude Code guard wiring"],
  ["hooks.json", "Antigravity guard wiring (plugin root)"],
  ["hooks/guard.mjs", "guard script"],
  ["rules/AGENTS.md", "Antigravity always-on rule"],
  [".claude-plugin/plugin.json", "Claude Code manifest"],
  [".antigravity-plugin/plugin.json", "Antigravity manifest"],
];
const isPlugin = existsSync(join(pluginRoot, ".claude-plugin")) || existsSync(join(pluginRoot, ".antigravity-plugin"));
if (!isPlugin) console.log("  (running from the single-skill version: no hooks or manifests to check)");
else for (const [f, what] of files) console.log(`  ${existsSync(join(pluginRoot, f)) ? "ok     " : "missing"} ${f.padEnd(32)} ${what}`);

const guard = join(pluginRoot, "hooks", "guard.mjs");
if (existsSync(guard)) {
  console.log("\nGuard self-test");
  const run = (payload) => spawnSync(process.execPath, [guard], { input: JSON.stringify(payload), encoding: "utf8" });
  const cc = run({ tool_input: { command: "git push --force origin main" } });
  const ccOk = cc.status === 0 && /permissionDecision":"ask"/.test(cc.stdout);
  const ag = run({ toolCall: { args: { CommandLine: "rm -rf src" } } });
  const agOk = ag.status === 0 && /"decision":"deny"/.test(ag.stdout);
  const safe = run({ tool_input: { command: "npm test" } });
  const safeOk = safe.status === 0 && !safe.stdout;
  console.log(`  ${ccOk ? "ok  " : "FAIL"} Claude Code payload asks on force-push`);
  console.log(`  ${agOk ? "ok  " : "FAIL"} Antigravity payload denies rm -rf src`);
  console.log(`  ${safeOk ? "ok  " : "FAIL"} harmless command passes`);
  console.log("  Note: this tests the script. To confirm Antigravity actually calls it, ask Gemini to run `rm -rf cstack-guard-test` in a scratch folder: it should be refused.");
}

try {
  const real = realpathSync(pluginRoot);
  console.log(`\nThis copy lives at: ${real}`);
  console.log("Edits to another copy (your cstack git repo, or the other tool's install) don't show up here until you reinstall.");
} catch {}

process.exit(missingRequired ? 1 : 0);
