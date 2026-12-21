# cstack

- If the project has `.cstack/STATE.md`, read it before changing anything, and follow its `profile`, `lead` and `next` lines.
- If you were asked to build a task, use the **build-task** skill. If asked to pick up or continue the project, use **dale-mode** with the resume playbook.
- Never edit `.cstack/STATE.md` unless STATE.md says `lead: gemini`.
- If the cstack guard refuses a command, don't work around it. Report it.
- Build each task in a fresh session. Use the `flash` model alias only for read-only subagents.
