# Ship

**Nothing ships without review, a security check, and proof.** The lead runs this playbook, in a fresh session.

1. **Scope.** Run `scripts/status.mjs`: every task must be `passed` and merged. Check whether any `full`-tier task is flagged `cross-family: no` (see `references/fallback-lead.md`). Name what is shipping: the work branch and the branch it merges into. `git diff --stat <target>...<work branch>`.
2. **Checks.** Run the repo's own typecheck, lint, tests and build. Fix and rerun until green, or stop and report what fails.
3. **Review.** Run the **review** skill on the whole diff. Fix every blocking finding and recheck.
4. **Security check.** Run the **security-check** skill. Any `critical` or `high` finding blocks the release until fixed or until Carls accepts the risk in writing in `decisions.md`. The same goes for anything the report lists as not scanned.
5. **Prove.** Run the main user flows on a local or staging build; for UI, walk each top task: `node <dale-mode folder>/scripts/check-ui.mjs <page url> --steps <steps file>`. Save evidence. For `work` and `client` UI, ask Carls to have one real user try the top tasks, and write down where they got stuck. If nobody can, say so at the gate.
6. **Release notes.** Write a short changelog entry for the requester, in plain words.
7. **Gate.** Stop. Show Carls: checks, review result, any `full`-tier tasks with `cross-family: no`, security result, proof, release notes. Ask for a go before any push to a shared branch, merge or deploy. If any `full`-tier task has `cross-family: no`, Carls's go must name those tasks and you must record the acceptance in `decisions.md` before shipping (for the `client` profile, recommend waiting for Tier 1/2 cross-family review on auth and payments).
8. After the go: push or open the PR per the repo's convention. For `work` profile servers, write the deploy request for the server provider instead of deploying.
9. Update STATE.md: phase `shipped`, version, date.

**Reply:** a ship report with one line per gate (pass / fail / accepted risk), then the go question.
