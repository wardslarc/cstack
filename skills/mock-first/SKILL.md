---
name: mock-first
description: Design the flow, look and motion of the screens in .cstack/intake.md (or the new screens of a feature), then get a clickable single-file HTML mock approved before any code. Small mocks the lead builds directly; larger ones the lead specs and a fresh builder builds. Use after intake, or when a feature adds UI.
---

# Mock first

A mock settles flow, look and motion cheaply. It shows the real look, but its code is throwaway: never build on top of it.

Slug: `app` for a new project, or the feature's slug (`pdf-export`). Never overwrite an approved mock.

## 1. Flow first, no colors yet

Write `.cstack/mock/<slug>-spec.md`, about 25 lines:

```markdown
# Mock spec: <slug>
Tasks: <each top task from intake: start → steps → what the user sees when it is done>
Screens: <name>: <purpose> (one line each)
Data: real content from intake; otherwise realistic samples in the requester's language and currency (₱ and local names for PH clients)
States: empty, loading and error for <main screen>
Recovery: <what is kept, and how to go on, after a mistake, a failed save or an interruption>
Must show: <each must-have from intake, mapped to a screen>
```

- Cut every step, field and choice the user can finish without. Mark the usual choice as the default.
- Easy to undo: do it at once and offer Undo. Hard to undo: say exactly what will happen, then ask.
- Words: a button says what it does ("Save sale", not "Submit") and keeps that name in the message that follows. An error says what went wrong and how to fix it. An empty screen says what to do first.
- Never invent customer counts, reviews, ratings or claims. Mark missing proof as `[needed from client]`.

## 2. Look and motion: `.cstack/design.md`

Use the `design.md` template in `../dale-mode/references/templates.md`, 40 lines at most. It wins over any other design skill or default.

- **`design.md` exists:** use it as is. Change it only when the approved design changes.
- **The product already has screens:** write down the look the code has now. Don't invent a new one.
- **Brand or Figma exists:** take colors, type and spacing from it.
- **Nothing exists:** write the direction from this product's users, place and content. If it would fit a different product, redo it.

Page purpose sets the volume:

| | *Operate* (POS, admin, booking desk) | *Persuade* (landing page, portfolio) |
|---|---|---|
| Look | calm, dense enough to scan, familiar controls | one bold idea, everything else quiet |
| First screen | the work itself, no slogan | what it is, for whom, one main action |
| Motion | 100-200ms, only feedback and orientation | one memorable moment, up to about 600ms |

Motion rules: every animation confirms an action, shows where something went or links two screens. Animate transform and opacity, not size. The user can always act before it ends. With "reduce motion" on, nothing moves. CSS and the browser's view transitions first; a motion library only if the plan names it.

**Two directions** only for a *Persuade* page or a client without a brand: Claude makes one and a fresh Gemini session makes the other, from the same spec, each one key screen plus its `design.md` draft. The requester picks one. If only one tool is available, make one direction.

## 3. Build the mock

- **Direct (1-3 screens):** the lead builds it.
- **Spec + builder (4+ screens):** write a `[gemini]` task (`plan` task template) to build it from the spec and `design.md` with the rules below, and hand it off. When it returns, look at the screenshots, not the HTML. Send it back once with exact fixes if needed.

Rules for both:

1. **One self-contained HTML file** at `.cstack/mock/<slug>.html`, with the `design.md` values as CSS variables. No build step, no external requests except one font or icon CDN.
2. Every top task can be clicked through to its end, with the real transitions. Forms show their filled state.
3. A small fixed note in a corner: "Mock — not the real app".
4. Run `node ../dale-mode/scripts/check-ui.mjs .cstack/mock/<slug>.html --name mock-<slug>` from the project root. Fix every FAIL.
5. Open both screenshots and look: does the eye land on the main action first? Is anything cramped, misaligned or cut off? Would this look fit any other product? Fix what you find, at most twice, then show it.

## Approval record (both modes)

Write `.cstack/mock/approval-<slug>.md`:

```markdown
status: pending
screens: <list>
approves: flow, look and motion (`.cstack/design.md`)
shown to: <requester>
date sent:
changes asked:
date approved:
```

In the Claude app, also publish the mock as a private artifact and put the link in the approval file.

## Done

`check-ui.mjs` reports no FAIL, every top task can be clicked to its end, `design.md` matches the mock, and `approval-<slug>.md` exists. The approval gate itself belongs to the playbook, not to this skill.
