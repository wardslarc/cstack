#!/usr/bin/env node
// cstack status: reads .cstack/STATE.md, .cstack/tasks/*.md and git, prints a short brief and flags drift.
// Usage: node status.mjs [project root]   (default: current directory). Read-only.

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { currentBranch, readTask, taskBranch, worktrees } from "./task-files.mjs";

const root = process.argv[2] || process.cwd();
const dir = join(root, ".cstack");
if (!existsSync(dir)) {
  console.log("No .cstack/ folder here. Start with the new-project playbook, or create STATE.md from references/templates.md.");
  process.exit(0);
}

const git = (...args) => {
  try { return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return null; }
};

// STATE.md fields
const state = {};
const statePath = join(dir, "STATE.md");
if (existsSync(statePath)) {
  for (const line of readFileSync(statePath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([a-z ]+):\s*(.*)$/i);
    if (m && !line.startsWith("-")) state[m[1].trim().toLowerCase()] = m[2].trim();
  }
}

// Tasks
const tasksDir = join(dir, "tasks");
const trees = worktrees(root);
const here = currentBranch(root);
const tasks = existsSync(tasksDir)
  ? readdirSync(tasksDir).filter(f => /^\d+.*\.md$/.test(f)).sort().map(f => parseTask(f, readTask(root, f, trees)))
  : [];

