---
name: mock-first
description: Get a clickable single-file HTML mock of the screens in .cstack/intake.md (or the new screens of a feature) approved before any code. Small mocks Claude builds directly; larger ones Claude specs and Gemini builds and screenshots. Use after intake, or when a feature adds UI.
---

# Mock first

A mock settles look and flow cheaply. It is throwaway: never build on top of it. Keep it lean: layout, flow, and empty/loading/error states. No decorative CSS.

## Pick the mode

- **Direct (1–3 screens):** Claude builds the HTML. A handoff would cost more than it saves.
- **Spec + Gemini (4+ screens, or when real screenshots are wanted and the Playwright MCP is enabled):** Claude writes the spec, Gemini builds the HTML and screenshots it, Claude checks the screenshots. This moves hundreds of lines of output to Gemini.

Slug: `app` for a new project, or the feature's slug (`pdf-export`). Never overwrite an approved mock.

## The spec (both modes start here)

Write it into `.cstack/mock/<slug>-spec.md`, about 20 lines:

```markdown
# Mock spec: <slug>
Screens: <name>: <purpose> (one line each)
Flow: <screen> → <action> → <screen> ...
Data: realistic samples in the requester's language and currency (₱ and local names for PH clients)
States: empty, loading and error for <main screen>
Must show: <each must-have from intake, mapped to a screen>
Widths: 390px and 1280px
```

## Direct mode

1. Build **one self-contained HTML file** at `.cstack/mock/<slug>.html`: plain HTML, minimal CSS, a little JS to move between screens. No build step, no external requests except one font or icon CDN.
2. Make it clickable: buttons move between screens; forms show their filled state.
3. Add a small fixed note in a corner: "Mock — not the real app".
4. Check it at 390px and 1280px. If you can take screenshots, save them to `.cstack/proof/mock-<slug>-390.png` and `-1280.png`; otherwise Carls opens it locally.

## Spec + Gemini mode

1. Write a `[gemini]` task (`plan` task template) whose Do is "build `.cstack/mock/<slug>.html` from `.cstack/mock/<slug>-spec.md` with the rules in mock-first Direct mode", and whose success check is "every screen is reachable by clicking; screenshots at 390 and 1280px saved to `.cstack/proof/`". Hand it off.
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

The HTML opens, every listed screen is reachable by clicking, and `approval-<slug>.md` exists. The approval gate itself belongs to the playbook, not to this skill.
