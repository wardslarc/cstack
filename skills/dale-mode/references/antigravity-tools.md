# Antigravity notes

Tool names (agy 1.6.1):

| A skill says | Use |
|---|---|
| run a shell command, grep, glob | `run_command` |
| read a file | `read_file` (max ~800 lines per call; read the rest in ranges) |
| write / edit a file | `write_file` / `edit_file` |
| checklist / todo list | `update_steps` (max 12 items: group playbook steps if there are more) |
| subagent | `invoke_subagent` (`Workspace: "branch"` for a task in its own branch, `"share"` for read-only work) |
| tasks in parallel (a wave of 2–3) | one `invoke_subagent` per task. Use `run_workflow` only for larger orchestration. |
| ask Carls | `ask_question` (a builder never asks) |
| load a skill | read its `SKILL.md` with `read_file` |

## Model roles

`invoke_subagent` takes a `Model` alias. Use only these:

| Role | Alias |
|---|---|
| Read-only exploration: research, tracing, search, log triage | `flash` |
| Building, reviewing, anything that writes code | `inherit` (default) |

Never name concrete model IDs in cstack files.

## Your role

In Antigravity you are usually the **builder**. Your entry point is the **build-task** skill, in a fresh session per task. Run a full playbook only when Carls asks or when STATE.md says `lead: gemini`. If you take the lead, set `lead: gemini` in STATE.md first.

You are also the **cross-model reviewer** for `[claude]` tasks: when asked, use the **review** skill's checklist on the filtered diff in `.cstack/proof/NNN-diff.patch`, without seeing Claude's findings.

## Guard

The cstack guard runs on every `run_command` (contract: stdin `toolCall.args.CommandLine`, reply `{"decision":"deny","reason":...}` with exit 0). If it denies a command, don't work around it. Stop and report the command under `lead should check`.

## Browser proof

Screenshots need the Playwright MCP enabled (`agy mcp list`; `doctor.mjs` checks it). When enabled, take 390px and 1280px screenshots and save them to `.cstack/proof/`. When it isn't, say so in the report. Don't claim visual checks you didn't run.

## One-shot dispatch

Claude may dispatch you non-interactively, with Carls's permission:
`agy -p --mode auto "Use the build-task skill on .cstack/tasks/NNN-slug.md"`
Each `agy -p` call is a fresh session. The guard still runs.
