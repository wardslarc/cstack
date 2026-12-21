---
name: review
description: Review a returned cstack task (or a branch) for bugs that would break production, check it against its task file, record pass or fail, and merge it if it passes. Use when Gemini returns a task, before ship, or when asked to review a branch.
---

# Review

Hunt for bugs a user would hit. Style nits are not findings.

## Steps

1. **Get the diff.** For a task: `git diff <base>..task/NNN-slug` using `base` and `branch` from the latest `## Report`. For a branch: `git diff <work branch>...HEAD`.
2. **Check against the brief.** Every **Do** step done? Any **Don't** broken? Files changed outside the brief without a reason?
3. **Rerun the proof.** Run the success check yourself, on the task branch. Don't trust the report's output.
4. **Read the diff for these, in order:**
   - Wrong behavior: logic errors, off-by-one, wrong condition, missing `await`, empty or null cases a user can reach.
   - Data: lost writes, races between requests, migrations that drop or corrupt data, money math with floats.
   - Security: input not validated at the boundary, SQL or HTML built from strings, auth or ownership not checked on the server, secrets in code, wide CORS.
   - Errors: failures swallowed silently, or raw stack traces shown to users.
   - Fit: duplicates existing code, adds a dependency the plan didn't name, ignores the mock.
5. **Cross-model review.** Required for `[claude]`-tagged tasks and anything touching auth, payments, personal data or migrations. Optional otherwise. Have the other model review the same diff with this checklist, without seeing your findings: Gemini in Antigravity when Claude built it (give Carls the paste line), or a Claude subagent when Gemini built it. Keep only findings you can show with a run or a concrete input.
6. **Classify:** `blocking` (a user would hit it, or a data/security risk) or `follow-up`. Drop the rest.
7. **Record** a `## Review (round N)` section in the task file, using the template in `../dale-mode/references/templates.md`. N matches the report round.

## After the review

- **Pass:** merge `task/NNN-slug` into the work branch (`git merge --no-ff`), rerun the project's checks on the work branch, remove the worktree, add a line to STATE.md `## Log`.
- **Fail, small fix:** fix it on the task branch yourself, rerun, and record a pass with `reviewer: claude (fixed)`.
- **Fail, larger:** the same task goes back to the builder for another round. Don't make a new task. Add the blocking findings under the review. Dependent tasks stay blocked until this task passes.
- **Plan issue reported:** update `plan.md` and the affected task files (small replan), note it in `decisions.md`, then send the task back. If the change makes the task meaningless, write a new task with `supersedes: NNN` and mark NNN's last review `result: fail` with `superseded by MMM`.
