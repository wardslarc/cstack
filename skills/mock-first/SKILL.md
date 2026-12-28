---
name: mock-first
description: Get a clickable single-file HTML mock of the screens in .cstack/intake.md (or the new screens of a feature) approved before any code. Small mocks the lead builds directly; larger ones the lead specs and a fresh builder builds and screenshots. Use after intake, or when a feature adds UI.
---

# Mock first

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

A mock settles look and flow cheaply. It is throwaway: never build on top of it. Keep it lean: layout, flow, and empty/loading/error states. No decorative CSS; if the spec names a brand, use its colors and fonts.

## Pick the mode

- **Direct (1–3 screens):** The lead builds the HTML and checks it with `check-ui.mjs`. A handoff would cost more than it saves.
- **Spec + builder (4+ screens):** The lead writes the spec and steps files, a fresh Gemini session builds the HTML and checks it with `check-ui.mjs`, the lead looks at the screenshots. This keeps hundreds of lines of HTML out of the lead's context.

Slug: `app` for a new project, or the feature's slug (`pdf-export`). Never overwrite an approved mock.

## The spec (both modes start here)

Write it into `.cstack/mock/<slug>-spec.md`, about 20 lines:

```markdown
# Mock spec: <slug>
Screens: <name>: <purpose> (one line each)
Flow: <screen> → <action> → <screen> ...
Data: the real content from intake; for what is missing, realistic samples in the requester's language and currency (₱ and local names for PH clients)
States: empty, loading and error for <main screen>
Look: <brand, likes and dislikes from intake, one or two lines; or none>
Must show: <each must-have from intake, mapped to a screen>
Widths: 390px and 1280px
```

- Write each top task (from intake, or the feature request) as a steps file: `.cstack/mock/<slug>-steps-1.json` and so on (format: top of `check-ui.mjs`). The mock and the real app are both walked with it.
- Never invent customer counts, reviews, ratings or claims. Mark missing proof as `[needed from client]`.

## Direct mode

1. Build **one self-contained HTML file** at `.cstack/mock/<slug>.html`: plain HTML, minimal CSS, a little JS to move between screens. No build step, no external requests except one font or icon CDN.
2. Make it clickable: buttons move between screens, forms show their filled state, and every top task can be done to its end.
3. Add a small fixed note in a corner: "Mock — not the real app".
4. From the project root, run `node <dale-mode folder>/scripts/check-ui.mjs .cstack/mock/<slug>.html --name mock-<slug> --steps .cstack/mock/<slug>-steps-1.json`, once per steps file. Fix every FAIL (offline, a console error from that one CDN is the only one you may ignore). Then open the 390px and 1280px screenshots in `.cstack/proof/` and fix anything cramped or cut off. If it cannot run, say so and let Carls open the mock locally.

## Spec + builder mode

1. No task file, branch or worktree: the plan comes after the mock. Give Carls this line to paste into a fresh Antigravity session, with every path absolute and in the main checkout: `Read <this SKILL.md>, Direct mode, then <spec> and <steps files>. Follow Direct mode from <project>. Write only <mock html>, with screenshots in <project>/.cstack/proof. Don't commit.` The lead commits the result if the profile allows.
2. When it returns: look at the screenshots, not the HTML. Check every "Must show" line. Send it back once with exact fixes if needed.

## Approval record (both modes)

Write `.cstack/mock/approval-<slug>.md`:

```markdown
status: pending
screens: <list>
shown to: <requester>
date sent:
changes asked:
date approved:
```

In the Claude app, also publish the mock as a private artifact and put the link in the approval file.

## Done

The HTML opens, every listed screen is reachable and every top task can be done to its end by clicking, `check-ui.mjs` reports no FAIL, and `approval-<slug>.md` exists. The approval gate itself belongs to the playbook, not to this skill.
