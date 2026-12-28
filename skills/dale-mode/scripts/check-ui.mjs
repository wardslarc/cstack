#!/usr/bin/env node
// cstack check-ui: opens a page in a local Chrome/Chromium at phone and desktop width, takes screenshots and checks what a machine can check.
// Usage: node check-ui.mjs <url | file.html> [--steps steps.json] [--out .cstack/proof] [--name slug] [--widths 390,1280]
// Steps (walk a task, or log in): [{"click":"Save"}, {"fill":["#email","$TEST_EMAIL"]}, {"press":"Enter"}, {"expect":"Sale saved"}]
//   click takes visible text or a CSS selector. "$TEST_..." in fill is read from the environment, so no password goes in the file.
//   Those values are only typed into the site being checked, and never printed. Use test accounts: the screenshot taken after the steps
//   (<name>-<width>-<steps file>-after.png, so each task keeps its own) shows what the page shows.
// Exit 0 no FAIL, 1 any FAIL, 2 could not run. No packages needed (Node 22+). Runs axe-core too if the project has it.
// It does not judge looks: open the screenshots for that.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const limit = ms => new Promise(r => setTimeout(r, ms).unref()); // a time limit that never keeps the program running

export function findBrowser() {
  if (process.env.CSTACK_BROWSER) return existsSync(process.env.CSTACK_BROWSER) ? process.env.CSTACK_BROWSER : null;
  const caches = [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), ".cache/ms-playwright"), join(homedir(), "Library/Caches/ms-playwright"),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "ms-playwright")].filter(d => d && existsSync(d));
  const names = ["chrome-headless-shell", "headless_shell", "chrome", "chrome-headless-shell.exe", "chrome.exe"];
  for (const cache of caches) for (const kind of ["chromium_headless_shell-", "chromium-"]) {
    const dirs = readdirSync(cache).filter(d => d.startsWith(kind)).sort((a, b) => Number(b.split("-").pop()) - Number(a.split("-").pop()));
    for (const d of dirs) for (const sub of readdirSync(join(cache, d))) for (const n of names) {
      const p = join(cache, d, sub, n);
      if (existsSync(p)) return p;
    }
  }
  const fixed = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"]]
    .filter(Boolean).flatMap(d => [join(d, "Google/Chrome/Application/chrome.exe"), join(d, "Microsoft/Edge/Application/msedge.exe")])];
  for (const p of fixed) if (existsSync(p)) return p;
  if (process.platform !== "win32") for (const n of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const r = spawnSync("which", [n], { encoding: "utf8" });
    if (r.status === 0) return r.stdout.trim();
  }
  return null;
}

async function launch(bin, sandbox) {
  const profile = mkdtempSync(join(tmpdir(), "cstack-ui-"));
  const proc = spawn(bin, ["--headless", "--disable-gpu", "--no-first-run", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    ...(sandbox ? [] : ["--no-sandbox"]), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const exited = new Promise(r => { proc.once("exit", r); proc.once("error", r); });
  let log = "";
  const url = await Promise.race([
    new Promise(r => proc.stderr.on("data", d => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) r(m[0]); })),
    exited.then(() => null), limit(15000).then(() => null),
  ]);
  const stop = async () => {
    proc.kill();
    await Promise.race([exited, limit(3000)]);
    // Helper processes can still write to the profile for a moment after the browser exits.
    for (let i = 0; i < 20 && existsSync(profile); i++) {
      try { rmSync(profile, { recursive: true, force: true }); } catch {}
      await sleep(100);
    }
  };
  if (!url) { await stop(); return null; }
  return { url, stop };
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("cannot connect to the browser")); });
  let id = 0;
  const waiting = new Map(), listeners = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (!m.id) return listeners.forEach(l => l(m));
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    m.error ? w.no(new Error(m.error.message)) : w.ok(m.result);
  };
  ws.onclose = () => { for (const w of waiting.values()) w.no(new Error("the browser closed")); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++id, { ok, no });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return { send, on: l => listeners.push(l), close: () => ws.close() };
}