function lastSection(text, name) {
  const re = new RegExp(`^## ${name}(?: \\(round (\\d+)\\))?\\s*$`, "gim");
  let m, last = null;
  while ((m = re.exec(text))) last = { index: m.index, round: Number(m[1] || 1) };
  if (!last) return null;
  const rest = text.slice(last.index + 1);
  const end = rest.search(/^## /m);
  const body = end === -1 ? rest : rest.slice(0, end);
  const field = k => (body.match(new RegExp(`^${k}:\\s*(.*)$`, "im")) || [])[1]?.trim() ?? "";
  return { ...last, field };
}

function parseTask(file, { brief, text }) {
  const num = file.match(/^(\d+)/)[1];
  const title = (brief.match(/^#\s+(.*)$/m) || [])[1] || file;
  const tag = (title.match(/\[(gemini|claude)\]/i) || [])[1]?.toLowerCase() || "untagged";
  const deps = ((brief.match(/^depends on:\s*(.*)$/im) || [])[1] || "")
    .split(/[,\s]+/).filter(d => /^\d+$/.test(d)).map(d => d.padStart(num.length, "0"));
  const supersedes = ((brief.match(/^supersedes:\s*(\d+)/im) || [])[1]) || null;
  const report = lastSection(text, "Report");
  const review = lastSection(text, "Review");
  let status = "open";
  if (report && (!review || review.index < report.index)) status = report.field("result") === "blocked" ? "blocked" : "built";
  if (review && (!report || review.index > report.index)) status = /^pass/i.test(review.field("result")) ? "passed" : "failed";
  if (review && /superseded/i.test(review.field("result") + " " + text.slice(review.index))) status = "superseded";
  // Only the lead passes a task. A pass that exists only on the task branch could be the builder's own, so it doesn't count yet.
  const unverified = status === "passed" && (here === taskBranch(file) || lastSection(brief, "Review")?.round !== review.round);
  if (unverified) status = "built";
  const sumField = k => [...text.matchAll(new RegExp(`^${k}:\\s*(\\d+)`, "gim"))].reduce((a, m) => a + Number(m[1]), 0);
  const sections = text.split(/^## /m).slice(1);
  const reportCount = sections.filter(s => /^Report(?:\s*\(round \d+\))?\r?\n/i.test(s)).length;
  const reviewFails = sections.filter(s => /^Review(?:\s*\(round \d+\))?\r?\n/i.test(s) && /^result:\s*fail\b/im.test(s)).length;
  return {
    file, num, title, tag, deps, supersedes, status, unverified,
    branch: report?.field("branch") || null,
    tier: review?.field("tier").toLowerCase() || "",
    crossFamily: review?.field("cross-family").toLowerCase() || "",
    rounds: review?.round || 0, reworked: reportCount > 1 || reviewFails > 0, attempts: sumField("attempts"), sessions: sumField("sessions"),
  };
}

for (const t of tasks) if (t.supersedes) {
  const old = tasks.find(x => x.num === t.supersedes);
  if (old) old.status = "superseded";
}

const work = state["work branch"] || git("rev-parse", "--abbrev-ref", "HEAD");
const merged = new Set((git("branch", "--merged", work || "HEAD", "--format=%(refname:short)") || "").split("\n").filter(Boolean));
const allBranches = new Set((git("branch", "--format=%(refname:short)") || "").split("\n").filter(Boolean));
const isMerged = t => !t.branch || merged.has(t.branch) || !allBranches.has(t.branch);

const byNum = Object.fromEntries(tasks.map(t => [t.num, t]));
const effective = num => {
  const t = byNum[num];
  if (!t) return null;
  if (t.status === "superseded") return tasks.find(x => x.supersedes === num) || t;
  return t;
};
for (const t of tasks) {
  if (t.status !== "open" && t.status !== "failed") continue;
  const ok = t.deps.every(d => { const e = effective(d); return e && e.status === "passed" && isMerged(e); });
  t.ready = ok;
}

// Drift
const drift = [];
for (const t of tasks) {
  if (t.status === "built") drift.push(t.unverified ? `${t.num} has a pass only on its task branch: merge it only if you know the lead wrote that review, otherwise review it` : `${t.num} built, not reviewed`);
  if (t.status === "passed" && !isMerged(t)) drift.push(`${t.num} passed, not merged (${t.branch})`);
  if (t.tag === "untagged") drift.push(`${t.num} has no [gemini]/[claude] tag`);
  for (const d of t.deps) if (!byNum[d]) drift.push(`${t.num} depends on missing task ${d}`);
}
const dirty = git("status", "--porcelain");
if (dirty) drift.push(`uncommitted changes: ${dirty.split("\n").length} file(s)`);
if (state["work branch"] && !allBranches.has(state["work branch"])) drift.push(`work branch "${state["work branch"]}" not found`);
if (!existsSync(statePath)) drift.push("STATE.md missing");

// Brief
const count = s => tasks.filter(t => t.status === s).length;
const line = (k, v) => console.log(`${k.padEnd(12)} ${v}`);
line("project", (existsSync(statePath) && (readFileSync(statePath, "utf8").match(/^#\s+(.*)$/m) || [])[1]) || "(no title)");
line("profile", state.profile || "personal (default)");
line("phase", `${state.phase || "?"}   playbook: ${state.playbook || "?"}   lead: ${state.lead || "claude"}`);
line("tasks", `${tasks.length} total: ${count("passed")} passed, ${count("built")} built, ${count("failed")} failed, ${count("blocked")} blocked, ${count("open")} open, ${count("superseded")} superseded`);
line("next", state.next || "(not set)");
line("blocked on", state["blocked on"] || "none");
const ready = tasks.filter(t => t.ready);
if (ready.length) {
  console.log("\nready:");
  for (const t of ready) console.log(`  ${t.num} ${t.tag.padEnd(7)} ${t.status === "failed" ? "(rework) " : ""}${t.title.replace(/^\d+\s*/, "").replace(/\s*\[(gemini|claude)\]/i, "")}`);
}
const blocked = tasks.filter(t => t.status === "blocked");
if (blocked.length) { console.log("\nblocked:"); for (const t of blocked) console.log(`  ${t.num} ${t.title.replace(/^\d+\s*/, "").replace(/\s*\[(gemini|claude)\]/i, "")}`); }
// Fail closed: a full-tier review without "cross-family: yes" (no, missing or anything else) needs cross-family review.
const needsCrossFamily = tasks.filter(t => t.status === "passed" && (t.tier === "full" || (!t.tier && t.tag === "claude")) && t.crossFamily !== "yes");
if (needsCrossFamily.length) {
  console.log("\nneeds cross-family review (full tier, cross-family not yes):");
  for (const t of needsCrossFamily) console.log(`  ${t.num} ${t.title.replace(/^\d+\s*/, "").replace(/\s*\[(gemini|claude)\]/i, "")}`);
}
if (drift.length) { console.log("\ndrift:"); for (const d of drift) console.log(`  - ${d}`); }
const reviewed = tasks.filter(t => t.rounds > 0);
if (reviewed.length) {
  const avg = (xs) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
  const rework = reviewed.filter(t => t.reworked).length;
  const withAttempts = reviewed.filter(t => t.attempts > 0);
  const withSessions = reviewed.filter(t => t.sessions > 0);
  console.log(`\nmetrics      avg rounds ${avg(reviewed.map(t => t.rounds))} · rework ${rework}/${reviewed.length}` +
    (withAttempts.length ? ` · avg attempts ${avg(withAttempts.map(t => t.attempts))}` : "") +
    (withSessions.length ? ` · avg sessions ${avg(withSessions.map(t => t.sessions))}` : ""));
}
const heavy = tasks.filter(t => t.rounds >= 3);
if (heavy.length) { console.log("\nneeded 3+ review rounds (brief may be too vague):"); for (const t of heavy) console.log(`  ${t.num} (${t.rounds} rounds)`); }
