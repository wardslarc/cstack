# cstack

My engineering stack for AI-assisted development. **Claude leads, Gemini builds, I decide.** When Claude Code is unavailable, Antigravity can take the lead cleanly without dropping the bar.

cstack borrows from the packs I reviewed and keeps it lean, about ten skills:

- **pstack** (poteto): one router skill, short playbooks, small principles, a worker file every subagent reads first, and "prove it works".
- **Superpowers**: one repo that installs into both Claude Code and Antigravity.
- **Compound Engineering**: every fix leaves a lesson the next plan reads.
- **GSD**: state lives on disk (`.cstack/`), so any session or AI can pick up the work.
- **gstack**: a guard against destructive commands, and the rule that a skill must beat a plain prompt to stay.

And my own rules: **mock first, approval before code, a decision log, and a security check before ship.**

## Install

### Claude Code

```
/plugin marketplace add wardslarc/cstack
/plugin install cstack@cstack
```

Local copy instead: `/plugin marketplace add ./cstack`, then `/plugin install cstack@cstack`. Commands get a prefix: `/cstack:dale-mode`.

The destructive-command guard needs Node on PATH.

### Antigravity

```
agy plugin install https://github.com/wardslarc/cstack
```

Local copy: `agy plugin install ./cstack`. Check with `agy plugin list`.

Antigravity loads the guard from `hooks.json` at the plugin root and the always-on rule from `rules/AGENTS.md`.

### After installing

Run the doctor once. It checks tools, scanners and hook wiring:

```
node <path to cstack>/skills/dale-mode/scripts/doctor.mjs
```

