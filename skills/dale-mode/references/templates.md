# cstack templates

## STATE.md

Only the lead edits this file. Keep it under 25 lines. Task status is NOT kept here: it lives in the task files.

```markdown
# <Project name>

profile: personal | work | client
lead: claude | gemini
phase: intake | mock | plan locked | building | shipping | shipped
playbook: <current playbook>
work branch: <branch tasks merge into>
next: <one line: the next concrete step>
blocked on: <none, or what and who>
mock: <path to approved mock>
version: <last shipped version, or none>

## Log
- <YYYY-MM-DD> <one line per notable event, newest last; keep the last 10>
```

## Task file

```markdown
# NNN <title> [gemini|claude]

depends on: <task numbers or none>
supersedes: <task number, only for a replacement task>

## Goal
<One sentence.>

## Context
- Read: <file path + function/component name, e.g. `src/lib/quote.ts` (calcTotal); line numbers only as a hint>
- Data shape: <types/tables involved>
- Mock: <.cstack/mock/<slug>.html, screen name, if UI>
- Design: <theme file and base components to import; `.cstack/design.md` for the reasons, if UI>
- Learnings: <relevant .cstack/learnings/ files, or none>

## Do
1. ...

## Don't
- Don't touch: <files>
- No new dependencies unless listed here: <list or none>

## Success check
<A command to run, or exact steps to click, and the expected result.>
<If UI: start the app from this task's branch or worktree in the background on port 4NNN (task 012 → 4012), run `node <dale-mode folder>/scripts/check-ui.mjs http://localhost:4NNN/<page> --name NNN-<screen> [--steps .cstack/mock/<slug>-steps-1.json]` → no FAIL, then stop the app>
```

## design.md

At most 40 lines. Values first, reasons in a few words.

```markdown
# Design: <product>

purpose: operate | persuade | browse | read (per area if mixed)
source: new | brand | extracted from <paths>

## Direction
- Product: <what it does and for whom, one plain sentence>
- Character: <2-3 concrete words; not clean, modern, sleek, minimal or premium>
- World: <the place or material it belongs to, and what that gives the look>
- Key moment: <the one screen or element that gets the most care>
- Signature: <one small detail only this product would have>

## Tokens
- Color: <background, surface, text, muted text, border, accent, success, warning, danger: hex>; what each accent or category color means
- Type: <families and why>; sizes <4-6 steps>; weights <2-3>
- Space: <scale>; radius <values>; control height <px, 44 or more on phones>
- Motion: fast <ms>, normal <ms>, easing <curve>; used for <what moves and why>

## Rules
- Do: <2-4 rules specific to this product>
- Don't: <2-4 defaults this product avoids, and why>
```

## Report (appended by the builder; one per round)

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

## Review (appended by the lead; one per round)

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
