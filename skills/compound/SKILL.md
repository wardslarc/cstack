---
name: compound
description: Capture one lesson from solved, verified work in its cheapest durable form (a test, a lint rule, a script, or a note in .cstack/learnings/) so the next task starts smarter. Use after a bug fix, a surprise, or a correction Carls had to make.
---

# Compound

Each finished task should make the next one easier. One lesson per run.

1. **Is there a lesson?** Only if all hold: the work is solved and verified; the lesson is not obvious from the code, tests or docs; forgetting it would plausibly cause the same problem again. If not, write nothing and say why in one line.
2. **Pick the cheapest form that stops a repeat**, in this order:
   1. A test that fails if the mistake comes back.
   2. A lint rule, type, or check script.
   3. A line in the project's `CLAUDE.md` / `GEMINI.md` / `AGENTS.md`, if every future task needs it.
   4. A learning note.
3. **Learning note.** Search `.cstack/learnings/` first and update an existing note instead of adding a duplicate. Otherwise write `.cstack/learnings/<slug>.md`:

   ```markdown
   ---
   tags: [area, library, symptom]
   date: <YYYY-MM-DD>
   ---
   # <What went wrong, as a searchable phrase>

   Symptom: <what you saw>
   Cause: <the real root cause>
   Fix: <what fixed it, file:line or commit>
   Next time: <one rule>
   ```

4. **Close the loop.** The **plan** skill and the bug-fix playbook search `learnings/` before work. Keep titles and tags searchable.

Lessons that apply to every project (not just this one) go in a note to Carls at the end of the reply, so he can add them to cstack itself.