**Keep one source of truth.** Make your cstack folder a git repo and edit only there. Installed copies (Claude Code's plugin cache, `~/.gemini/config/plugins/cstack`) don't update until you reinstall: rerun the install commands after each change.

## Use

Start every non-trivial task in Claude Code with:

```
/cstack:dale-mode <what you want>
```

It picks a playbook:

| Playbook | For |
|---|---|
| new-project | intake → mock → approval → plan → hand tasks to Gemini |
| feature | trace → shape → plan tasks → build → review each → prove |
| bug-fix | reproduce → narrow down with evidence → root-cause fix → regression test |
| ship | checks → review → security check → proof → stop for my go |
| resume | rebuild context from `.cstack/` and continue |
| quick | small changes: edit, prove, one line in STATE.md |

When Claude hands off a task, paste the line it gives you into Antigravity:

```
Use the build-task skill on .cstack/tasks/003-product-list.md
```

Then back in Claude Code: `/cstack:dale-mode resume`. Claude reviews what Gemini built.

## Skills

| Skill | Who runs it | What it does |
|---|---|---|
| `dale-mode` | Claude | Router: picks the playbook, runs the rest |
| `intake` | Claude | Request → `.cstack/intake.md` with profile (client / work / personal) |
| `mock-first` | Claude | Clickable single-file HTML mock + approval record |
| `plan` | Claude | Architecture, decision log, task files tagged `[claude]` / `[gemini]` |
| `handoff` | Claude | Readies a task for Gemini and gives you the paste line |
| `build-task` | Gemini | Builds one task to its success check, commits, writes a report |
| `review` | Claude | Reruns the proof, hunts real bugs, records pass/fail |
| `security-check` | Claude | Scanners (gitleaks, audit, osv-scanner, semgrep) + web checklist |
| `compound` | Claude | Saves one lesson as a test, rule or learning note |

## Project state

```
.cstack/
  STATE.md  intake.md  mock/  decisions.md  plan.md  tasks/  learnings/  proof/  security-report.md
```

It is the handoff between Claude, Gemini and future sessions. Task status lives in the task files; `STATE.md` holds only the phase and pointers, and only the lead edits it. What gets committed depends on the profile: all of it for personal projects, the plan, decisions and tasks for work, nothing for client repos.

## Scripts

| Script | What it does |
|---|---|
| `scripts/status.mjs` | Prints the resume brief from the task files and git: ready tasks, blocked tasks, drift, and metrics (rounds, rework, attempts, sessions) |
| `scripts/lint-task.mjs` | Fails a task file that is missing a goal, file paths, don'ts or a real success check |
| `scripts/check-task.mjs` | Free pre-review gate: forbidden files, dependency changes, STATE.md edits, secrets; writes a filtered diff |
| `scripts/doctor.mjs` | Checks node, git, agy, the scanners and the browser MCP, self-tests the guard, checks template copies |

All live in `skills/dale-mode/scripts/`. No dependencies.

## Changes in 0.4.0

Fallback-lead support so work continues when Claude Code is unavailable (designed and cross-reviewed by Claude and Gemini):

- **Single fallback reference.** All Antigravity-as-lead rules live in `skills/dale-mode/references/fallback-lead.md` (explicit logged switchover, one lead at a time, model roles, review ladder, handback).
- **Risk-based tags.** `[claude]` and `[gemini]` stay, redefined by risk (`[claude]` = lead-tier, built by whoever holds the lead; `[gemini]` = builder-tier).
- **3-tier model roles.** Explorer (`flash`), Builder (default / Orchestrator), and Lead & full reviewer (pure flagship reasoning). Third-party Claude inside Antigravity is cost-limited to Tier-2 full-diff reviews unless Carls opts in.
- **Parseable cross-family tracking.** Reviews now record `cross-family: yes | no`. `status.mjs` and `ship` flag any `full`-tier task with `cross-family: no`; shipping one requires Carls's explicit go naming those tasks plus a recorded entry in `decisions.md`, and Claude catches up on them first on handback.
- **Worktree dispatch fix.** Dropped `invoke_subagent` with `Workspace: "branch"` (which conflicted with git worktrees); parallel waves use `git worktree` + `agy -p --mode auto` from each worktree (or manual fresh sessions).
- **Guard & doctor.** Guard stays `deny` in Antigravity with lead-aware wording; `doctor.mjs` now checks `claude` CLI and summarizes Antigravity's lead-grade models.

## Changes in 0.3.0

Cost and quota changes, worked out with Gemini Neon (measured answers from inside Antigravity):

- **Session boundaries.** Claude starts fresh after the plan is locked, after each review wave and before ship. Gemini gets a fresh session per task.
- **Model roles.** Cheap models only for read-only exploration (tracing, search, log triage). Builders and reviewers stay on the default. Files name roles, not model IDs.
- **`check-task.mjs`.** A free gate before review: forbidden paths, dependency and lockfile changes, STATE.md edits, secrets (gitleaks, or a regex fallback). Writes a filtered diff without lockfiles or generated assets.
- **Fewer startup steps.** Report and Review templates are inlined (doctor checks they match `templates.md`). Reads are batched, checks are chained, and logs go to `.cstack/proof/` with only the exit code, first error and failing tests read back.
- **Mocks.** 1–3 screens: Claude builds them. 4 or more: Claude writes a spec, Gemini builds and screenshots, Claude checks.
- **Tasks and review.** Tasks are vertical slices of ~100–350 lines. Waves are capped at 3, with the full suite run once per wave. Light review for routine tasks, full review plus cross-model review for risky ones.
- **Metrics.** Reports log attempts and sessions; `status.mjs` prints average rounds and rework, so you can tell which changes earn their place.
- **Dispatch.** `agy -p --mode auto` for one-shot Gemini runs, with your permission.

## Changes in 0.2.0

- Guard now runs in Antigravity too (`hooks.json` at the root) and catches `rm --recursive`, `git restore .`, `git checkout .` and `find -delete`.
- `dale-mode` is visible in Antigravity, and `rules/AGENTS.md` makes it read `.cstack/STATE.md` automatically.
- Antigravity tool names updated.
- One branch per task, worktrees for parallel waves, the lead merges after review. Rework happens as new rounds in the same task file.
- The builder commits code and report together and never touches STATE.md.
- A canonical STATE.md and task template in `references/templates.md`.
- The plan gets a security boundary section. Cross-model review is mandatory for `[claude]` tasks.
- `.cstack/` commit rules per profile. Feature mocks get their own file. Bug fixes commit test and fix together.

## Make it better

Run it on real work. When a skill doesn't beat a plain prompt, cut it. When the same correction comes up twice, add it to `skills/dale-mode/references/principles.md` or a playbook.

MIT licensed.
