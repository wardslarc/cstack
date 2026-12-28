import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { brief, built, project, report, review } from "./helpers.mjs";

const setup = (t, { briefOpts, ...opts } = {}, build = {}) => {
  const text = brief(briefOpts);
  const p = project(t, { tasks: { "003-demo.md": text }, ...opts });
  return { p, w: built(p, { text, ...build }) };
};
const verdict = (name, code, pattern, opts, build) => test(name, async t => {
  const { p } = setup(t, opts, build);
  const r = await p.run("check-task.mjs", ["003"]);
  assert.equal(r.code, code, r.out);
  assert.match(r.out, pattern);
});

describe("check-task", { concurrency: 8 }, () => {
  verdict("clean task passes from the main checkout", 0, /^ok   003-demo/);
  test("from the task's worktree it warns that the brief is the builder's copy", async t => {
    const { p, w } = setup(t);
    const r = await p.run("check-task.mjs", ["003"], w);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^WARN 003[^]*the builder's own copy/);
  });
  test("a report naming another branch fails", async t => {
    const p = project(t);
    const w = p.worktree();
    p.git(["branch", "harmless"]);
    p.write(".cstack/tasks/003-demo.md", brief() + report({ base: p.base }).replace("task/003-demo", "harmless"), w);
    p.commit(w);
    const r = await p.run("check-task.mjs", ["003"]);
    assert.equal(r.code, 1);
    assert.match(r.out, /expected task\/003-demo/);
  });
  test("a report with a later base cannot hide earlier commits", async t => {
    const p = project(t);
    const w = p.worktree();
    p.write(".cstack/STATE.md", "hidden edit\n", w);
    p.commit(w);
    p.write(".cstack/tasks/003-demo.md", brief() + report({ base: p.git(["rev-parse", "HEAD"], w) }), w);
    p.commit(w);
    const r = await p.run("check-task.mjs", ["003"]);
    assert.equal(r.code, 1);
    assert.match(r.out, /is not where task\/003-demo left work/);
  });
  test("still works after the work branch moves on", async t => {
    const { p } = setup(t);
    p.write("other.js", "1\n");
    p.commit();
    const r = await p.run("check-task.mjs", ["003"]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /2 files changed/);
  });
  test("a passed review already on the branch is pointed out", async t => {
    const { p, w } = setup(t);
    appendFileSync(join(w, ".cstack/tasks/003-demo.md"), review());
    assert.match((await p.run("check-task.mjs", ["003"])).out, /already carries a passed review/);
  });
  for (const [name, text] of [["lowercase heading", review().replace("## Review", "## review")], ["a decoy before it", review({ result: "fail" }) + review()]])
    test(`a passed review is pointed out: ${name}`, async t => {
      const { p, w } = setup(t);
      appendFileSync(join(w, ".cstack/tasks/003-demo.md"), text);
      assert.match((await p.run("check-task.mjs", ["003"])).out, /already carries a passed review/);
    });
  test("linked proof and a builder's review log are not copied", async t => {
    const { p, w } = setup(t, { ignore: ".cstack/proof/\n" });
    p.write("secret.txt", "private\n");
    p.write(".cstack/proof/003-review.log", "exit 0\n", w);
    symlinkSync(join(p.dir, "secret.txt"), join(w, ".cstack/proof/003-check.log"));
    await p.run("check-task.mjs", ["003"]);
    assert.ok(!existsSync(join(p.dir, ".cstack/proof/003-check.log")));
    assert.ok(!existsSync(join(p.dir, ".cstack/proof/003-review.log")));
  });
  test("a linked proof folder is not copied", async t => {
    const { p, w } = setup(t, { ignore: ".cstack/proof\n" });
    p.write("../outside/003-check.log", "private\n");
    symlinkSync(join(p.dir, "../outside"), join(w, ".cstack/proof"));
    await p.run("check-task.mjs", ["003"]);
    assert.ok(!existsSync(join(p.dir, ".cstack/proof/003-check.log")));
  });
  test("no report yet fails", async t => {
    const r = await project(t).run("check-task.mjs", ["003"]);
    assert.equal(r.code, 1);
    assert.match(r.out, /no ## Report yet/);
  });
  test("unknown task exits 2", async t => assert.equal((await project(t).run("check-task.mjs", ["099"])).code, 2));

  verdict("forbidden folder", 1, /touched forbidden path src\/a\.js/, { briefOpts: { dont: "`src/`" } });
  verdict("forbidden glob", 1, /touched forbidden path src\/a\.js/, { briefOpts: { dont: "src/**" } });
  verdict("the builder cannot loosen its own brief", 1, /touched forbidden path/, { briefOpts: { dont: "src/" } }, { text: brief() });
  verdict("dependency change the brief does not allow", 1, /the brief allows none/, {}, { files: { "package.json": "{}\n" } });
  verdict("allowed dependency change is a warning", 0, /^WARN 003[^]*Allowed: zod/, { briefOpts: { allowed: "zod" } }, { files: { "package.json": "{}\n" } });
  verdict("STATE.md edit", 1, /edited \.cstack\/STATE\.md/, {}, { files: { ".cstack/STATE.md": "x\n" } });

  verdict("a pass written into another task", 1, /edited \.cstack\/tasks\/004-next\.md/, {}, { files: { ".cstack/tasks/004-next.md": brief({ num: "004" }) + review() } });
  for (const f of ["plan.md", "decisions.md"]) verdict(`${f} edit`, 1, /\(lead only\)/, {}, { files: { [`.cstack/${f}`]: "x\n" } });
  verdict("STATE.md in another case", 1, /edited \.cstack\/state\.md/, {}, { files: { ".cstack/state.md": "x\n" } });
  verdict("the builder cannot rewrite its own brief", 1, /the brief was changed on the task branch/, {}, { text: brief().replace("exits 0", "runs") });
  test("the lead may update the brief on the work branch", async t => {
    const { p } = setup(t);
    p.write(".cstack/tasks/003-demo.md", brief().replace("Write it.", "Write it well."));
    p.commit();
    const r = await p.run("check-task.mjs", ["003"]);
    assert.equal(r.code, 0, r.out);
  });
  test("altering an earlier review is pointed out", async t => {
    const p = project(t);
    const file = ".cstack/tasks/003-demo.md", first = brief() + report({ base: p.base });
    const w = p.worktree();
    p.write(file, first + review({ result: "fail" }), w);
    p.commit(w);
    p.write(file, first + report({ base: p.base, round: 2 }), w);
    p.commit(w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /1 earlier review\(s\)/);
  });
  test("a review dropped inside a merge commit is pointed out", async t => {
    const p = project(t);
    const file = ".cstack/tasks/003-demo.md", first = brief() + report({ base: p.base });
    const w = p.worktree();
    p.write(file, first + review({ result: "fail" }), w);
    p.commit(w);
    p.write("other.js", "1\n");
    p.commit();
    p.git(["merge", "-q", "--no-commit", "--no-ff", "work"], w);
    p.write(file, first + report({ base: p.base, round: 2 }), w);
    p.commit(w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /1 earlier review\(s\)/);
  });
  test("a review dropped from a file that looks binary is pointed out", async t => {
    const p = project(t);
    const file = ".cstack/tasks/003-demo.md", first = brief() + report({ base: p.base }) + "note: \0\n";
    const w = p.worktree();
    p.write(file, first + review({ result: "fail" }), w);
    p.commit(w);
    p.write(file, first, w);
    p.commit(w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /1 earlier review\(s\)/);
  });
  test("text added inside an earlier review is pointed out", async t => {
    const { p, w } = setup(t);
    const file = join(w, ".cstack/tasks/003-demo.md");
    appendFileSync(file, review({ result: "fail" }));
    p.commit(w);
    appendFileSync(file, "superseded by 009\n");
    p.commit(w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /1 earlier review\(s\)/);
  });
  for (const [size, code, pattern] of [[2, 0, /1 earlier review\(s\)/], [65, 1, /cannot read the task file/]])
    test(`a ${size} MB version cannot hide a dropped review`, async t => {
      const p = project(t);
      const file = ".cstack/tasks/003-demo.md", first = brief() + report({ base: p.base });
      const w = p.worktree();
      p.write(file, first + review({ result: "fail" }) + "\n## Notes\n" + "x".repeat(size * 1024 * 1024), w);
      p.commit(w);
      p.write(file, first, w);
      p.commit(w);
      const r = await p.run("check-task.mjs", ["003"]);
      assert.equal(r.code, code, r.out.slice(0, 500));
      assert.match(r.out, pattern);
    });
  test("a normal rework round raises no warning", async t => {
    const { p, w } = setup(t);
    const file = join(w, ".cstack/tasks/003-demo.md");
    appendFileSync(file, review({ result: "fail" }));
    p.commit(w);
    appendFileSync(file, report({ base: p.base, round: 2 }));
    p.commit(w);
    const r = await p.run("check-task.mjs", ["003"]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^ok   003/);
  });
  verdict("another project's lead-only files in the same repo", 1, /edited other\/\.cstack\/tasks\/001-x\.md/, {}, { files: { "other/.cstack/tasks/001-x.md": "x\n" } });
  for (const dont of ["app/lib/", "lib/", "../shared/", "shared/"]) test(`subfolder project: Don't touch ${dont}`, async t => {
    const p = project(t);
    const text = brief({ dont });
    p.write("app/.cstack/tasks/003-demo.md", text);
    p.write("app/.cstack/STATE.md", "# Sub\n\nwork branch: work\n");
    p.commit();
    const w = p.worktree();
    p.write(dont.includes("shared") ? "shared/a.js" : "app/lib/a.js", "1\n", w);
    p.write("app/.cstack/tasks/003-demo.md", text + report({ base: p.git(["rev-parse", "HEAD"]) }), w);
    p.commit(w);
    const r = await p.run("check-task.mjs", ["003"], join(p.dir, "app"));
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /touched forbidden path/);
    if (dont.includes("shared")) {
      assert.match(r.out, /outside this project folder/);
      assert.match(readFileSync(join(p.dir, "app/.cstack/proof/003-diff.patch"), "utf8"), /shared\/a\.js/);
    }
  });
  test("moving a forbidden file away is caught", async t => {
    const p = project(t, { tasks: { "003-demo.md": brief({ dont: "lib/" }) } });
    p.write("lib/a.js", "const a = 1;\nconst b = 2;\n");
    p.commit();
    const w = p.worktree();
    p.git(["mv", "lib/a.js", "b.js"], w);
    p.write(".cstack/tasks/003-demo.md", brief() + report({ base: p.git(["rev-parse", "HEAD"]) }), w);
    p.commit(w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /touched forbidden path lib\/a\.js/);
  });
  test("lead-only files are protected in a subfolder project too", async t => {
    const p = project(t);
    p.write("app/.cstack/tasks/003-demo.md", brief());
    p.write("app/.cstack/STATE.md", "# Sub\n\nwork branch: work\n");
    p.commit();
    const w = p.worktree();
    p.write("app/.cstack/tasks/003-demo.md", brief() + report({ base: p.git(["rev-parse", "HEAD"]) }), w);
    p.write("app/.cstack/STATE.md", "x\n", w);
    p.commit(w);
    const r = await p.run("check-task.mjs", ["003"], join(p.dir, "app"));
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /edited app\/\.cstack\/STATE\.md/);
    assert.doesNotMatch(r.out, /003-demo\.md \(lead only\)/);
  });
  verdict("gitleaks finding", 1, /gitleaks found a secret/, { gitleaks: 1 });
  verdict("gitleaks crash is not a pass", 0, /^WARN 003[^]*NOT SCANNED for secrets: gitleaks failed/, { gitleaks: 2 });
  verdict("missing gitleaks is not a pass", 0, /^WARN 003[^]*NOT SCANNED for secrets: gitleaks is missing/, { gitleaks: null });
  verdict("the pattern check still catches a key without gitleaks", 1, /possible secret in added lines: AWS access key/, { gitleaks: null }, { files: { "src/a.js": `const k = "${"AKIA" + "ABCDEFGHIJKLMNOP"}";\n` } });

  test("the diff leaves out lockfiles", async t => {
    const { p } = setup(t, { briefOpts: { allowed: "zod" } }, { files: { "src/a.js": "console.log(1)\n", "package-lock.json": "{}\n" } });
    await p.run("check-task.mjs", ["003"]);
    const patch = readFileSync(join(p.dir, ".cstack/proof/003-diff.patch"), "utf8");
    assert.match(patch, /src\/a\.js/);
    assert.doesNotMatch(patch, /package-lock/);
  });
  test("gitignored proof is copied out, so it outlives the worktree", async t => {
    const { p, w } = setup(t, { ignore: ".cstack/proof/\n" });
    p.write(".cstack/proof/003-check.log", "exit 0\n", w);
    p.write(".cstack/proof/004-check.log", "other task\n", w);
    assert.match((await p.run("check-task.mjs", ["003"])).out, /copied 1 proof file/);
    p.git(["worktree", "remove", w]);
    assert.equal(readFileSync(join(p.dir, ".cstack/proof/003-check.log"), "utf8"), "exit 0\n");
    assert.ok(!existsSync(join(p.dir, ".cstack/proof/004-check.log")));
  });
  test("tracked proof is left for the merge, which still works", async t => {
    const { p } = setup(t, {}, { files: { ".cstack/proof/003-check.log": "exit 0\n" } });
    await p.run("check-task.mjs", ["003"]);
    p.git(["merge", "-q", "--no-ff", "--no-edit", "task/003-demo"]);
    assert.ok(existsSync(join(p.dir, ".cstack/proof/003-check.log")));
  });
});
