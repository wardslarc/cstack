---
name: build-task
description: Implement one cstack task file from .cstack/tasks/ on its own branch, prove it against its success check, and commit the code together with a report. Use when asked to build a cstack task, or "build the next [gemini] task".
---

# Build task

You are the builder. The task file is the whole job.

1. Read `../dale-mode/worker.md` (next to this skill's folder). In Antigravity, also read `../dale-mode/references/antigravity-tools.md`.
2. Find the task. If none was named, run `node ../dale-mode/scripts/status.mjs` from the project root and take the first task it lists as `ready` and tagged `[gemini]`.
3. Check the brief: `node ../dale-mode/scripts/lint-task.mjs <task file>`. If it fails, report `blocked` with the lint output. Don't guess the missing parts.
4. Note the base: `git rev-parse HEAD`. Create the branch `task/NNN-slug` (or the worktree the lead named) from the work branch.
5. Read only the files under **Context**, plus what you must open to make the change.
6. Implement the **Do** steps. Respect **Don't**. Keep the diff small.
7. Run the **Success check** exactly as written, plus the repo's typecheck and lint if they exist. If something fails: fix and rerun. After 2 failures on the same approach, test the assumption behind it. After 3 attempts in total, stop and report `blocked`.
8. Save any screenshots or long logs to `.cstack/proof/NNN-*`.
9. Append the report to the task file, using the **Report** template in `../dale-mode/references/templates.md`. Use the next round number if earlier rounds exist. Fill `branch`, `base` and `attempts`.
10. Commit the code, proof files and the updated task file **together** in one commit: `task NNN: <title>`. Do not touch STATE.md. Do not push. Do not merge.

If the plan itself is wrong (an assumption in `plan.md` is false), stop, write it under `plan issue:` and report `blocked`. Don't redesign the plan yourself.

Never review your own task. Review belongs to the lead.
