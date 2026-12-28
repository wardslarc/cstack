---
name: review
description: Review a returned cstack task (or a wave of them, or a branch) for bugs that would break production, check it against its task file, record pass or fail, and merge it if it passes. Use when Gemini returns a task, before ship, or when asked to review a branch.
---

# Review

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

Hunt for bugs a user would hit. Style nits are not findings.

## 1. Free gate first

Run `node <dale-mode folder>/scripts/check-task.mjs NNN` from the main checkout's project root, with the work branch checked out (not the task branch: there the brief is the builder's own copy). It costs no tokens. It finds the report on the task branch, even when the task was built in another worktree. It checks forbidden paths, dependency changes, STATE.md edits and secrets, and writes a filtered diff (no lockfiles, proof files or generated assets) to `.cstack/proof/NNN-diff.patch`.

- Any `FAIL`: record a failed review with its output and send the task back. Don't read the diff.
- `WARN ... NOT SCANNED`: the secret scan did not run. Say so in the review; it is not a pass. Ship stays blocked until the scan runs (see **security-check**).
- `WARN` about a passed review already on the branch: ignore that review unless you wrote it.
- `WARN` on dependencies: check `package.json` (or equivalent) by eye for anything not allowed.

## 2. Pick the tier

| Tier | When | What you do |
|---|---|---|
| **light** | `[gemini]` task that touches none of: auth, ownership, payments, personal data, migrations | Read the filtered diff, rerun the success check, check the brief's Do/Don't. |
| **full** | `[claude]` task, or anything touching the list above | Everything in light, plus the full checklist below, plus **cross-model review** (required). |

## 3. Read the diff (full tier: all of it; light tier: first two lines, plus UI changes)

- Wrong behavior: logic errors, off-by-one, wrong condition, missing `await`, empty or null cases a user can reach.
- Fit with the brief: every Do done, no Don't broken, no files changed outside the brief without a reason.
- Data: lost writes, races between requests, migrations that drop or corrupt data, money math with floats.
- Security: input not validated at the boundary, SQL or HTML built from strings, auth or ownership not checked on the server, wide CORS.
- Errors: failures swallowed silently, or raw stack traces shown to users.

**UI changes (both tiers):** start the app from the task's branch or worktree on port 4NNN, as in its success check, run `node <dale-mode folder>/scripts/check-ui.mjs <page url> --name NNN-<screen>` with `--steps` for each top task the change touches, and stop the app. A FAIL is blocking unless you can show it is wrong. Then open the screenshots next to the approved mock: missing states, wrong hierarchy or a broken layout are findings. Personal taste is not.

**Rerun the proof** yourself on the task branch, saving the log to the main checkout's `.cstack/proof/NNN-review.log` (a worktree's gitignored files are lost when it is removed) and reading only the exit code, first error and failing tests. Don't trust the report's output.

**Independent / cross-model review (full tier):** an independent reviewer reviews the same filtered diff (`.cstack/proof/NNN-diff.patch`) with this checklist, without the builder's reasoning or your findings.
- Default (Tier 1): Claude built it → Gemini reviews (paste line or `agy -p`); Gemini built it → Claude reviews. Set `cross-family: yes`.
- Claude Code unavailable (Tier 2 / Tier 3): follow the review ladder in `../dale-mode/references/fallback-lead.md` (third-party Claude in `agy` for `cross-family: yes`, or a fresh pure-flagship Gemini review for `cross-family: no`).
For UI, give the independent reviewer the saved screenshots with the diff; it does not start the app.
Keep only findings you can show with a run or a concrete input.

## 4. Record

Classify each finding `blocking` (a user would hit it, or a data/security risk) or `follow-up`; drop the rest. Append this to the task file that holds the report. If `.cstack/tasks/` is in git, that is the copy on the task branch (in its worktree, if it has one): commit it there, so the merge brings the report and the review together.

```markdown
## Review (round N)
result: pass | fail
tier: light | full
reviewer: claude | gemini | claude + gemini | gemini + claude (agy)
cross-family: yes | no
rounds so far: <n>
proof rerun: <command> → <result>
blocking:
- <file:line> <what breaks, and the input that breaks it>
follow-up:
- ...
```

## 5. After the review

- **Pass:** merge `task/NNN-slug` into the work branch (`git merge --no-ff`), remove the worktree, add a line to STATE.md `## Log`.
- **Wave (2–3 tasks returned together):** review each one, merge all that pass, then run the full test and build suite **once** on the work branch. If it goes red, `git bisect --first-parent` finds the merge that broke it in at most 2 runs.
- **Single task:** after merging, run the full suite on the work branch.
- **Fail, small fix:** fix it on the task branch yourself, rerun, record a pass with `reviewer: <lead> (fixed)`.
- **Fail, larger:** the same task goes back to the builder for another round, with the blocking findings under the review. Dependent tasks stay blocked.
- **Plan issue reported:** on the work branch (never on the task branch: `check-task.mjs` fails a brief changed there), update `plan.md` and the affected task files, note it in `decisions.md`, then send the task back. If the change makes the task meaningless, write a new task with `supersedes: NNN` and mark NNN's last review `result: fail` with `superseded by MMM`.
