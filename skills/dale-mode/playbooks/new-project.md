# New project

**The lead owns this from intake to an approved plan** (Claude by default; see `references/fallback-lead.md` if Antigravity leads). No build task starts before the mock is approved.

1. **Intake.** Run the **intake** skill. Output: `.cstack/intake.md` with `profile:` set. Missing answers that change scope get asked once, together. Everything else gets a stated assumption.
2. **Set up state.** Create `.cstack/` from `references/templates.md`. Set `profile:` and apply the profile's git rule from dale-mode (gitignore lines). Add this to the project's `AGENTS.md` and `CLAUDE.md` (create them if missing; for `client`, keep these lines out of git too):
   `This project uses cstack. Before changing anything, read .cstack/STATE.md and follow it.`
   Run `node <dale-mode folder>/scripts/doctor.mjs` once and tell Carls about anything missing.
3. **Design and mock** (skip steps 3 and 4 if nobody will see a screen). Run the **mock-first** skill: flow, then look and motion, then the mock. Output: `.cstack/mock/app-spec.md`, `.cstack/design.md` and `.cstack/mock/app.html`. For a personal or internal tool: no two directions, and `design.md` keeps one Direction line, the tokens and 2–3 rules.
4. **Approval gate.** Present the mock. One approval covers flow, look and motion. For `client` and `work`, Carls forwards it to the requester. Record the answer in `.cstack/mock/approval-app.md` (who, date, changes asked). Changes asked → back to step 3. Do not continue until the file says `approved`.
5. **Plan.** Run the **plan** skill. Output: architecture, `decisions.md`, `plan.md` and task files tagged `[claude]` or `[gemini]`.
6. **Plan check.** Show Carls the task list and the top three decisions. One round of changes, then lock it. STATE.md phase: `plan locked`.
7. **Session boundary.** End this session (see dale-mode). Building starts fresh with "dale-mode resume".
8. **Hand off** (in the new session). Run the **handoff** skill for the first wave of `[gemini]` tasks. Build the first `[claude]` (lead-tier) tasks yourself meanwhile, each on its own branch, and get them independently reviewed.

**Reply:** what the app is in one line, link or path to the mock, approval status, the task list with tags, the decisions Carls should know about, and the handoff command or paste line for the first wave.
