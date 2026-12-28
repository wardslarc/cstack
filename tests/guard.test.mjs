import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const guard = fileURLToPath(new URL("../hooks/guard.mjs", import.meta.url));
const run = (input, args = []) => new Promise(done => {
  const p = spawn(process.execPath, [guard, ...args]);
  let out = "";
  p.stdout.on("data", d => (out += d));
  p.on("close", code => done({ code, out }));
  p.stdin.end(typeof input === "string" ? input : JSON.stringify(input));
});
const claude = command => run({ tool_input: { command } });

const STOPPED = [
  "git push --force origin main", "git push -f", "git push origin +main", "git reset --hard HEAD~1", "git clean -fd", "git checkout .", "git checkout -- .", "git restore .",
  "git branch -D old", "git stash drop", 'psql -c "DROP TABLE users"', 'psql -c "DELETE FROM users;"', "npx prisma migrate reset", "find . -name x -delete",
  "rm -rf src", "rm --recursive src", "npm test && rm -r src", "docker volume prune", "npm publish", "vercel deploy --prod",
];
const ALLOWED = [
  "git push origin main", "git status", "git checkout -b x", "git branch -d old", "npm test", "rm file.txt", "rm -rf node_modules", "rm -rf .next dist", 'psql -c "DELETE FROM users WHERE id = 1"', "vercel deploy",
];

describe("guard", { concurrency: 8 }, () => {
  for (const c of STOPPED) test(`stops: ${c}`, async () => {
    const r = await claude(c);
    assert.equal(r.code, 0);
    assert.equal(JSON.parse(r.out).hookSpecificOutput.permissionDecision, "ask");
  });
  for (const c of ALLOWED) test(`allows: ${c}`, async () => assert.deepEqual(await claude(c), { code: 0, out: "" }));
  test("Antigravity gets deny with exit 0", async () => {
    const r = await run({ toolCall: { args: { CommandLine: "rm -rf src" } } }, ["--antigravity"]);
    assert.equal(r.code, 0);
    assert.equal(JSON.parse(r.out).decision, "deny");
  });
  test("unreadable input lets the command through", async () => assert.deepEqual(await run("not json"), { code: 0, out: "" }));
});
