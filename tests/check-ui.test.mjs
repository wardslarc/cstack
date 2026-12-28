// Run: node --test   (needs a local Chrome or Chromium; see check-ui.mjs)
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { redact } from "../skills/dale-mode/scripts/check-ui.mjs";

const script = fileURLToPath(new URL("../skills/dale-mode/scripts/check-ui.mjs", import.meta.url));
const page = (body, head = "") => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title>
<style>button,input{min-height:44px;min-width:44px} :focus-visible{outline:3px solid #06c}</style>${head}</head><body>${body}</body></html>`;

function check(t, html, { steps, args = [], env = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "check-ui-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "p.html"), html);
  const extra = steps ? (writeFileSync(join(dir, "s.json"), JSON.stringify(steps)), ["--steps", join(dir, "s.json")]) : [];
  return new Promise(done => execFile(process.execPath, [script, join(dir, "p.html"), "--out", dir, ...extra, ...args], { cwd: dir, env: { ...process.env, ...env } },
    (err, stdout, stderr) => done({ code: err ? err.code : 0, out: stdout + stderr, dir })));
}
const phone = ["--widths", "390"];
const fails = (name, html, pattern, opts) => test(name, async t => {
  const r = await check(t, html, { args: phone, ...opts });
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, pattern);
});
const passes = (name, html, opts, also = () => {}) => test(name, async t => {
  const r = await check(t, html, { args: phone, ...opts });
  assert.equal(r.code, 0, r.out);
  also(r);
});

describe("check-ui", { concurrency: 10 }, () => {
passes("clean page passes at both widths, with real-width screenshots", page(`<label>Name <input id="n"></label><button>Save</button>`), { args: [] }, r => {
  assert.doesNotMatch(r.out, /WARN|FAIL/);
  for (const w of [390, 1280]) assert.equal(readFileSync(join(r.dir, `p-${w}.png`)).readUInt32BE(16), w);
});
fails("sideways overflow", page(`<div id="wide" style="width:600px">x</div>`), /FAIL page scrolls sideways.*#wide/);
fails("field without a label", page(`<input id="email" placeholder="Email">`), /FAIL fields without a label.*#email/);
fails("icon button without a name", page(`<button id="x"><svg width="9" height="9"></svg></button>`), /FAIL buttons or links with no name.*#x/);
fails("console error", page(`<script>console.error("boom")</script>`), /FAIL console error: boom/);
fails("uncaught exception", page(`<script>nope()</script>`), /FAIL console error: .*nope is not defined/);
fails("removed focus ring", page(`<button id="b">Go</button>`, `<style>:focus,:focus-visible{outline:none}</style>`), /FAIL no visible focus.*#b/);
passes("focus shown with a transition still counts", page(`<button>Go</button>`, `<style>button{transition:box-shadow .2s}:focus-visible{outline:none;box-shadow:0 0 0 3px #06c}</style>`));
const spin = `@keyframes spin{to{transform:rotate(1turn)}} i{display:block;animation:spin 1s infinite}`;
fails("movement that ignores reduce motion", page(`<i>x</i>`, `<style>${spin}</style>`), /FAIL still moving.*spin/);
passes("movement that respects reduce motion", page(`<i>x</i>`, `<style>${spin} @media (prefers-reduced-motion:reduce){i{animation:none}}</style>`));
passes("janky, broad and slow transitions warn", page(`<button id="a">A</button><button id="b">B</button>`, `<style>#a{transition:all .1s}#b{transition:width .6s}</style>`), {}, r => {
  assert.match(r.out, /WARN "transition: all".*#a/);
  assert.match(r.out, /WARN transitions on size.*#b/);
  assert.match(r.out, /WARN controls that take over 300ms.*#b/);
});
const sale = page(`<label>Item <input id="item"></label><button onclick="setTimeout(()=>o.textContent='Saved '+item.value,200)">Save sale</button><p id="o"></p>`);
passes("walks a task and reads values from the environment", sale, { steps: [{ fill: ["#item", "$TEST_ITEM"] }, { click: "Save sale" }, { expect: "Saved Pandesal" }], env: { TEST_ITEM: "Pandesal" } },
  r => assert.ok(existsSync(join(r.dir, "p-390-s-after.png")), "named after its steps file, so a second task does not overwrite it"));
fails("a task that does not finish", sale, /FAIL step 1 \(expect Saved\)/, { steps: [{ expect: "Saved" }] });
fails("a button hidden under something", page(`<button>Pay</button><div style="position:fixed;inset:0">x</div>`), /FAIL step 1 \(click Pay\): something covers it/, { steps: [{ click: "Pay" }] });
passes("content revealed on scroll is really shown before the screenshot", page(`<div style="height:2000px"></div><p id="r" style="opacity:0;transition:opacity .2s">Hi</p>
<script>new IntersectionObserver(([e])=>{if(e.isIntersecting){r.style.opacity=1;document.title="shown";fetch("data:,x")}}).observe(r);setTimeout(()=>{if(document.title!=="shown")console.error("never revealed")},1100)</script>`));
const login = [{ fill: ["#pw", "$TEST_PW"] }, { click: "Go" }, { expect: "never" }], env = { TEST_PW: "hunter2-secret" };
test("typed secrets and URL tokens stay out of the output", async t => {
  const r = await check(t, page(`<label>PW <input id="pw"></label><button onclick="console.error('bad '+pw.value+' https://u:p@x.test/a?token=abc123#frag')">Go</button>`), { args: phone, steps: login, env });
  assert.match(r.out, /console error: bad \[redacted\] https:\/\/x\.test\/a/);
  assert.doesNotMatch(r.out, /hunter2|abc123|u:p@|frag/);
});
test("redact covers encoded, overlapping and oddly punctuated values", () => {
  const pw = 'p@ss "w/1)';
  for (const form of [pw, encodeURIComponent(pw), encodeURI(pw), new URLSearchParams({ pw }).toString().slice(3), JSON.stringify(pw)])
    assert.doesNotMatch(redact(`x ${form} y`, [pw]), /p@ss|p%40ss|w\/1|w%2F1/, form);
  assert.equal(redact("abc abcdef", ["abc", "abcdef"]), "[redacted] [redacted]");
  assert.equal(redact("https://x.test/%68unter2/a", ["hunter2"]), "https://x.test/[redacted]/a");
  assert.equal(redact("see https://x.test/a(b)'c?token=1)2'3#z end"), "see https://x.test/a(b)'c end");
  assert.equal(redact("https://u:p)q@x.test/a"), "https://x.test/a");
});
fails("secrets are not typed into a closed shadow root", page(`<div id="pw"></div><script>const h=document.getElementById("pw").attachShadow({mode:"closed"});h.innerHTML="<iframe srcdoc='<input>'></iframe>"</script>`), /TEST_PW was not typed/, { steps: login, env });
passes("secrets reach a field inside an open shadow root", page(`<div id="pw"></div><p id="o"></p><script>const h=document.getElementById("pw").attachShadow({mode:"open"});h.innerHTML="<label>PW <input style='width:100%;height:44px'></label>";h.querySelector("input").oninput=e=>o.textContent="length "+e.target.value.length</script>`), { steps: [login[0], { expect: "length 14" }], env });
fails("secrets are not typed into an embedded page from elsewhere", page(`<iframe id="pw" title="x" srcdoc="<input autofocus>"></iframe>`), /TEST_PW was not typed: not a text field on the site being checked/, { steps: login, env });
test("secrets are not typed after a redirect to another site", async t => {
  const other = createServer((q, s) => s.end(page(`<label>PW <input id="pw"></label>`))).listen(0, "127.0.0.1");
  await once(other, "listening");
  t.after(() => other.close());
  const r = await check(t, page(`<button onclick="location='http://127.0.0.1:${other.address().port}/'">Next</button>`), { args: phone, steps: [{ click: "Next" }, ...login], env });
  assert.match(r.out, /step 2 .*TEST_PW was not typed: not a text field on the site being checked/);
});
// Cases from Gemini's review of 0.5.0
test("redact: a secret that is a URL, ? in the user part, line by line, lowercase hex", () => {
  assert.equal(redact("fetch failed https://app.test/api?token=secret123#frag", ["https://app.test"]), "fetch failed [redacted]/api");
  assert.doesNotMatch(redact("https://secret_user?x@x.test/a https://u:12345?67@x.test/a"), /secret_user|12345/);
  assert.equal(redact("got LINE_ONE", ["LINE_ONE\nLINE_TWO"]), "got [redacted]");
  assert.equal(redact("err a%2fb", ["a/b"]), "err [redacted]");
  assert.equal(redact("https://unpkg.com/react@18/x.js"), "https://unpkg.com/react@18/x.js");
});
test("multi-line secrets stay out of console errors", async t => {
  const r = await check(t, page(`<label>K <textarea id="pw"></textarea></label><button onclick="console.error('got '+pw.value)">Go</button>`), { args: phone, steps: login.slice(0, 2), env: { TEST_PW: "SECRET_ONE\nSECRET_TWO" } });
  assert.match(r.out, /console error: got \[redacted\]/);
  assert.doesNotMatch(r.out, /SECRET_/);
});
fails("fill does not type into a field that merely kept focus", page(`<label>E <input id="email"></label><div id="pw" onmousedown="event.preventDefault()">Password</div>`),
  /step 2 .*was not typed/, { steps: [{ fill: ["#email", "a@b.com"] }, login[0]], env });
fails("secrets are not typed into a form that posts to another site", page(`<form method="post" action="http://127.0.0.1:9/steal"><label>PW <input id="pw" type="password"></label><button>Go</button></form>`), /TEST_PW was not typed/, { steps: login, env });
passes("fill by label text", sale, { steps: [{ fill: ["Item", "Egg"] }, { click: "Save sale" }, { expect: "Saved Egg" }] });
passes("closed details do not count as nameless controls", page(`<details><summary style="min-height:44px">More</summary><a href="#x">Hello link</a><button>Hidden</button></details>`));
passes("strict style CSP is not reported as our own error", `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="style-src 'self'"><button>Save</button></html>`);
passes("a single autofocus field", page(`<label>Code <input id="otp" autofocus></label>`));
fails("controls before an autofocus field are still checked", page(`<button id="early">A</button><label>Code <input autofocus></label>`, `<style>#early:focus-visible{outline:none}</style>`), /no visible focus.*#early/);
fails("transparent outline is not visible focus", page(`<button>A</button>`, `<style>:focus,:focus-visible{outline:2px solid transparent}</style>`), /no visible focus/);
fails("zero-width outline is not visible focus", page(`<button>A</button>`, `<style>:focus,:focus-visible{outline:0 solid red}</style>`), /no visible focus/);
fails("a blur handler is not visible focus", page(`<label>E <input id="e" onblur="this.style.borderColor='red'"></label>`, `<style>:focus,:focus-visible{outline:none}</style>`), /no visible focus.*#e/);
passes("focus shown on a wrapper counts", page(`<label class="w">Q <input id="q"></label>`, `<style>.w:focus-within{outline:3px solid #06c}input:focus,input:focus-visible{outline:none}</style>`));
fails("an embedded page is skipped, but controls after it are checked", page(`<button>A</button><iframe title="embed" srcdoc="<button>In</button><button>In2</button>"></iframe><button id="b">B</button>`, `<style>#b:focus-visible{outline:none}</style>`), /no visible focus when tabbing to: button#b B\n/);
passes("click text that is also a tag name", page(`<main style="padding:80px"><p>Text</p><button onclick="o.textContent='clicked'">Main</button><p id="o"></p></main>`), { steps: [{ click: "Main" }, { expect: "clicked" }] });
const slide = `@keyframes slide{from{transform:translateX(-80px)}to{transform:none}}`;
fails("short entrance movement that ignores reduce motion", page(`<h1>x</h1>`, `<style>${slide} h1{animation:slide .3s}</style>`), /FAIL still moving.*slide/);
fails("scroll reveal movement that ignores reduce motion", page(`<div style="height:2000px"></div><p id="r">Hi</p><script>new IntersectionObserver(([e])=>e.isIntersecting&&r.classList.add("on")).observe(r)</script>`, `<style>#r{transform:translateY(20px);transition:transform .2s}#r.on{transform:none}</style>`), /FAIL still moving.*transform/);
passes("reduce motion through near-zero durations", page(`<h1>x</h1>`, `<style>${slide} h1{animation:slide .3s}@media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important}}</style>`));
test("screenshot shows the whole page when the viewport tag is missing", async t => {
  const r = await check(t, `<!doctype html><html lang="en"><button>Save</button></html>`, { args: phone });
  assert.match(r.out, /no viewport meta tag/);
  assert.equal(readFileSync(join(r.dir, "p-390.png")).readUInt32BE(16), 980);
});
passes("says when a tall page is cut off", page(`<div style="height:9000px"></div>`), {}, r => assert.match(r.out, /WARN page is 90\d\dpx tall: the screenshot stops at 8000px/));
test("malformed steps exit 2", async t => {
  for (const s of [{ expect: 123 }, null, { click: "" }, { click: "a", press: "Enter" }, { fill: ["#a"] }]) {
    const r = await check(t, page("x"), { steps: [s] });
    assert.equal(r.code, 2, JSON.stringify(s) + r.out);
    assert.match(r.out, /Each step is one of/);
  }
});
test("bad arguments and missing files exit 2", async t => {
  assert.equal((await check(t, page("x"), { args: ["--nope", "1"] })).code, 2);
  assert.equal((await check(t, page("x"), { args: ["--widths", "abc"] })).code, 2);
  assert.equal((await check(t, page("x"), { steps: [{ fill: ["#a", "$HOME"] }] })).code, 2);
  assert.equal((await check(t, page("x"), { steps: [{ press: "Banana" }] })).code, 2);
  assert.equal((await check(t, page("x"), { env: { CSTACK_BROWSER: "/nope" } })).code, 2);
});
});
