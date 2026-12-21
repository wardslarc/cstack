# cstack principles

Twelve rules. Each says when it applies. In your report, name a principle only when it changed a choice, and say which choice.

## Build

1. **Smallest change that works.** Any diff. Prefer deleting to adding. No abstraction with one caller. No code for states that cannot happen.
2. **Data shape first.** Before writing logic. Name the types, tables and states. Use a state machine or a lookup table instead of scattered if-statements.
3. **Guard the edges, trust the middle.** Validation and error handling. Check input at the boundary (forms, API routes, env, files, third-party responses). Inside, trust your own types.
4. **Search before building.** Anything unfamiliar. Check the repo, the framework docs and existing packages before writing something new.
5. **Mock before code.** Anything a user will see. An approved mock comes before any build task. Changing a mock costs minutes; changing shipped UI costs days.

## Verify

6. **Prove it works.** Before saying done. Check the real thing (run it, open it, read the value). "It compiles" and "the agent said so" are not proof.
7. **Fix the root cause.** Debugging. Trace the symptom back to where things first went wrong and fix it there. A guard is only a fix when the state it guards is legitimate.
8. **Test what users see.** Writing tests. Assert behavior a user or caller can observe, so tests survive refactors.
9. **Two failures, question the premise.** When two fixes built on the same assumption both fail. Write the assumption down and test it directly before a third try. After 3 tries in total, stop and report blocked.

## Work

10. **Small verifiable steps.** Multi-step work. Each task ends in a check. Verify it before starting the next. One commit per task.
11. **Write it down once.** Decisions go in `decisions.md`, lessons go in `learnings/`. If you write the same instruction twice, turn it into a script, a lint rule or a test.
12. **Secure by default.** Always. No secrets in code or commits. Parameterized queries. Auth checked on the server. Least privilege. Dependencies from known sources only.
