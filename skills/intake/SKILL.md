---
name: intake
description: Turn a project request into a filled intake form at .cstack/intake.md, with profile (client, work or personal), goal, users, must-haves, constraints and open questions. Use at the start of a new project or when a requester sends an idea.
---

# Intake

Goal: one page that says what to build, for whom, and what "done" means, before any mock or code.

## Steps

1. Collect what exists: the requester's message, any form they filled, screenshots, links, an existing repo.
2. Fill the template below. Write only what the sources say or what Carls tells you. Mark everything else `assumed:` with your best guess.
3. Find the gaps that would change scope, cost or the stack (for example: login needed? payments? how many users? offline? which devices? existing brand?). Ask them all in one message, as multiple choice where you can. Do not ask about things you can decide and change later.
4. Save to `.cstack/intake.md`.

## Template

```markdown
---
profile: client | work | personal
requester: <name, role>
date: <YYYY-MM-DD>
---

# <Project name>

## Goal
<One sentence: who gets what outcome.>

## Users
<Who uses it and what they do most.>

## Top 3 tasks
1. <Who> <does what>, on <device, place>, <how often>. Done when <what they see>.

## Must have (v1)
- ...

## Not in v1
- ...

## Constraints
- Stack / hosting: <what's required or already in place>
- Budget / deadline: ...
- Data & privacy: <personal data? who can see what?>
- Integrations: ...

## Look and content
- Brand: <logo, colors, fonts, Figma or existing site, with paths or links; or "none">
- Real content: <actual names, prices, photos and text to use; list what is still missing>
- Likes / dislikes: <2-3 products the users already like and one they don't, and why>

## Success check
<How the requester will judge it works. Concrete: "a cashier can record a sale in under 10 seconds".>

## Open questions
- ...

## Assumptions
- assumed: ...
```
