---
name: handoff
description: Hand one [gemini] task, or a wave of independent ones, from .cstack/tasks to Gemini in Antigravity with a ready-to-paste prompt. Use when a plan has [gemini] tasks whose dependencies have passed review and been merged.
---

# Handoff

1. Run `node ../dale-mode/scripts/status.mjs`. Take the `ready` `[gemini]` tasks: their dependencies have passed review and are merged into the work branch.
2. Lint each one: `node ../dale-mode/scripts/lint-task.mjs <file>`. Fix any task that fails. A vague brief costs more Gemini runs than it saves.
3. **One task or a wave.** Tasks that touch no common files can go out together as a wave. Each gets its own worktree. Create them now: `git worktree add ../<repo>-NNN -b task/NNN-slug <work branch>`.
4. For the `client` profile (`.cstack/` gitignored), give task paths as absolute paths into the main checkout.
5. Update STATE.md: `next: gemini building NNN[, MMM]`.
6. Give Carls the line to paste into Antigravity:

   One task:
   ```
   Use the build-task skill on .cstack/tasks/NNN-slug.md
   ```
   A wave:
   ```
   Use the build-task skill on each of these, one subagent per task, each in its own worktree: NNN-slug (../<repo>-NNN), MMM-slug (../<repo>-MMM)
   ```

7. **Optional direct dispatch.** If `agy` is on PATH and Carls has said Claude may dispatch, check `agy --help` for its one-shot prompt option and run the same line through it. Otherwise don't.
8. Tell Carls to come back with "dale-mode resume" when Gemini is done.

If Gemini is out of quota: run **build-task** yourself and write `built by: claude (gemini unavailable)` in the report.
