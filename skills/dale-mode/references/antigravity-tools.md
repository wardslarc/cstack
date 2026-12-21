# Antigravity notes

Tool names in Antigravity:

| A skill says | Use |
|---|---|
| run a shell command, grep, glob | `run_command` |
| read a file | `read_file` (max ~800 lines per call; read the rest in ranges) |
| write / edit a file | `write_file` / `edit_file` |
| checklist / todo list | `update_steps` if present; otherwise a markdown checklist saved with `write_file` as a task artifact (`ArtifactMetadata`) |
| subagent | `invoke_subagent` (`self` for full work, `research` for read-only) |
| tasks in parallel | `run_workflow` if present, each task in its own git worktree |
| ask Carls | `ask_question` (only when the lead role allows asking; a builder never asks) |
| load a skill | read its `SKILL.md` with `read_file` |

In Antigravity you are usually the **builder**. Your entry point is the **build-task** skill. Run a full playbook only when Carls asks or when STATE.md says `lead: gemini`. If you take the lead, set `lead: gemini` in STATE.md first.

The cstack guard runs on every `run_command`. If it denies a command, do not try another way around it. Stop and report the command in your task report under `lead should check`.

For browser proof (screenshots at 390px and 1280px), use the browser or Playwright tools Antigravity provides and save images to `.cstack/proof/`.
