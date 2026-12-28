---
name: mock-first
description: Design the flow, look and motion of the screens in .cstack/intake.md (or the new screens of a feature), then get a clickable single-file HTML mock approved before any code. Small mocks the lead builds directly; larger ones the lead specs and a fresh builder builds. Use after intake, or when a feature adds UI.
---

# Mock first

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

A mock settles flow, look and motion cheaply. It shows the real look, but its code is throwaway: never build on top of it.

Slug: `app` for a new project, or the feature's slug (`pdf-export`). Never overwrite an approved mock.

## 1. Flow first, no colors yet

Write `.cstack/mock/<slug>-spec.md`, about 25 lines:

```markdown
# Mock spec: <slug>
Tasks: <each top task from intake or the feature request: start → steps → what the user sees when it is done>
Screens: <name>: <purpose> (one line each)
Data: real content from the requester; otherwise realistic samples in the requester's language and currency (₱ and local names for PH clients)
States: empty, loading and error for <main screen>
Recovery: <what is kept, and how to go on, after a mistake, a failed save or an interruption>
Must show: <each must-have, mapped to a screen>
```

- Cut every step, field and choice the user can finish without. Mark the usual choice as the default.
- Easy to undo: do it at once and offer Undo. Hard to undo: say exactly what will happen, then ask.
- Words: a button says what it does ("Save sale", not "Submit") and keeps that name in the message that follows. An error says what went wrong and how to fix it. An empty screen says what to do first.
- Write each top task as a steps file, `.cstack/mock/<slug>-steps-1.json` and so on (format: top of `check-ui.mjs`). The mock and the real app are both walked with it.
- Never invent customer counts, reviews, ratings or claims. Mark missing proof as `[needed from client]`.

## 2. Look and motion: `.cstack/design.md`

Use the `design.md` template in `../dale-mode/references/templates.md`, 40 lines at most. It wins over any other design skill or default.

- **`design.md` exists:** use it as is. Change it only when the approved design changes.
- **The product already has screens:** write down the look the code has now. Don't invent a new one.
- **Brand or Figma exists:** take colors, type and spacing from it.
- **Nothing exists:** write the direction from this product's users, place and content. If it would fit a different product, redo it.

Page purpose sets the volume:

- ***Operate*** (POS, admin, booking desk): calm, dense enough to scan, familiar controls. The work itself comes first, no slogan. Motion is feedback and orientation only, 100-200ms.
- ***Persuade*** (landing page, portfolio): distinctive to this brand and audience, with a clear path to the main action. Motion matches the brand's energy, in moments chosen on purpose, never the same fade on every section.
- ***Browse*** or ***read*** (shop, catalog, docs): the products or the text lead, and finding things comes first.

Motion rules: every animation confirms an action, shows where something went or links two screens. Animate transform and opacity, not size. The user can always act before it ends. With "reduce motion" on, nothing moves. CSS and the browser's view transitions first; a motion library only if the plan names it.

**Two directions** only for a *Persuade* page or a client without a brand. From the same spec, each makes one key screen and its design draft: the lead writes `.cstack/mock/<slug>-a.html` and `<slug>-a-design.md`; a fresh session of the other tool writes the `-b` pair (see Mock handoff) without seeing `-a`. The requester picks. Copy the winning draft to `.cstack/design.md`, note the pick in `decisions.md`, and delete both drafts. If only one tool is available, make one direction.

## 3. Build the mock

- **Direct (1-3 screens):** the lead builds it.
- **Spec + builder (4+ screens):** the lead hands it to a fresh Gemini session (see Mock handoff). When it returns, look at the screenshots, not the HTML. Send it back once with exact fixes if needed.
- **Mock handoff:** no task file, branch or worktree. Give Carls this line to paste, with every path absolute and in the main checkout: `Read <this SKILL.md>, sections 2 and 3, and <spec> (and <design.md>). Write only <output files>, with screenshots in <project>/.cstack/proof. Don't commit.` The lead commits the result if the profile allows.

Rules for both:

1. **One self-contained HTML file** at `.cstack/mock/<slug>.html`, with the `design.md` values as CSS variables. No build step, no external requests except one font or icon CDN, with a system fallback. When offline, that CDN's console error is the only FAIL you may ignore.
2. Every top task can be clicked through to its end, with the real transitions. Forms show their filled state.
3. A small fixed note in a corner: "Mock — not the real app".
4. From the project root, run `node <dale-mode folder>/scripts/check-ui.mjs .cstack/mock/<slug>.html --name mock-<slug> --steps .cstack/mock/<slug>-steps-1.json`, once per steps file. Fix every FAIL. Screenshots land in `.cstack/proof/`.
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
