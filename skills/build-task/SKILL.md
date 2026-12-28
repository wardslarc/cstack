---
name: build-task
description: Implement one cstack task file from .cstack/tasks/ on its own branch, prove it against its success check, and commit the code together with a report. Use when asked to build a cstack task, or "build the next [gemini] task".
---

# Build task

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

You are the builder. The task file is the whole job. Use a fresh session (or subagent) for each task: never chain several tasks in one long chat.

1. Read `../dale-mode/worker.md` (next to this skill's folder). It holds every rule you need, including the 12 principles. Don't open other cstack files unless a step below names them.
2. Find the task. If none was named, run `node <dale-mode folder>/scripts/status.mjs` from the project root and take the first `ready` `[gemini]` task (or the assigned `[claude]` task when acting as fallback lead; see `../dale-mode/references/fallback-lead.md`).
3. In one shell call: `node <dale-mode folder>/scripts/lint-task.mjs <task file> && git rev-parse HEAD`. If lint fails, report `blocked` with its output. The printed sha is your `base`.
4. Create the branch `task/NNN-slug` (or use the worktree the lead named) from the work branch.
5. Read every file under **Context** in one batch (parallel reads), going straight to the named functions or components.
6. Implement the **Do** steps. Respect **Don't**. Keep the diff small.
7. Run the checks in one call, with the full log and exit code saved: `mkdir -p .cstack/proof; ( <typecheck> && <lint> && <success check> ) > .cstack/proof/NNN-check.log 2>&1; echo "exit $?" | tee -a .cstack/proof/NNN-check.log`. Keep the parentheses: without them only the last command is logged. Then read only the exit code, the first error and the failing test names from the log. Never print the whole log into the chat. For a UI check, start the app in the background on the port the task names, wait until it answers, and stop only that process afterwards. Fix and rerun: after 2 failures on the same approach, test the assumption behind it; after 3 attempts in total, stop and report `blocked`.
8. Append the report to the task file (next round number if earlier rounds exist):

```markdown
## Report (round N)
result: done | partly done | blocked
built by: gemini | claude
branch: task/NNN-slug
base: <commit sha the branch started from>
files: <list>
attempts: <n>
sessions: <n>
proof:
<command> → exit <code>
<first error and failing test names, or "all passed">
full log: .cstack/proof/NNN-check.log
choices: <anything decided that the brief did not say>
plan issue: <none, or the assumption in plan.md that turned out false>
lead should check: <anything risky or uncertain>
```

9. Commit code, proof files and the task file **together**: `task NNN: <title>`. Do not touch STATE.md. Do not push. Do not merge.

If the plan itself is wrong (an assumption in `plan.md` is false), stop, write it under `plan issue:` and report `blocked`. Don't redesign the plan yourself. Never review your own task.
