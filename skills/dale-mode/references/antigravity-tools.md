# Antigravity notes

Tool names (agy 1.6.1):

| A skill says | Use |
|---|---|
| run a shell command, grep, glob | `run_command` |
| read a file | `read_file` (max ~800 lines per call; read the rest in ranges) |
| write / edit a file | `write_file` / `edit_file` |
| checklist / todo list | `update_steps` (max 12 items: group playbook steps if there are more) |
| subagent | `invoke_subagent` (`Workspace: "inherit"` for read-only exploration or diff review; do not use `Workspace: "branch"` for git-worktree tasks) |
| tasks in parallel (a wave of 2–3) | one git worktree per task + fresh `agy -p --mode auto` run from each worktree (or manual fresh `agy` sessions). Use `run_workflow` only for larger orchestration. |
| ask Carls | `ask_question` (a builder never asks) |
| load a skill | read its `SKILL.md` with `read_file` |

## Model roles

`invoke_subagent` takes a `Model` alias. Use only these:

| Role | Alias |
|---|---|
| Explorer (read-only: research, tracing, search, log triage) | `flash` |
| Builder (standard code edits in a fresh session) | `inherit` (default; Orchestrator works well) |
| Read-only independent review / complex analysis subagent | `pro` |

Never name concrete model IDs in cstack files. Check `agy models` to see which flagship reasoning, Orchestrator, and third-party models your plan exposes.

## Your role

In Antigravity you are usually the **builder**. Your entry point is the **build-task** skill, in a fresh session per task.

You are also the **cross-model reviewer** for `[claude]` tasks: when asked, use the **review** skill's checklist on the filtered diff in `.cstack/proof/NNN-diff.patch`, without seeing Claude's findings.

When Claude Code is unavailable (or Carls asks you to lead, or STATE.md says `lead: gemini`), read `references/fallback-lead.md` and run the full playbook as lead. Never edit STATE.md on a task branch, even when leading.

## Guard

The cstack guard runs on every `run_command` (contract: stdin `toolCall.args.CommandLine`, reply `{"decision":"deny","reason":...}` with exit 0). If it denies a command, don't work around it. Stop and report the command under `lead should check` (or ask Carls to run it if you are the lead).

## Browser proof

Run `scripts/check-ui.mjs` for 390px and 1280px screenshots and UI checks (needs a local Chrome or Chromium; `doctor.mjs` checks it), then open the images. The Playwright MCP is only for browsing by hand. If neither works, say so in the report. Don't claim visual checks you didn't run.

## One-shot dispatch

The lead (Claude Code, or Antigravity when leading) may dispatch fresh builder sessions non-interactively, with Carls's permission, from each task's worktree:
`cd ../<repo>-NNN && agy -p --mode auto "Use the build-task skill on .cstack/tasks/NNN-slug.md"`
Each `agy -p` call is a fresh session. The guard still runs. For Tier-2 cross-family diff reviews in Antigravity, pass `--model <claude-model>` (see `references/fallback-lead.md`).
