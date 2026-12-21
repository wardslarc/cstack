# Fallback lead (Antigravity / Gemini)

Use this when Claude Code is unavailable (quota, outage, or Carls chooses Antigravity as lead). Work never waits on a tool, and the bar does not drop.

## 1. One lead at a time (switchover)

- Before taking the lead, run `scripts/status.mjs`. Confirm no Claude session or active wave is still editing the repo.
- Set `lead: gemini` in `.cstack/STATE.md` and append a dated log line:
  `- YYYY-MM-DD lead → gemini: <reason>`
- **STATE.md invariant still holds:** never edit `.cstack/STATE.md` on a task branch, even when the Gemini lead builds a `[claude]` task itself. Commit code and report on `task/NNN-slug`, review, merge to the work branch, then update `STATE.md`.

## 2. Task tags and model roles

Tags stay `[claude]` and `[gemini]` and are defined by **risk**, not vendor:
- `[claude]` = lead-tier (auth, ownership, payments, personal data, migrations, fuzzy specs, cross-module integration). Whoever holds the lead builds these.
- `[gemini]` = builder-tier (well-specified implementation, UI from mock, tests, wiring).

When Gemini leads (roles only; check `agy models` for what your plan exposes):

| Role | Antigravity choice |
|---|---|
| Explorer (read-only: tracing, search, bulk reads, log triage) | `flash` subagent alias |
| Lead session (`intake`, `mock`, `plan`, `handoff`, `resume`, `quick`) & routine `[gemini]` builders | Orchestrator (planner + fast executor) or default builder model — fresh session per builder task |
| High-risk `[claude]` builds, `full` reviews & `security-check` | Pure flagship reasoning model (no fast-executor handoff) |
| Tier-2 cross-family reviewer (optional, if third-party Claude is enabled in `agy models`) | Third-party Claude **only** for reviewing `full`-tier filtered diffs (`.cstack/proof/NNN-diff.patch`). Do not use as lead or builder unless Carls opts in (protects PAYG credits). |

Apply the same lead session boundaries: start a fresh Antigravity conversation after the plan is locked, after each review wave, and before `ship`, then continue with `dale-mode resume`.

## 3. Dispatching builders

`invoke_subagent` has no working-directory override for a pre-created git worktree, so do **not** use `Workspace: "branch"` for build tasks.

- Create the worktree: `git worktree add ../<repo>-NNN -b task/NNN-slug <work branch>`.
- **Automated dispatch** (with Carls's permission): run `agy -p --mode auto "Use the build-task skill on <task path>"` with its working directory set to the worktree (`cd ../<repo>-NNN && agy -p ...`).
- **Manual dispatch:** give Carls the worktree path and paste line so he opens a fresh Antigravity session in that worktree.
- Use `invoke_subagent` only for read-only work (`Model: "flash"` for exploration; `Model: "pro"` for fresh-context diff review of `.cstack/proof/NNN-diff.patch`).

## 4. Independent review ladder (`full` tier)

Never review your own work. Every `full`-tier review runs in a fresh context reading only `.cstack/proof/NNN-diff.patch` (no builder reasoning):

1. **Tier 1 — Cross-tool (default):** Claude Code ↔ Antigravity → `cross-family: yes`.
2. **Tier 2 — Cross-family inside Antigravity:** Claude Code unavailable, third-party Claude available in `agy models`. Run a fresh `agy -p --model <claude-model>` review on `.cstack/proof/NNN-diff.patch` → `reviewer: gemini + claude (agy)`, `cross-family: yes`. Never assume it is available; Tier 3 must always work.
3. **Tier 3 — Same-family independent (no Claude available):** Fresh `pro` subagent or fresh `agy -p` on a pure flagship reasoning model (prefer a different flagship model than the builder) reading only `.cstack/proof/NNN-diff.patch` → `reviewer: gemini`, `cross-family: no`.

## 5. Shipping with `cross-family: no`

`scripts/status.mjs` flags every passed `full`-tier task whose latest review does not say `cross-family: yes` (including a missing field).

- `ship` may proceed **only** if Carls gives an explicit go naming those tasks.
- After that go, the lead **must** record the acceptance in `.cstack/decisions.md` (for example: `D-0NN: shipped 004, 007 with same-family review; Claude unavailable`). A chat "yes" alone is not enough.
- For the `client` profile, recommend waiting for Tier 1 or Tier 2 cross-family review on auth and payments before shipping.

## 6. Handing the lead back to Claude

- When Claude resumes a repo where `STATE.md` says `lead: gemini`, Claude must **not** silently take over.
- Run `scripts/status.mjs`. If a wave or task is still in progress, finish or stop it first.
- Confirm the switchback with Carls, set `lead: claude` in `STATE.md`, and append `- YYYY-MM-DD lead → claude: <reason>`.
- **First job after handback:** run a cross-family review of every unshipped `full`-tier task that `status.mjs` flags (the filtered diffs in `.cstack/proof/NNN-diff.patch` already exist) and append a new review round with `cross-family: yes`. If that review finds blocking issues, record `result: fail` and send the task back as usual.
