# cstack

- If the project has `.cstack/STATE.md`, read it before changing anything, and follow its `profile`, `lead` and `next` lines.
- If you were asked to build a task, use the **build-task** skill. If asked to lead (or STATE.md says `lead: gemini`), use **dale-mode** and follow `references/fallback-lead.md`.
- Never edit `.cstack/STATE.md` on a task branch. Only the lead edits it on the work branch (when STATE.md says `lead: gemini`).
- If the cstack guard refuses a command, don't work around it. Report it to the lead (or ask Carls to run it if you are the lead).
- Build each task in a fresh session. Use `flash` only for read-only exploration subagents and `pro` for read-only independent diff reviews.
