---
name: plan
description: Turn an approved intake and mock into an architecture summary with a security boundary, a decision log, and small ordered task files tagged [claude] or [gemini] in .cstack/. Use after mock approval, or in small mode to add tasks for a feature.
---

# Plan

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

Output: a plan a builder with no context can follow, one task at a time, each ending in a check.

Before planning, search `.cstack/learnings/` for the areas, libraries and features involved. Carry each matching lesson into the relevant task's **Context → Learnings** or **Don't**.

## Full mode (new project)

1. **Architecture.** In `.cstack/plan.md` write, in under 40 lines: stack, folder layout, data model (tables or types with fields), main routes or screens, where secrets live, and hosting. Prefer the stack the requester or repo already uses. Default for new web apps, unless the intake says otherwise: Next.js + TypeScript + SQLite or Postgres.
2. **Security boundary.** Add a section to `plan.md`:

   ```markdown
   ## Security boundary
   - Auth: <who logs in, how, where the session is checked>
   - Ownership: <the rule, e.g. "a user only sees quotes where quote.ownerId = session.userId", and where it is enforced>
   - Personal data: <what is stored, who can see it, retention; Data Privacy Act duties if PH users' personal data is stored>
   ```

   Every task that touches one of these lines gets `[claude]` and a success check that tests the rule (for example: user B requesting user A's record gets 404).
3. **Decisions.** For each choice someone could reasonably have made differently, append to `.cstack/decisions.md`:

   ```markdown
   ## D-001 <short title> (<YYYY-MM-DD>)
   Chose: ...
   Why: ...
   Rejected: <option> because ...
   Revisit if: ...
   ```

4. **Tasks.** Break the build into tasks that are each **one complete vertical slice** (for example: the quote list, from query to screen, with its test), about 100 to 350 lines of change. Each task has a fixed startup cost, so a medium feature should be 3 or 4 tasks, not 10. The success check must cover the whole slice. Order tasks so each can be checked alone: setup and data model first. In **Context**, point to files plus function or component names; line numbers only as hints. Write each to `.cstack/tasks/NNN-slug.md` using the task template in `../dale-mode/references/templates.md`, and list them in `plan.md`. Lint each: `node <dale-mode folder>/scripts/lint-task.mjs <file>`.
   **UI work:** the first task with a screen also turns `.cstack/design.md` into code: colors, type, spacing and motion timings as theme variables, plus the base components that screen needs. Later tasks depend on it and import from it, so they never pick their own values. From then on the code is the source of truth, and `design.md` keeps the reasons. If the stack has a well-kept accessible component set (for example shadcn/ui with React), consider it, and list it under **Don't → No new dependencies unless listed here** in that task. Every UI task gets a **Context → Design** line and a `check-ui.mjs` run in its success check, with the steps file of each top task it completes. If the app needs a login, write `<slug>-steps-1-app.json` with the login steps first and name the `$TEST_` variables in the task, never their values.
5. **Tag each task by risk** (not just vendor; whoever holds the lead builds `[claude]` tasks — see `../dale-mode/references/fallback-lead.md`):
   - `[gemini]` (builder-tier): well-specified implementation: CRUD, UI from the mock, tests, wiring.
   - `[claude]` (lead-tier): auth, ownership checks, payments, personal-data handling, migrations, fuzzy specs, integration across many modules.
6. **Parallel waves.** Group tasks that share no files and don't depend on each other into waves of **at most 3** in `plan.md`, so handoff can send them together.
7. **Session boundary.** When the plan is locked, update STATE.md `next:` and end the session. Building starts in a fresh session.

## Small mode (feature)

Skip architecture. Update the security boundary if the feature touches auth, ownership or personal data. Append decisions. Add only the new tasks, numbered after the last one, and lint them. The **UI work** rule above applies; if the repo already has a theme, point to it instead of making one.
