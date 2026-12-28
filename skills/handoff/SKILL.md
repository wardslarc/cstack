---
name: handoff
description: Hand one [gemini] task, or a wave of 2–3 independent ones, from .cstack/tasks to Gemini in Antigravity, with a ready-to-paste prompt or an agy dispatch. Use when a plan has [gemini] tasks whose dependencies have passed review and been merged.
---

# Handoff

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

1. Run `node <dale-mode folder>/scripts/status.mjs`. Take the `ready` `[gemini]` tasks: their dependencies have passed review and are merged into the work branch.
2. Lint them: `node <dale-mode folder>/scripts/lint-task.mjs <files...>`. Fix any task that fails. A vague brief costs more Gemini runs than it saves.
3. **One task or a wave.** Tasks that share no files and have no dependency on each other can go out together. **Cap a wave at 3 tasks.** Beyond 3, worktree overhead and hidden conflicts (shared types, routes, styles) grow faster than the time saved. Give each wave task its own worktree now: `git worktree add ../<repo>-NNN -b task/NNN-slug <work branch>`.
4. For the `client` profile (`.cstack/` gitignored), give task paths as absolute paths into the main checkout, and check that the mock, spec and steps paths inside each task are absolute too.
5. Update STATE.md: `next: gemini building NNN[, MMM]`.
6. **Dispatch.**

   If Carls has said the lead may dispatch and `agy` is on PATH, run one fresh one-shot session per task, with its working directory set to that task's worktree:
   ```
   cd ../<repo>-NNN && agy -p --mode auto "Use the build-task skill on .cstack/tasks/NNN-slug.md"
   ```
   Otherwise give Carls the line to paste into a fresh Antigravity session opened in the worktree (one fresh session per task in a wave — do not use `invoke_subagent` with `Workspace: "branch"`):
   ```
   Use the build-task skill on .cstack/tasks/NNN-slug.md
   ```
   For a wave, list each worktree path (`../<repo>-NNN`, `../<repo>-MMM`) with its task file.

7. This is a session boundary. Tell Carls: when the builder is done, start a new lead session and say "dale-mode resume".

If Antigravity is the lead (`lead: gemini`), use the exact same worktree + `agy -p --mode auto` (or fresh session) dispatch; see `../dale-mode/references/fallback-lead.md`. If Gemini is out of quota: run **build-task** yourself and write `built by: claude (gemini unavailable)` in the report.
