# Feature

**Claude designs and reviews. Gemini builds.** Stay the lead.

1. **Trace.** Find the code the feature touches. Read by search and section. Write a five-line summary of how it works today in your notes, not in chat.
2. **Shape.** Name the data shape and states first (principle 2). If it crosses a module or API boundary, write the function signatures and types before any logic.
3. **UI?** If users will see something new, run **mock-first** with the feature's slug (a new file; the old mocks stay), and get approval per the profile.
4. **Plan.** Run the **plan** skill in small mode: append tasks to `plan.md`, add decisions to `decisions.md`. Each task ends in a check.
5. **Build.** `[gemini]` tasks → **handoff**. `[claude]` tasks → build them yourself on their own branch, then get a cross-model review.
6. **Review each returned task** with the **review** skill. A pass merges it; dependent tasks start only after that merge.
7. **Prove.** Run the feature end to end on the real surface (browser, API call, CLI). Save the evidence.
8. **Compound.** If anything surprised you, run **compound**.
9. Update STATE.md. If the feature is ready to release, run the **ship** playbook.

**Reply:** what was built, the shape you chose and why, proof, open decisions.
