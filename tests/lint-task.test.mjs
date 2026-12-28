import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { brief, project } from "./helpers.mjs";

const lint = (name, text, code, pattern) => test(name, async t => {
  const r = await project(t, { tasks: { "003-demo.md": text } }).run("lint-task.mjs", [".cstack/tasks/003-demo.md"]);
  assert.equal(r.code, code, r.out);
  assert.match(r.out, pattern);
});

describe("lint-task", { concurrency: 8 }, () => {
  lint("complete brief passes", brief(), 0, /^ok/);
  lint("missing tag", brief().replace(" [gemini]", ""), 1, /needs a \[gemini\] or \[claude\] tag/);
  lint("missing number", brief().replace("# 003 ", "# "), 1, /must start with the task number/);
  lint("missing depends on", brief().replace("depends on: none\n", ""), 1, /missing 'depends on:'/);
  lint("missing section", brief().replace("## Goal\nShow a demo.\n", ""), 1, /missing section '## Goal'/);
  lint("placeholder section", brief().replace("Show a demo.", "TBD"), 1, /'## Goal' is empty or vague/);
  lint("no file path in Context", brief().replace("src/a.js\n\n## Do", "the code\n\n## Do"), 1, /at least one exact file path/);
  lint("success check too short", brief().replace("node src/a.js exits 0", "it works"), 1, /too short/);
  test("one bad file fails the batch", async t => {
    const r = await project(t).run("lint-task.mjs", [".cstack/tasks/003-demo.md", "missing.md"]);
    assert.equal(r.code, 1);
    assert.match(r.out, /cannot read/);
  });
  test("no files exits 2", async t => assert.equal((await project(t).run("lint-task.mjs")).code, 2));
});
