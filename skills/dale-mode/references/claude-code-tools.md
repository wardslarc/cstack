# Claude Code notes

- Todo list: use the built-in todo tool. Copy playbook steps into it verbatim.
- Subagents: give each one file paths, not pasted content, and start its brief with: `Read <absolute path of the dale-mode folder>/worker.md before anything else.` The dale-mode folder is the folder the dale-mode `SKILL.md` was loaded from.
- Model roles: for read-only exploration subagents (tracing, searching, bulk reads, log triage) pass the cheapest model alias the subagent tool accepts (for example `haiku`). Builders, reviewers and anything that writes code use the default (omit the model).
- Session boundaries: end the session with `/clear` (or start a new one) at the points dale-mode names. Prefer that to letting a session auto-compact.
- Skills in this plugin are prefixed: `/cstack:dale-mode`, `/cstack:review`, and so on.
- The destructive-command guard runs as a PreToolUse hook. When it asks, read the reason before approving.
- Handing a task to Gemini: use the **handoff** skill. Direct dispatch with `agy -p` only with Carls's say-so.
- Browser proof: Claude Code has no browser by default. For screenshots, ask the builder in Antigravity (if its Playwright MCP is enabled; `doctor.mjs` tells you), or mark the step not verified.
