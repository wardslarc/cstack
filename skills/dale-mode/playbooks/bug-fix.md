# Bug fix

**Be scientific. Every shipped line traces to evidence.** A change that "might help" is a guess, and guesses don't ship.

1. **Reproduce it yourself.** Run the app, call the endpoint, or write a failing test. Ask Carls only if you cannot reach the surface, and say exactly why. Save the repro steps.
2. **Check the record.** Search `.cstack/learnings/` and `git log -S` / `git log -L` for the area. It may have broken before.
3. **Narrow it down.** Use a read-only subagent on the cheap model for bulk searching and log reading. List the possible causes. Run the check that rules out the most of them first. Add logging when state is unclear; don't guess. Repeat until one cause is left and you can show it with evidence.
4. **Two strikes rule.** If two fixes fail, stop and apply principle 9: write down what both fixes assumed, and test that assumption directly. After 3 tries in total, stop and report what you know.
5. **Fix at the root** (principle 7). Under about 30 lines: fix it yourself. Larger: write a `[gemini]` task with **handoff**, including the repro and the proven cause.
6. **Prove.** Write the regression test first and run it against the unfixed code: save the failing output to `.cstack/proof/`. Apply the fix and run it again: it passes. Commit the test and the fix together, so every commit stays green. The before/after output goes in the report.
7. **Compound.** Run **compound**. A bug almost always teaches something.

**Reply:** what was broken, the root cause with its evidence, the fix, and the repro output before and after.
