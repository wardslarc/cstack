---
name: mock-first
description: Build a clickable single-file HTML mock of the screens in .cstack/intake.md (or the new screens for a feature) so the requester can approve the look and flow before any code. Use after intake, or when a feature adds UI.
---

# Mock first

A mock settles look and flow cheaply. It is throwaway: never build on top of it.

## Steps

1. List the screens and the main flow from the intake's must-haves. Keep v1 to the fewest screens that show every must-have.
2. Pick a slug: `app` for a new project, or the feature's slug (`pdf-export`). Never overwrite an approved mock. Build **one self-contained HTML file** at `.cstack/mock/<slug>.html`: plain HTML, CSS and a little JS for navigation between screens. No build step, no external requests except a font or icon CDN. Use realistic sample data in the requester's language and currency (for Philippine clients, ₱ and local names).
3. Make it clickable: buttons move between screens, forms show their filled state. Show empty, loading and error states for the main screen.
4. Add a small fixed note in a corner: "Mock — not the real app".
5. Open it in a browser at phone width (390px) and desktop width (1280px). Fix what breaks. Save both screenshots to `.cstack/proof/mock-<slug>-390.png` and `-1280.png`. If you have no browser tool, ask the builder in Antigravity to take them, or mark this step not verified.
6. Write `.cstack/mock/approval-<slug>.md`:

```markdown
status: pending
screens: <list>
shown to: <requester>
date sent:
changes asked:
date approved:
```

If you can publish a shareable preview (for example a Claude artifact or a Design canvas in the chat app), do that too, and put the link in the approval file.

## Done

The HTML opens, every listed screen is reachable by clicking, and `approval-<slug>.md` exists. The approval gate itself belongs to the playbook, not to this skill.
