#!/usr/bin/env node
// cstack destructive-command guard.
// Runs as a PreToolUse hook in Claude Code (Bash/PowerShell) and Antigravity (run_command).
// Claude Code: replies "ask" so Carls approves or cancels.
// Antigravity: exits 0 and replies "deny" with a reason (non-zero exits fail open in Antigravity), so Gemini stops and reports.
// Fails open: unreadable input lets the command through.

const SCRATCH = /^(?:\.\/)?(?:node_modules|dist|build|out|\.next|\.turbo|\.cache|coverage|tmp|\.tmp|target|__pycache__|\.cstack\/proof)(?:\/.*)?$/;

const RULES = [
  { re: /\bgit\s+push\b[^\n]*(?:\s--force\b|\s-f\b|\s--force-with-lease\b|\s\+\S)/, why: "force-push rewrites shared history" },
  { re: /\bgit\s+reset\s+--hard\b/, why: "git reset --hard throws away uncommitted work" },
  { re: /\bgit\s+clean\s+-[a-z]*f/i, why: "git clean -f deletes untracked files" },
  { re: /\bgit\s+(?:checkout|restore)\s+(?:--\s+)?\.(?:\s|$)/, why: "discards all local changes" },
  { re: /\bgit\s+restore\b[^\n]*--staged[^\n]*--worktree/, why: "discards staged and local changes" },
  { re: /\bgit\s+branch\s+-D\b/, why: "force-deletes a branch" },
  { re: /\bgit\s+stash\s+(?:drop|clear)\b/, why: "deletes stashed work" },
  { re: /\b(?:drop\s+(?:table|database|schema)|truncate\s+table)\b/i, why: "drops or empties database objects" },
  { re: /\bdelete\s+from\s+\w+\s*(?:;|$|"|')/i, why: "DELETE without a WHERE clause" },
  { re: /\bprisma\s+(?:migrate\s+reset|db\s+push\b[^\n]*--force-reset)|\bdrizzle-kit\s+drop\b/, why: "resets or drops the database" },
  { re: /\bfind\b[^\n]*\s-delete\b/, why: "find -delete removes files in bulk" },
  { re: /\bmkfs\b|\bdd\s+[^\n]*\bof=\/dev\//, why: "writes to a raw disk" },
  { re: /\bchmod\s+-R\s+777\b/, why: "makes everything world-writable" },
  { re: /\bdocker\s+(?:system|volume)\s+prune\b/, why: "deletes Docker data" },
  { re: /\bRemove-Item\b(?=[^\n]*-Recurse)(?=[^\n]*-Force)/i, why: "recursive forced delete" },
  { re: /\b(?:del|erase)\s+[^\n]*\/s\b|\b(?:rd|rmdir)\s+[^\n]*\/s\b/i, why: "recursive delete (Windows)" },
  { re: /\b(?:npm|pnpm|yarn)\s+publish\b/, why: "publishes a package publicly" },
  { re: /\b(?:vercel|netlify)\b[^\n]*--prod\b|\bfirebase\s+deploy\b/, why: "deploys to production" },
];

function rmRisk(cmd) {
  for (const part of cmd.split(/&&|\|\||;|\||\n/)) {
    const m = part.match(/\brm\s+((?:--?[a-zA-Z-]+\s+)+)(.+)/);
    if (!m) continue;
    const flags = m[1];
    if (!/(?:^|\s)-[a-zA-Z]*r|--recursive/i.test(flags)) continue;
    const targets = m[2].trim().split(/\s+/).filter(t => !t.startsWith("-"));
    const risky = targets.filter(t => !SCRATCH.test(t.replace(/^["']|["']$/g, "")));
    if (risky.length) return `recursive rm on ${risky.join(" ")}`;
  }
  return null;
}

// Pull the command out of either runtime's payload.
function readCommand(d) {
  const candidates = [
    d?.tool_input?.command,             // Claude Code
    d?.toolCall?.args?.CommandLine,     // Antigravity
    d?.toolCall?.args?.command,
    d?.tool_input?.CommandLine,
    d?.args?.CommandLine,
    d?.args?.command,
  ];
  return String(candidates.find(c => typeof c === "string" && c) ?? "");
}

function isAntigravity(d) {
  return Boolean(d?.toolCall) || process.argv.includes("--antigravity");
}

let input = "";
process.stdin.on("data", c => (input += c));
process.stdin.on("end", () => {
  let data;
  try { data = JSON.parse(input); } catch { process.exit(0); }
  const cmd = readCommand(data);
  if (!cmd) process.exit(0);
  const hit = RULES.find(r => r.re.test(cmd));
  const reason = hit ? hit.why : rmRisk(cmd);
  if (!reason) process.exit(0);

  const msg = `cstack guard: ${reason}.`;
  if (isAntigravity(data)) {
    process.stdout.write(JSON.stringify({ decision: "deny", reason: `${msg} Stop and report this command to the lead (or ask Carls to run it if you are the lead).` }));
    process.exit(0);
  }
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "ask",
      permissionDecisionReason: `${msg} Approve only if you meant this.`,
    },
  }));
  process.exit(0);
});