// Keeps tokens in URLs and typed test values out of the output.
export function redact(text, secrets = []) {
  const plain = secrets.filter(Boolean).flatMap(s => [s, s.replace(/[\r\n]+/g, ""), ...s.split(/[\r\n]+/).filter(l => l.length > 3)]);
  const coded = plain.flatMap(s => [s, encodeURIComponent(s), encodeURI(s), new URLSearchParams({ s }).toString().slice(2), JSON.stringify(s).slice(1, -1)]);
  const forms = [...new Set(coded.flatMap(f => [f, f.replace(/%[0-9A-F]{2}/g, h => h.toLowerCase())]))].sort((a, b) => b.length - a.length);
  const hide = t => forms.reduce((out, f) => out.replaceAll(f, "[redacted]"), t);
  return hide(text).replace(/(\[redacted\][^\s"<>?#]*)[?#][^\s"<>]*/g, "$1").replace(/\b(?:https?|wss?|file):\/\/[^\s"<>]+/gi, u => {
    if (/^\w+:\/\/[^/?#]*[?#].*@/.test(u)) return "[url]"; // a login with ? or # in it: no safe way to split
    try {
      const x = new URL(u.split(/[?#]/)[0]);
      return hide(`${x.protocol}//${x.host}${decodeURIComponent(x.pathname)}`);
    } catch { return "[url]"; }
  });
}

// Runs inside the page: types into the field that locate() found. Returns the reason if it did not.
// Checks and typing are one step, so focus or navigation cannot change in between.
function typeInto(text, site, secret) {
  if (secret && (location.protocol === "file:" ? site !== location.pathname : site !== location.origin)) return "not a text field on the site being checked";
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (!el || !(el.matches("input,textarea") || el.isContentEditable)) return "not a text field on the site being checked";
  const want = globalThis.__cstackTarget, control = want?.closest("label")?.control;
  let up = el;
  while (up && up !== want) up = up.parentNode || up.host;
  if (!up && el !== control) return "clicking it did not put the cursor in its field";
  if (secret && el.form) {
    const actions = [el.form.getAttribute("action"), ...[...el.form.elements].map(b => b.getAttribute("formaction"))].filter(Boolean).map(a => new URL(a, document.baseURI));
    if (actions.some(a => a.protocol !== "javascript:" && (a.protocol !== location.protocol || a.host !== location.host))) return "its form sends to another site";
  }
  el.select?.();
  return document.execCommand("insertText", false, text) ? null : "the field did not accept text";
}

const ENV = /^\$TEST_[A-Z0-9_]+$/;
const KEYS = { Tab: 9, Enter: 13, Escape: 27, " ": 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };

// Runs inside the page. Returns { fail: [], warn: [] }.
function inspect(phone) {
  const fail = [], warn = [];
  const seen = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && el.checkVisibility() && !el.closest("[aria-hidden=true],[inert]"); };
  const name = el => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/)[0]}` : "");
  const list = els => { const n = [...new Set(els.map(name))]; return n.slice(0, 5).join(", ") + (n.length > 5 ? ` and ${n.length - 5} more` : ""); };
  const all = [...document.querySelectorAll("body *")].filter(seen);

  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) {
    const wide = all.filter(el => el.getBoundingClientRect().right > width + 1);
    fail.push(`page scrolls sideways (${document.documentElement.scrollWidth}px of content in ${width}px): ${list(wide.filter(el => !wide.some(o => o !== el && el.contains(o))))}`);
  }
  if (!document.documentElement.lang) warn.push("<html> has no lang");
  if (phone && !document.querySelector("meta[name=viewport]")) fail.push("no viewport meta tag: phones will show a zoomed-out page");

  const text = el => (el.innerText || "").trim() || [...el.querySelectorAll("img[alt],svg title,[aria-label]")].map(x => x.alt || x.getAttribute("aria-label") || x.textContent).join("").trim();
  const named = el => el.getAttribute("aria-label")?.trim() || (el.getAttribute("aria-labelledby") || "").split(/\s+/).some(i => i && document.getElementById(i)?.textContent.trim()) || el.title?.trim();
  const fields = all.filter(el => el.matches("input:not([type=hidden],[type=submit],[type=button],[type=reset],[type=image]),select,textarea"));
  const noLabel = fields.filter(el => !named(el) && ![...(el.labels || [])].some(l => l.textContent.trim()));
  if (noLabel.length) fail.push(`fields without a label (a placeholder is not a label): ${list(noLabel)}`);
  const controls = all.filter(el => el.matches("button,a[href],[role=button],summary"));
  const noName = controls.filter(el => !named(el) && !text(el));
  if (noName.length) fail.push(`buttons or links with no name: ${list(noName)}`);
  const noAlt = all.filter(el => el.matches("img:not([alt])"));
  if (noAlt.length) fail.push(`images without alt: ${list(noAlt)}`);
  const broken = all.filter(el => el.matches("img") && el.complete && !el.naturalWidth);
  if (broken.length) fail.push(`images that did not load: ${list(broken)}`);
  if (phone) {
    const target = el => { const r = (el.closest("label") || el.labels?.[0] || el).getBoundingClientRect(), o = el.getBoundingClientRect(); return Math.max(Math.min(r.width, r.height), Math.min(o.width, o.height)); };
    const small = [...controls.filter(el => getComputedStyle(el).display !== "inline"), ...fields].filter(el => target(el) < 44);
    if (small.length) warn.push(`touch targets under 44px: ${list(small)}`);
  }

  // Motion: what transitions, and for how long.
  const secs = v => v.split(",").map(x => parseFloat(x) * (x.trim().endsWith("ms") ? 1 : 1000));
  const layout = /^(width|height|top|left|right|bottom|margin|padding|inset|font-size|max-height|max-width)/;
  const broad = [], jank = [], slow = [];
  for (const el of all) {
    const s = getComputedStyle(el), times = secs(s.transitionDuration), props = s.transitionProperty.split(",").map(p => p.trim());
    if (!times.some(t => t > 0)) continue;
    if (props.includes("all")) broad.push(el);
    if (props.some((p, i) => layout.test(p) && times[i % times.length] > 0)) jank.push(el);
    if (el.matches("button,a,input,select,textarea,[role=button],summary") && times.some(t => t > 300)) slow.push(el);
  }
  if (broad.length) warn.push(`"transition: all" (name the properties): ${list(broad)}`);
  if (jank.length) warn.push(`transitions on size or position (use transform or opacity): ${list(jank)}`);
  if (slow.length) warn.push(`controls that take over 300ms to respond: ${list(slow)}`);
  return { fail, warn };
}

// Runs before the page's own code, with "reduce motion" on. Collects movement that still runs; fades are fine.
function watchMotion() {
  const moves = /^(transform|translate|rotate|scale|top|left|right|bottom|width|height|offsetDistance|margin.*|inset.*|backgroundPosition.*)$/;
  const found = new Set();
  const note = list => { for (const a of list) if (a.effect?.getComputedTiming().duration > 1 && a.effect.getKeyframes().some(k => Object.keys(k).some(p => moves.test(p)))) found.add(a.animationName || a.transitionProperty || "script animation"); };
  for (const type of ["animationstart", "transitionrun"]) document.addEventListener(type, e => note(e.target.getAnimations({ subtree: true })), true);
  globalThis.__cstackMoving = () => { note(document.getAnimations().filter(a => a.playState === "running")); return [...found]; };
}

// Runs inside the page before tabbing: remembers how every element looks without focus.
function startFocusCheck() {
  document.activeElement?.blur?.();
  const clear = c => /^rgba\(.*, 0\)$|\/ 0\)$/.test(c);
  const paint = s => [
    s.outlineStyle === "none" || parseFloat(s.outlineWidth) === 0 || clear(s.outlineColor) ? "" : s.outline,
    s.boxShadow.split(/,(?![^(]*\))/).filter(x => !clear((x.match(/\w+\([^)]*\)/) || [""])[0]) && /[1-9]/.test(x.replace(/\w+\([^)]*\)/, ""))).join(),
    /[1-9]/.test(s.borderWidth) ? s.borderWidth + s.borderColor : "", s.backgroundColor, s.color, s.textDecorationLine, s.opacity, s.transform].join("|");
  const look = x => [null, "::before", "::after"].map(p => paint(getComputedStyle(x, p))).join();
  const before = new Map(), done = new Set();
  // A constructed sheet, because a <style> tag would break pages with a strict CSP.
  const still = new CSSStyleSheet();
  still.replaceSync("*,*::before,*::after{transition:none!important;animation:none!important}");
  const roots = [document];
  for (const root of roots) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, still];
    for (const x of root.querySelectorAll("*")) if (x.shadowRoot) roots.push(x.shadowRoot);
  }
  for (const root of roots) for (const x of root.querySelectorAll("*")) before.set(x, look(x));
  globalThis.__cstackFocus = () => {
    let e = document.activeElement;
    while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
    if (!e || e === document.body || e === document.documentElement) return null;
    const first = !done.has(e);
    done.add(e);
    if (e.tagName === "IFRAME") return { first: true, visible: true }; // focus is inside it, out of reach
    // The ring may be on the control, a wrapper (:focus-within) or the drawn box next to a checkbox.
    const places = [e, e.parentElement, e.parentElement?.parentElement, e.matches("[type=checkbox],[type=radio]") && e.nextElementSibling].filter(x => x && x !== document.body && x !== document.documentElement);
    const label = `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""} ${(e.innerText || e.getAttribute("aria-label") || e.name || "").trim().slice(0, 30)}`.trim();
    return { label, first, visible: places.some(x => before.get(x) !== look(x)) };
  };
}

// Runs inside the page: finds a step's target and returns its click point.
function locate(want) {
  const seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true }); };
  const label = x => (x.innerText || x.value || x.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  const bySelector = () => { try { return [...document.querySelectorAll(want)].find(seen); } catch { return null; } };
  const byText = () => {
    const list = [...document.querySelectorAll("button,a,[role=button],[role=tab],[role=menuitem],[role=option],summary,label,input[type=submit],input[type=button]")].filter(seen);
    return list.find(x => label(x) === want.toLowerCase()) || list.find(x => label(x).includes(want.toLowerCase()));
  };
  // "Main" or "Menu" is button text before it is a tag name.
  const el = /[#.[>:*]/.test(want) ? bySelector() || byText() : byText() || bySelector();
  globalThis.__cstackTarget = el;
  if (!el) return null;
  el.scrollIntoView({ block: "center", behavior: "instant" });
  const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
  return { x, y, disabled: !!el.disabled, covered: !(top && (el.contains(top) || top.contains(el) || top.closest("label")?.control === el)) };
}

async function main() {
  const args = process.argv.slice(2), opt = {}, rest = [];
  for (let i = 0; i < args.length; i++) args[i].startsWith("--") ? opt[args[i].slice(2)] = args[++i] : rest.push(args[i]);
  const quit = msg => { console.error(msg); process.exit(2); };
  const known = ["steps", "out", "name", "widths"];
  if (rest.length !== 1 || Object.keys(opt).some(k => !known.includes(k) || !opt[k])) quit("usage: node check-ui.mjs <url | file.html> [--steps steps.json] [--out dir] [--name slug] [--widths 390,1280]");
  if (typeof WebSocket === "undefined") quit("check-ui needs Node 22 or newer.");
  const isUrl = /^https?:\/\//i.test(rest[0]);
  if (!isUrl && !existsSync(rest[0])) quit(`No such file: ${rest[0]}`);
  const target = isUrl ? rest[0] : pathToFileURL(resolve(rest[0])).href;
  const local = !isUrl || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(target).hostname);
  const widths = (opt.widths || "390,1280").split(",").map(Number);
  if (widths.some(w => !(w >= 200 && w <= 4000))) quit("--widths takes numbers from 200 to 4000, like 390,1280");
  let steps = [];
  if (opt.steps) {
    try { steps = JSON.parse(readFileSync(opt.steps, "utf8")); } catch (e) { quit(`Cannot read ${opt.steps}: ${e.message}`); }
    const str = v => typeof v === "string" && v !== "";
    const valid = s => {
      if (!s || typeof s !== "object" || Object.keys(s).length !== 1) return false;
      const [kind, v] = Object.entries(s)[0];
      return kind === "fill" ? Array.isArray(v) && v.length === 2 && str(v[0]) && typeof v[1] === "string" : ["click", "press", "expect"].includes(kind) && str(v);
    };
    if (!Array.isArray(steps) || !steps.every(valid)) quit('Each step is one of {"click":"text"}, {"fill":["field","text"]}, {"press":"Enter"} or {"expect":"text"}.');
    if (steps.some(s => s.fill && /^\$[A-Z_][A-Z0-9_]*$/.test(s.fill[1]) && !ENV.test(s.fill[1]))) quit("fill only reads environment names that start with TEST_, like $TEST_PASSWORD.");
    if (steps.some(s => "press" in s && !(s.press in KEYS))) quit(`press takes one of: ${Object.keys(KEYS).map(k => k === " " ? "space (\" \")" : k).join(", ")}`);
  }
  const name = (opt.name || (isUrl ? new URL(target).pathname : basename(rest[0]).replace(/\.\w+$/, ""))).replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "page";
  const task = opt.steps ? basename(opt.steps).replace(/\.\w+$/, "").replace(/[^\w-]+/g, "-") : "";
  const out = opt.out || join(".cstack", "proof");
  mkdirSync(out, { recursive: true });

  const bin = findBrowser();
  if (!bin) quit("No Chrome or Chromium found. Install one with `npx playwright install chromium-headless-shell`, or set CSTACK_BROWSER.");
  // Some Linux setups cannot start the sandbox. Going without it is opt-in, and only for local pages.
  const noSandbox = process.env.CSTACK_NO_SANDBOX === "1";
  if (noSandbox && !local) quit("CSTACK_NO_SANDBOX=1 is only allowed for local files and localhost.");
  if (noSandbox) console.log("WARNING: browser sandbox is off (CSTACK_NO_SANDBOX=1). Only open pages you trust.");
  const browser = await launch(bin, !noSandbox);
  if (!browser) quit(`The browser did not start: ${bin}\nIf its sandbox is blocked on this machine and the page is your own local one, set CSTACK_NO_SANDBOX=1.`);

  let axe = null;
  try { axe = readFileSync(createRequire(join(process.cwd(), "x.js")).resolve("axe-core/axe.min.js"), "utf8"); } catch {}
  let failed = 0;
  let cdp;
  try {
    cdp = await connect(browser.url);
    for (const width of widths) {
      const r = await checkWidth(cdp, { target, width, steps, task, axe, shot: join(out, `${name}-${width}`) });
      failed += r.fail.length;
      console.log(`\n${width}px  ${r.shots.join("  ")}`);
      for (const f of r.fail) console.log(`  FAIL ${f}`);
      for (const w of r.warn) console.log(`  WARN ${w}`);
      if (!r.fail.length) console.log(`  ok   no blocking problems${r.warn.length ? "" : " or warnings"}`);
    }
  } finally { cdp?.close(); await browser.stop(); }
  console.log(`\naxe-core: ${axe ? "ran" : "not in this project, so contrast was not checked"}`);
  console.log("Now open the screenshots: this script cannot tell whether the page looks right.");
  return failed ? 1 : 0;
}

async function checkWidth(cdp, { target, width, steps, task, axe, shot }) {
  const phone = width < 600, fail = [], warn = [], shots = [];
  const secrets = steps.filter(s => s.fill && ENV.test(s.fill[1])).map(s => process.env[s.fill[1].slice(1)]);
  const clean = t => redact(String(t), secrets);
  const site = target.startsWith("file:") ? new URL(target).pathname : new URL(target).origin;
  const { browserContextId } = await cdp.send("Target.createBrowserContext");
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (m, p) => cdp.send(m, p, sessionId);
  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const call = (fn, ...a) => run(`(${fn})(${a.map(x => JSON.stringify(x)).join(",")})`);
  const errors = new Set();
  const note = t => errors.add(clean(t).split("\n")[0]); // clean first: cutting a secret in half would hide it from redact
  let loaded = false, status = 0;
  cdp.on(m => {
    if (m.sessionId !== sessionId) return;
    const p = m.params;
    if (m.method === "Page.loadEventFired") loaded = true;
    if (m.method === "Runtime.exceptionThrown") note(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && p.type === "error") note(p.args.map(a => a.value ?? a.description ?? "").join(" "));
    if (m.method === "Log.entryAdded" && p.entry.level === "error" && !/favicon\.ico/.test(p.entry.url || "")) note(`${p.entry.text} ${p.entry.url || ""}`.trim());
    if (m.method === "Network.responseReceived" && p.type === "Document" && !status) status = p.response.status;
    if (m.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});
  });
  const settle = async () => { for (let i = 0; i < 100 && !loaded; i++) await sleep(100); await sleep(400); };
  const open = async () => {
    loaded = false;
    const r = await send("Page.navigate", { url: target });
    if (r.errorText) throw new Error(`cannot open ${target}: ${r.errorText}`);
    await settle();
  };
  const scrollThrough = () => run("(async () => { for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 8000); y += innerHeight / 2) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 80)); } scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 500)); })()");  const snap = async (suffix = "") => {
    const h = suffix ? 0 : await run("Math.min(document.documentElement.scrollHeight, 8000)");
    const w = suffix ? 0 : await run("document.documentElement.clientWidth"); // wider than the screen when the viewport tag is missing
    const { data } = await send("Page.captureScreenshot", { format: "png", ...(h ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } } : {}) });
    writeFileSync(`${shot}${suffix}.png`, Buffer.from(data, "base64"));
    shots.push(`${shot}${suffix}.png`);
  };
  const key = async (k) => {
    const base = { key: k, code: k === " " ? "Space" : k, windowsVirtualKeyCode: KEYS[k] };
    await send("Input.dispatchKeyEvent", { type: "keyDown", ...base, ...(k === "Enter" ? { text: "\r" } : k === " " ? { text: " " } : {}) });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  };

  try {
    for (const d of ["Page", "Runtime", "Log", "Network"]) await send(`${d}.enable`);
    await send("Emulation.setDeviceMetricsOverride", { width, height: phone ? 844 : 800, deviceScaleFactor: 1, mobile: phone });
    await send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await open();
    if (status >= 400) fail.push(`page answered with HTTP ${status}`);
    // Scroll through first, so content that loads or fades in on scroll is in the screenshot.
    await scrollThrough();
    await snap();
    const tall = await run("document.documentElement.scrollHeight");
    if (tall > 8000) warn.push(`page is ${tall}px tall: the screenshot stops at 8000px`);
    const page = await call(inspect, phone);
    fail.push(...page.fail); warn.push(...page.warn);
    if (axe) {
      await run(`${axe};0`);
      const found = await run("axe.run().then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, at: v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ') })))");
      for (const v of found) (["critical", "serious"].includes(v.impact) ? fail : warn).push(`axe ${v.id}: ${v.help} (${v.at})`);
    }

    // Keyboard: Tab through and look for controls with no visible focus.
    const hidden = [];
    let reached = 0;
    await call(startFocusCheck);
    for (let i = 0, ends = 0; i < 60; i++) {
      await key("Tab");
      const f = await run("__cstackFocus()");
      if (!f) { if (ends++) break; continue; } // past the last control once: go round again, in case focus started mid-page
      if (!f.first) break;
      reached++;
      if (!f.visible) hidden.push(f.label);
    }
    if (!reached && await run("[...document.querySelectorAll('button,a[href],input,select,textarea')].some(e => e.checkVisibility({ visibilityProperty: true }) && !e.disabled)")) fail.push("Tab does not reach any control");
    if (hidden.length) fail.push(`no visible focus when tabbing to: ${hidden.slice(0, 5).join(", ")}${hidden.length > 5 ? ` and ${hidden.length - 5} more` : ""}`);

    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${watchMotion})()` });
    await open();
    await scrollThrough();
    const moving = await run("__cstackMoving()");
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    if (moving.length) fail.push(`still moving with "reduce motion" on: ${moving.slice(0, 5).join(", ")}`);
    await send("Emulation.setEmulatedMedia", { features: [] });

    if (steps.length) {
      await open();
      for (const [i, step] of steps.entries()) {
        const [kind, value] = Object.entries(step)[0];
        const where = `step ${i + 1} (${kind} ${kind === "fill" ? value[0] : value})`;
        const until = async f => { for (let t = 0; t < 50; t++) { const v = await f().catch(() => null); if (v) return v; await sleep(100); } return null; };
        let problem = null;
        if (kind === "press") await key(value);
        else if (kind === "expect") {
          if (!await until(() => run(`document.body.innerText.toLowerCase().includes(${JSON.stringify(value.toLowerCase())})`))) problem = "text did not appear within 5s";
        } else {
          let at = null;
          const usable = await until(async () => { at = await call(locate, kind === "fill" ? value[0] : value); return at && !at.covered && !at.disabled; });
          if (!usable) problem = !at ? "not found" : at.disabled ? "it is disabled" : "something covers it";
          else {
            for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
            if (kind === "fill") {
              const v = value[1], secret = ENV.test(v), text = secret ? process.env[v.slice(1)] : v;
              if (text === undefined) problem = `${v} is not set in the environment`;
              else {
                const why = await call(typeInto, text, site, secret);
                if (why) problem = `${secret ? v : "text"} was not typed: ${why}`;
              }
            }
          }
        }
        if (problem) { fail.push(`${where}: ${problem}`); break; }
        await sleep(300);
      }
      await snap(`-${task}-after`);
    }
    for (const e of [...errors].slice(0, 5)) fail.push(`console error: ${e.slice(0, 200)}`);
  } catch (e) { fail.push(clean(e.message).split("\n")[0]); }
  await cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
  return { fail: fail.map(clean), warn: warn.map(clean), shots };
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try { process.exitCode = await main(); }
  catch (e) { console.error(`check-ui could not run: ${e.message}`); process.exitCode = 2; }
}
