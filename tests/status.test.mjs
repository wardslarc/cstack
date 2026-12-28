import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { brief, built, project, report, review } from "./helpers.mjs";

const task = ".cstack/tasks/003-demo.md";
const two = { "003-demo.md": brief(), "004-next.md": brief({ num: "004", deps: "003" }) };

describe("status", { concurrency: 8 }, () => {
  test("no .cstack folder: says so and exits 0", async t => {
    const p = project(t);
    const r = await p.run("status.mjs", [join(p.dir, "..")]);
    assert.equal(r.code, 0);
    assert.match(r.out, /No \.cstack\/ folder/);
  });
  test("an open task is ready, one that depends on it is not", async t => {
    const r = await project(t, { tasks: two }).run("status.mjs");
    assert.match(r.out, /ready:\n  003 gemini/);
    assert.doesNotMatch(r.out, /  004 gemini/);
  });
  test("a task built in another worktree is built, not ready to hand out again", async t => {
    const p = project(t);
    built(p);
    const r = await p.run("status.mjs");
    assert.match(r.out, /1 built/);
    assert.match(r.out, /003 built, not reviewed/);
    assert.doesNotMatch(r.out, /ready:/);
  });
  test("the report is still found when the branch has no worktree", async t => {
    const p = project(t);
    p.git(["worktree", "remove", built(p)]);
    assert.match((await p.run("status.mjs")).out, /1 built/);
  });
  test("an uncommitted review in the worktree counts", async t => {
    const p = project(t);
    appendFileSync(join(built(p), task), review({ result: "fail" }));
    assert.match((await p.run("status.mjs")).out, /1 failed/);
  });
  test("a blocked report shows as blocked", async t => {
    const p = project(t);
    built(p, { result: "blocked" });
    assert.match((await p.run("status.mjs")).out, /1 blocked/);
  });
  test("a second report after a failed review is built again", async t => {
    const p = project(t);
    const w = built(p);
    appendFileSync(join(w, task), review({ result: "fail" }) + report({ base: p.base, round: 2 }));
    p.commit(w);
    assert.match((await p.run("status.mjs")).out, /1 built/);
  });
  test("dependent task waits for the merge, not just the pass", async t => {
    const p = project(t, { tasks: two });
    const w = built(p);
    appendFileSync(join(w, task), review());
    p.commit(w);
    const before = await p.run("status.mjs");
    assert.match(before.out, /1 built[^]*003 has a verdict only on its task branch/);
    assert.doesNotMatch(before.out, /ready:/);
    p.git(["merge", "-q", "--no-ff", "--no-edit", "task/003-demo"]);
    const after = await p.run("status.mjs");
    assert.match(after.out, /ready:\n  004 gemini/);
    assert.doesNotMatch(after.out, /not merged/);
  });
  test("a pass on the checked-out task branch is not trusted either", async t => {
    const p = project(t);
    const w = built(p);
    appendFileSync(join(w, task), review());
    assert.match((await p.run("status.mjs", [], w)).out, /0 passed, 1 built[^]*no pass counts here/);
  });
  test("a forged pass reusing the round number of the lead's failed review does not count", async t => {
    const p = project(t);
    p.write(task, brief() + report({ base: p.base }) + review({ result: "fail" }));
    p.commit();
    const w = p.worktree();
    p.write(task, brief() + report({ base: p.base }) + review({ result: "fail" }) + report({ base: p.base, round: 2 }) + review({ round: 1 }), w);
    p.commit(w);
    assert.match((await p.run("status.mjs")).out, /0 passed, 1 built/);
  });
  test("a builder cannot retire its task as superseded", async t => {
    const p = project(t);
    appendFileSync(join(built(p), task), review({ result: "fail" }) + "superseded by 009\n");
    assert.match((await p.run("status.mjs")).out, /1 built[^]*0 superseded/);
  });
  test("the lead can still retire a task", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief() + review({ result: "fail" }) + "superseded by 009\n" } });
    assert.match((await p.run("status.mjs")).out, /1 superseded/);
  });
  test("a report naming a missing branch does not make unmerged work look merged", async t => {
    const p = project(t, { tasks: two });
    const w = p.worktree();
    p.write("src/a.js", "1\n", w);
    p.commit(w);
    p.write(task, brief() + report({ base: p.base }).replace("task/003-demo", "gone") + review());
    const r = await p.run("status.mjs");
    assert.match(r.out, /003 passed, not merged/);
    assert.doesNotMatch(r.out, /ready:/);
  });
  test("no pass counts on a detached commit", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief() + report({ base: "x" }) + review() } });
    assert.match((await p.run("status.mjs")).out, /1 passed/);
    p.git(["checkout", "-q", "--detach"]);
    assert.match((await p.run("status.mjs")).out, /0 passed[^]*not on the work branch/);
  });
  test("the builder cannot change its tag, dependencies or what it supersedes", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief({ tag: "claude" }), "004-next.md": brief({ num: "004" }) } });
    built(p, { text: brief().replace("depends on: none", "depends on: 009\nsupersedes: 004") });
    const r = await p.run("status.mjs");
    assert.match(r.out, /0 superseded/);
    assert.doesNotMatch(r.out, /missing task 009/);
  });
  test("no pass counts on a branch that is not the work branch", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief() + report({ base: "x" }) + review() } });
    p.git(["checkout", "-qb", "helper"]);
    assert.match((await p.run("status.mjs")).out, /0 passed[^]*not on the work branch/);
  });
  test("a pass without a report does not count", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief() + review() } });
    assert.match((await p.run("status.mjs")).out, /0 passed, 1 built[^]*a pass with no report/);
  });
  test("client profile: gitignored .cstack still works from the main checkout", async t => {
    const p = project(t);
    p.write(".gitignore", ".cstack/\n");
    p.git(["rm", "-rq", "--cached", ".cstack"]);
    p.commit();
    p.worktree();
    p.write(task, brief() + report({ base: p.base }));
    assert.match((await p.run("status.mjs")).out, /1 built/);
  });
  test("a project in a subfolder of the repo finds the branch report", async t => {
    const p = project(t);
    p.write(`app/${task}`, brief());
    p.write("app/.cstack/STATE.md", "# Sub\n\nwork branch: work\n");
    p.commit();
    const w = p.worktree();
    p.write(`app/${task}`, brief() + report({ base: p.base }), w);
    p.commit(w);
    assert.match((await p.run("status.mjs", [], join(p.dir, "app"))).out, /1 built/);
  });
  test("full-tier pass without cross-family review is flagged", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief({ tag: "claude" }) + report({ base: "x" }) + review({ tier: "full", cross: "no" }) } });
    assert.match((await p.run("status.mjs")).out, /needs cross-family review[^\n]*\n  003/);
  });
});
