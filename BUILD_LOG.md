# RepoProof — Build Log

## 2026-11-26 — Initial build (Arbiter Hacks V1, General track)

Built RepoProof from scratch in `app/` (Vite + TypeScript + React, framework-free
core engine in `app/src/core/`), following execution-package concept A: the
VerifyGate verification-gate approach extracted into a standalone tool.

What was built:
- Input parsing for GitHub (`owner/repo`, github.com URLs) and npm (bare names,
  `@scope/name`, `npm:` prefix, npmjs.com URLs).
- Live client-side fetchers for the GitHub REST API (repo metadata, license,
  contributors count via Link header, releases count, latest commit) and the npm
  registry (metadata, maintainers, dist-tags/publish dates, repository link,
  weekly downloads). 404 / rate-limit / network failures are recorded in the
  report; affected checks degrade to UNAVAILABLE — nothing is invented.
- Checks engine: 8 GitHub checks and 5 npm checks, each emitting
  PASS / WARN / FAIL / UNAVAILABLE with a finding and field-level evidence
  (field path, exact value, source endpoint).
- Evidence chain: canonical serialization + pure-TS SHA-256 hash chain over the
  check results; report seal = final hash; verify action detects edited
  findings, edited evidence, forged seals, and dropped entries.
- Verdict derived by explicit worst-check-wins rules, always displayed with the
  raw pass/warn/fail/unavailable counts it came from.
- Workbench UI: input + detection readout, verdict banner, per-check cards with
  evidence tables, seal box with verify action, localStorage report history
  (last 10), and a clearly-labelled offline demo snapshot.
- Demo snapshot: REAL values recorded from the live GitHub API for react/react
  on 2026-11-26 (license MIT, 409 contributors, 137 releases, latest commit
  2026-11-25). Test fixtures in `app/test/fixtures/` are trimmed copies of the
  same real API responses.

Verification (exact commands, run in `app/`):
- `npm test` → **46 tests passed, 6 files, 0 failed**
  (sha256 vectors 4, parse 5, fetchers/fixtures 10, checks 14, chain 7, report 6).
- `npm run build` → **clean** (`tsc -b && vite build`, dist emitted).
- Live smoke (temporary test, run once and then removed so the shipped suite
  stays offline-deterministic): `fetchGithub('expressjs/express')` returned real
  data (334 contributors, 166 releases) and a Strong, seal-verifiable report;
  `fetchNpm('zod')` returned real data and a Mixed verdict (single-maintainer
  warning, which is factually correct for zod); a nonexistent repo produced the
  honest 404 → "Insufficient evidence" path.

Not done / not verified:
- No GitHub repo created, nothing pushed, no Devpost submission — publishing is
  the main agent's step.
- The UI was verified via type-check, production build, and engine tests; it was
  not visually inspected in a browser during this build round.
