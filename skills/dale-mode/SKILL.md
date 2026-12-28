---
name: dale-mode
description: Carls's cstack engineering workflow. Routes a task to a playbook (new project, feature, bug fix, ship, resume, quick), keeps project state in .cstack/, has Claude lead and Gemini build, and proves work before done. Use for /dale-mode, "dale mode", "dale-mode resume", or "work the cstack way".
---

# Dale mode

This file's folder is the **dale-mode folder**. Everything below is relative to it:

- Playbooks: `playbooks/<name>.md`
- Principles: `references/principles.md`. Read once per session before the first playbook step.
- Templates: `references/templates.md` (STATE.md, task file, design.md, report, review).
- Fallback lead: `references/fallback-lead.md` (read only when Claude Code is unavailable and Antigravity leads, or when handing the lead back).
- Scripts: `scripts/status.mjs` (resume brief + metrics), `scripts/lint-task.mjs` (brief check), `scripts/check-task.mjs` (pre-review gate), `scripts/check-ui.mjs` (screenshots and UI checks), `scripts/doctor.mjs` (setup check). Run them with `node <dale-mode folder>/scripts/<name>.mjs`. They cost no tokens: prefer them to reading files.
- Other cstack skills (intake, mock-first, plan, handoff, build-task, review, security-check, compound) sit next to this folder as `../<name>/SKILL.md`.

When you brief a subagent or another agent, pass the **absolute path** of the dale-mode folder. Never pass a path relative to the project.

Runtime notes: in Claude Code read `references/claude-code-tools.md`. In Antigravity read `references/antigravity-tools.md`.

## First message

1. Restate the goal in one line and the smallest change that meets it.
2. If `.cstack/` exists, run `scripts/status.mjs` in the project root and read its brief. Read `.cstack/STATE.md` only if the brief points you there.
3. No `.cstack/` and more than a quick fix: create it from `references/templates.md` and apply the profile's git rule (below).
4. Pick one playbook. Copy its steps into the checklist. Say which playbook in one line.

## Session boundaries

Long sessions cost more and get worse (context rot). `.cstack/` and `status.mjs` rebuild context in a few hundred tokens, so end sessions freely:

- **The lead** (Claude by default, or Antigravity when `lead: gemini`): end the session and start fresh (`/clear` or a new chat) after the plan is locked, after each review wave, and before ship. Before ending, make sure STATE.md `next:` says exactly what comes next, then tell Carls: "Start a new session and say: dale-mode resume".
- **The builder:** one fresh session per task (in its own branch or worktree). Never chain build-task runs in one long chat.

## Model roles

Name roles, never model IDs (IDs change between releases).

| Role | Model |
|---|---|
| Explorer (read-only: tracing, search, bulk reads, log triage) | the cheapest model the subagent tool offers |
| Builder (`[gemini]` tasks, large mocks) | the default builder model (or Orchestrator in Antigravity) |
| Lead & full reviewer (intake, plan, `[claude]` tasks, `full` review, security) | the default lead model (pure flagship reasoning in Antigravity when `lead: gemini`) |

Never put a builder or reviewer on a cheap model to save quota: one rework cycle costs more than it saves. The runtime notes and `references/fallback-lead.md` map these roles to real names.

## Playbooks

| Playbook | Use when |
|---|---|
| `new-project` | A new app or a new client or work request. Starts from an intake form. |
| `feature` | New or changed behavior in an existing project. |
| `bug-fix` | Something is broken. |
| `ship` | Code is done and needs review, a security check and a release. |
| `resume` | Picking up work from an earlier session, or from the other AI. |
| `quick` | Under about 30 lines in one or two files, no new dependency, schema or auth change. No playbook file: edit, prove, add one line to STATE.md `log`. |

If nothing fits, use the closest playbook and say what you changed about it.

## Who does what

Claude leads. Gemini builds. Carls decides.

- **The lead** (Claude by default; Antigravity when `lead: gemini`): intake, mock, plan, task briefs, review, security check, merges, STATE.md, the final report. The lead writes code itself for the `quick` lane, for small review fixes, and for `[claude]` (lead-tier / high-risk) tasks.
- **The builder** (Gemini in Antigravity): implements `[gemini]` (builder-tier) tasks with **build-task**, and reviews `[claude]` tasks when asked (cross-model review).
- **Carls**: approves mocks and plans, picks between options, runs anything that needs his accounts.

