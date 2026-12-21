#!/usr/bin/env node
// cstack lint-task: checks a task file is complete enough to hand off.
// Usage: node lint-task.mjs <task file> [more files...]   Exit 1 if any file fails.

import { readFileSync } from "node:fs";

const REQUIRED = ["Goal", "Context", "Do", "Don't", "Success check"];
const VAGUE = /^(tbd|todo|n\/a|none|\.\.\.|-|—)?$/i;

let failed = false;
const files = process.argv.slice(2);
if (!files.length) { console.error("usage: node lint-task.mjs <task file>..."); process.exit(2); }

for (const file of files) {
  const problems = [];
  let text;
  try { text = readFileSync(file, "utf8"); } catch { console.log(`FAIL ${file}: cannot read`); failed = true; continue; }

  const title = (text.match(/^#\s+(.*)$/m) || [])[1] || "";
  if (!/^\d+\s/.test(title)) problems.push("title must start with the task number: '# NNN <title>'");
  if (!/\[(gemini|claude)\]/i.test(title)) problems.push("title needs a [gemini] or [claude] tag");
  if (!/^depends on:/im.test(text)) problems.push("missing 'depends on:' line (write 'none' if none)");

  const sections = {};
  const parts = text.split(/^## /m).slice(1);
  for (const p of parts) {
    const [head, ...body] = p.split(/\r?\n/);
    const name = head.replace(/\s*\(round \d+\)\s*$/, "").trim();
    if (!(name in sections)) sections[name] = body.join("\n").trim();
  }
  for (const s of REQUIRED) {
    const body = sections[s] ?? sections[s.replace("'", "’")];
    if (body === undefined) problems.push(`missing section '## ${s}'`);
    else if (VAGUE.test(body.replace(/^[-\d.\s]*/, "").trim())) problems.push(`section '## ${s}' is empty or vague`);
  }
  const ctx = sections["Context"] || "";
  if (ctx && !/(^|[\s`'"(])[\w./-]+\.[a-z0-9]{1,6}\b|`[^`]*\/[^`]*`/i.test(ctx)) problems.push("Context should name at least one exact file path");
  const check = sections["Success check"] || "";
  if (check && check.length < 15) problems.push("Success check is too short to verify anything");

  if (problems.length) {
    failed = true;
    console.log(`FAIL ${file}`);
    for (const p of problems) console.log(`  - ${p}`);
  } else console.log(`ok   ${file}`);
}
process.exit(failed ? 1 : 0);
