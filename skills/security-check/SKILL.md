---
name: security-check
description: Pre-ship security check. Runs whatever scanners are installed (secrets, dependencies, static analysis), then a manual checklist for web apps, and writes .cstack/security-report.md with findings by severity. Use in the ship playbook or when asked for a security check before release.
---

# Security check

`<dale-mode folder>` is the absolute path of the `dale-mode` folder next to this skill's folder.

Scanners catch the known. The checklist catches the obvious that scanners miss. Do both.

## 1. Scanners

Run `node <dale-mode folder>/scripts/doctor.mjs` to see which scanners exist, then run each one available. Never install a scanner without asking Carls first. Note any that are missing in the report, with its install command.

Secrets, dependencies and static analysis must each be covered by at least one scanner that ran to the end on this commit. A scanner that is missing or crashed means **not scanned**, never "no findings". Dependencies are n/a only if the project has none.

| What | Tool | Command |
|---|---|---|
| Secrets in code and git history | gitleaks | `gitleaks detect --source . --redact` |
| Vulnerable dependencies (Node) | npm / pnpm | `npm audit --omit=dev` or `pnpm audit --prod` |
| Vulnerable dependencies (any) | osv-scanner | `osv-scanner scan source -r .` |
| Static analysis | semgrep | `semgrep scan --config p/default --metrics=off --error` |

If Carls has set up another scanner for the project (named in `.cstack/plan.md` or `decisions.md`), run that too.

## 2. Manual checklist

Go through each line against the code. Mark pass, fail or n/a.

- **Secrets:** none in the repo; `.env*` is gitignored; an `.env.example` exists without real values.
- **Auth:** every non-public route and server action checks the session on the server. Ownership is checked: user A cannot read or change user B's record by changing an ID.
- **Input:** all request bodies, params and form data are validated at the boundary (for example with a schema library).
- **Injection:** database queries are parameterized or use the ORM; no `dangerouslySetInnerHTML` or `eval` with user data; no shell commands built from input.
- **Passwords and sessions:** passwords hashed with bcrypt or argon2; cookies `HttpOnly`, `Secure`, `SameSite`; sessions expire.
- **Uploads:** file type and size limited; files not served from a path that can run code.
- **Errors and logs:** no stack traces to users; no passwords, tokens or personal data in logs.
- **Rate limiting:** on login, signup, password reset and any endpoint that costs money or sends messages.
- **Headers and CORS:** CORS limited to known origins; basic security headers set.
- **Personal data:** only what the intake says is needed is collected. For Philippine users, collecting personal data brings Data Privacy Act duties; flag it for Carls if the app stores personal data.

## 3. Report

Write `.cstack/security-report.md`:

```markdown
# Security check — <date> — <commit sha>

scanners run: <list>   not scanned: <none, or secrets / dependencies / static analysis, and why>

| Severity | Finding | Where | Fix |
|---|---|---|---|
| critical / high / medium / low | ... | file:line | ... |

checklist: <n pass> / <n fail> / <n n/a>
<failed lines with detail>

verdict: clear | blocked | accepted risk (D-0NN)
```

`.cstack/security-report.md` is always gitignored: it can list unfixed holes. `critical` and `high` block the release. Report the verdict honestly: a clean scan with a skipped checklist is not "clear", and neither is a clean checklist with anything not scanned. Not scanned means `blocked`, unless Carls accepts that risk in writing in `decisions.md`: then the verdict is `accepted risk` with that entry's number.
