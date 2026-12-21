# Ship

**Nothing ships without review, a security check, and proof.** Claude runs this playbook, in a fresh session.

1. **Scope.** Run `scripts/status.mjs`: every task must be `passed` and merged. Name what is shipping: the work branch and the branch it merges into. `git diff --stat <target>...<work branch>`.
2. **Checks.** Run the repo's own typecheck, lint, tests and build. Fix and rerun until green, or stop and report what fails.
3. **Review.** Run the **review** skill on the whole diff. Fix every blocking finding and recheck.
4. **Security check.** Run the **security-check** skill. Any `critical` or `high` finding blocks the release until fixed or until Carls accepts the risk in writing in `decisions.md`.
5. **Prove.** Run the main user flows on a local or staging build. Save evidence.
6. **Release notes.** Write a short changelog entry for the requester, in plain words.
7. **Gate.** Stop. Show Carls: checks, review result, security result, proof, release notes. Ask for a go before any push to a shared branch, merge or deploy.
8. After the go: push or open the PR per the repo's convention. For `work` profile servers, write the deploy request for the server provider instead of deploying.
9. Update STATE.md: phase `shipped`, version, date.

**Reply:** a ship report with one line per gate (pass / fail / accepted risk), then the go question.
