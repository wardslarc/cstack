# cstack

My engineering stack for AI-assisted development. **Claude leads, Gemini builds, I decide.**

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
| `scripts/status.mjs` | Prints the resume brief from the task files and git: ready tasks, blocked tasks, drift |
| `scripts/lint-task.mjs` | Fails a task file that is missing a goal, file paths, don'ts or a real success check |
| `scripts/doctor.mjs` | Checks node, git, agy and the scanners, and self-tests the guard |

All live in `skills/dale-mode/scripts/`. No dependencies.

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
