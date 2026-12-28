#!/usr/bin/env node
// cstack doctor: checks tools and hook wiring. Read-only. Usage: node doctor.mjs

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, realpathSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "./check-ui.mjs";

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
  { name: "claude", need: "lead in Claude Code (optional if Antigravity leads)", hint: "https://docs.anthropic.com/en/docs/claude-code" },
  { name: "agy", need: "for Antigravity dispatch and fallback lead", hint: "Antigravity CLI" },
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

console.log("\nUI check (check-ui.mjs, used by Claude Code and Antigravity)");
const browser = findBrowser();
console.log(browser ? `  ok       ${browser}` : "  missing  no Chrome or Chromium: npx playwright install chromium-headless-shell");

// Browser MCP and lead-grade models (Antigravity)
if (version("agy")) {
  console.log("\nAntigravity browser");
  try {
    const out = execFileSync("agy", ["mcp", "list"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: win, timeout: 15000 });
    const row = out.split("\n").find(l => /playwright|browser/i.test(l));
    if (!row) console.log("  missing  no Playwright/browser MCP: check-ui.mjs takes screenshots without it");
    else if (/disabled/i.test(row)) console.log(`  disabled ${row.trim().split(/\s+/)[0]}: only needed for browsing by hand; check-ui.mjs takes screenshots without it`);
    else console.log(`  ok       ${row.trim().split(/\s+/)[0]} enabled`);
  } catch { console.log("  unknown  `agy mcp list` failed"); }

  console.log("\nAntigravity lead-grade models");
  try {
    const out = execFileSync("agy", ["models"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: win, timeout: 20000 });
    const ids = out.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "").split(/[\r\n]+/)
      .map(l => l.trim().match(/^([a-z0-9][a-z0-9._-]+)\s+\S/i)?.[1])
      .filter(Boolean);
    const flagship = ids.filter(id => /(?:neon|carbon|pro|ultra)/i.test(id) && !/orchestrator/i.test(id));
    const orchestrators = ids.filter(id => /orchestrator/i.test(id));
    const claude = ids.filter(id => /^claude-/i.test(id));
    console.log(`  ${flagship.length ? "ok     " : "missing"} flagship reasoning   ${flagship.length ? `${flagship.length} available (high-risk builds & full reviews)` : "none listed"}`);
    console.log(`  ${orchestrators.length ? "ok     " : "missing"} orchestrator         ${orchestrators.length ? `${orchestrators.length} available (lead & routine builds)` : "none listed"}`);
    console.log(`  ${claude.length ? "ok     " : "none   "} third-party Claude   ${claude.length ? `${claude.length} available (Tier-2 full-diff review only)` : "not on this plan (Tier-3 Gemini review still works)"}`);
  } catch { console.log("  unknown  `agy models` failed"); }
}

// Inline template copies must match references/templates.md
const skillsDir = join(here, "..", "..");
const block = (txt, head) => {
  const m = txt.match(new RegExp("```markdown\\n(" + head + "[\\s\\S]*?)```"));
  return m ? m[1].trim() : null;
};
const tplPath = join(here, "..", "references", "templates.md");
if (existsSync(tplPath)) {
  console.log("\nTemplate copies");
  const tpl = readFileSync(tplPath, "utf8");
  const pairs = [["## Report \\(round N\\)", "build-task"], ["## Review \\(round N\\)", "review"]];
  for (const [head, skill] of pairs) {
    const candidates = [join(skillsDir, skill, "SKILL.md"), join(here, "..", "helpers", `${skill}.md`)];
    const path = candidates.find(existsSync);
    const a = block(tpl, head), b = path ? block(readFileSync(path, "utf8"), head) : null;
    const name = head.replace(/\\/g, "");
    console.log(`  ${a && b && a === b ? "ok     " : "DRIFT  "} ${name} in ${skill} ${a && b && a === b ? "matches templates.md" : "differs from templates.md: copy it over"}`);
  }
}

try {
  const real = realpathSync(pluginRoot);
  console.log(`\nThis copy lives at: ${real}`);
  console.log("Edits to another copy (your cstack git repo, or the other tool's install) don't show up here until you reinstall.");
} catch {}

process.exit(missingRequired ? 1 : 0);
