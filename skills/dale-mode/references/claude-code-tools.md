# Claude Code notes

- Todo list: use the built-in todo tool. Copy playbook steps into it verbatim.
- Subagents: use them for bulk reading and for cross-model-style independent review. Give each subagent file paths, not pasted content, and start its brief with: `Read <absolute path of the dale-mode folder>/worker.md before anything else.` The dale-mode folder is the folder this file's parent `SKILL.md` was loaded from.
- Skills in this plugin are prefixed: `/cstack:dale-mode`, `/cstack:review`, and so on.
- The destructive-command guard runs as a PreToolUse hook. When it asks, read the reason before approving.
- Handing a task to Gemini: use the **handoff** skill. Direct dispatch through `agy` only with Carls's say-so (see handoff step 7).
- Browser proof: if you have no browser tool here, ask the builder in Antigravity for the screenshots, or mark the step not verified.
