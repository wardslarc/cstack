# Resume

**Rebuild context from files, not memory.** Cheap first, deep only if needed.

1. Run `node <dale-mode folder>/scripts/status.mjs` from the project root. It prints the brief and flags drift (tasks built but not reviewed, passed but not merged, dirty files, unknown branches). If `.cstack/` is missing, say so and offer the `new-project` intake or a quick STATE.md built from the repo.
2. Read only what the brief points to: a task file with a new report, or the last entries of `decisions.md` if a decision is pending.
3. Tasks marked `built`: run **review** on each before anything else.
4. Fix any drift the script flagged, or list it for Carls if it needs him.
5. Give Carls the five-line brief: phase, last done, in progress, blocked on, next step.
6. Continue with the playbook STATE.md names, from its next step.

**Reply:** the five-line brief, any mismatch found, and what you are doing next.