Task tags (`[claude]` / `[gemini]`) classify **risk**, not just vendor: `[claude]` marks lead-tier work (auth, ownership, payments, personal data, migrations, fuzzy specs) and is built by whoever holds the lead. If Gemini is out of quota, Claude builds `[gemini]` tasks and writes `built by: claude (gemini unavailable)` in the report. If Claude is unavailable, Antigravity may take the lead explicitly — follow `references/fallback-lead.md` (one lead at a time, logged switchover, review ladder, and handback). Work never waits on a tool.

## Project state: `.cstack/`

```
.cstack/
  STATE.md           phase, current playbook, pointers, short log. Lead edits only.
  intake.md          the filled intake form (new-project only)
  mock/              <slug>.html mocks, specs, steps files and approval-<slug>.md
  design.md          look, motion and the reasons behind them (UI projects)
  decisions.md       one entry per decision
  plan.md            architecture, security boundary, ordered task list
  tasks/NNN-slug.md  one file per task. The source of truth for task status.
  learnings/         one file per lesson (compound)
  proof/             screenshots and logs used as evidence
  security-report.md latest security check
```

**Task status lives in the task files**, not in STATE.md. A task is: `open` (no report), `built` (latest report, no review after it), `passed` or `failed` (latest review result), or `superseded`. `scripts/status.mjs` reads this for you.

## Git rules

- One branch per task: `task/NNN-slug`, made from the current work branch. For tasks running in parallel, each gets its own worktree: `git worktree add ../<repo>-NNN task/NNN-slug`.
- The builder commits code, report and nothing else on that branch. Only the lead edits STATE.md, so there are no merge conflicts on it.
- After a review **passes**, the lead merges the task branch into the work branch, then removes its worktree. A task whose dependencies are not merged does not start.
- Every commit must pass the project's checks. No red commits.

## Profiles and what gets committed

Read `profile:` from STATE.md. Default `personal`.

| Profile | Approval | `.cstack/` in git |
|---|---|---|
| `personal` | Carls, one line in chat is enough | Commit all, except `security-report.md` (gitignored). |
| `work` | the internal requester | Commit `plan.md`, `design.md`, `mock/`, `decisions.md`, `tasks/`, `learnings/`. Gitignore `intake.md`, `security-report.md`, `proof/`. Never change server config: write the request for the server provider instead. Follow the repo's Git host and conventions. |
| `client` | the client | Gitignore all of `.cstack/`. It stays on Carls's machine (back it up separately). Builders in worktrees read task files by absolute path from the main checkout. No client data in commits, logs or fixtures. Write `decisions.md` and `plan.md` so the client could read them. |

## Autonomy

Proceed without asking on anything reversible: edits, local commands, branches, worktrees, local commits, merges of reviewed task branches into the local work branch, dev dependencies the plan names.

Always stop and ask before: pushing to a shared branch, force-push, deploying, deleting data or files outside the project, running a migration on a non-local database, sending anything to a person, adding a paid service, or adding a dependency the plan did not name.

When asked "should I do X?", give a real answer. "This doesn't earn its place" is a valid answer.

## Saving usage

- Run `scripts/status.mjs` instead of reading every task file, and `scripts/check-task.mjs` before reading any diff.
- Read files by path and section. Search before opening.
- The lead writes briefs, not code, for routine tasks over about 30 lines.
- Don't paste large outputs into chat. Save them in `.cstack/proof/` and read back the exit code, first error and failing tests.
- Keep sessions short (see Session boundaries) and use the cheap model for read-only exploration.
- Pick the `quick` lane when it fits.

## Done means proven

Never report done from "it compiles" or an agent's word. Run the thing, open the page, read the actual value, or run the test that covers it. Paste the command and its real output, or the screenshot path in `.cstack/proof/`. If you could not verify, say "not verified" and why.

## The reply

Lead with what changed for Carls. Then: what you did, how you proved it, decisions he needs to make (numbered options, your pick marked), and what's next. Short sentences. Label claims as measured, inferred or guess when it matters.
