# Feature

**The lead designs and reviews. The builder builds.** Stay the lead (see `references/fallback-lead.md` if Antigravity leads).

1. **Trace.** Hand this to a read-only subagent on the cheap model (see Model roles): find the code the feature touches and return a five-line summary of how it works today, with file and function names.
2. **Shape.** Name the data shape and states first (principle 2). If it crosses a module or API boundary, write the function signatures and types before any logic.
3. **UI?** If users will see something new, run **mock-first** with the feature's slug (a new file; the old mocks stay; usually direct mode), and get approval per the profile. It reuses `.cstack/design.md`, or writes one from the existing code if there is none.
4. **Plan.** Run the **plan** skill in small mode: append tasks to `plan.md`, add decisions to `decisions.md`. Each task ends in a check.
5. **Build.** `[gemini]` tasks → **handoff**. `[claude]` (lead-tier) tasks → build them yourself on their own branch, then get an independent review (see **review**).
6. **Review each returned task or wave** with the **review** skill, in a fresh session. A pass merges it; dependent tasks start only after that merge.
7. **Prove.** Run the feature end to end on the real surface (browser, API call, CLI). Save the evidence.
8. **Compound.** If anything surprised you, run **compound**.
9. Update STATE.md. If the feature is ready to release, run the **ship** playbook.

**Reply:** what was built, the shape you chose and why, proof, open decisions.
