# ADR-036: CI workflow for the web version

**Status:** Accepted (2026-11-26; coding agent on behalf of the project owner, who released the execution of M7 without further questions: „triff sinnvolle Entscheidungen“ – make sensible decisions)  
**Applies to:** Panda Garden v1, web/PWA

## Context
M7 requires CI workflows, version-exact third-party licenses, documentation and a final report for the web/PWA version (`docs/development/roadmap.md`). The repository has no GitHub remote yet, Android is deferred to M8 (2026-11-25), and a manual screen-reader pass is not possible in this environment.

## Decision
- **`.github/workflows/web.yml` with three jobs:**
  - `check` (Ubuntu): specification check, type check, lint, format, all unit/golden tests including all reference levels, licenses, coverage gate, build.
  - `e2e` (Ubuntu): all Playwright projects without pixel comparisons.
  - `e2e-windows` (Windows): only the pixel comparisons (ADR-052).
- **Pinned versions:** Node 26.13.1 and pnpm 12.23.0, as in `docs/development/environment.md`; `pnpm install --frozen-lockfile`.
- **No success without a run:** the workflow has never run on GitHub. Until a remote exists, the locally executed individual commands (final report) document the state. Nothing is called "CI green".
- **End-to-end acceptance run:** the acceptance run from `docs/specification/acceptance-criteria.md` is automated as the E2E test `e2e/acceptance-run.spec.ts` and runs in all six browser and viewport projects.

## Alternatives
No alternatives were recorded for the job structure; the alternatives for pixel comparisons are in ADR-052.

## Consequences
- New files: `e2e/acceptance-run.spec.ts`, `docs/development/release-report-web.md`, `docs/user-guide.md`, `docs/release-notes.md`.
- The CI uses GitHub Actions (`actions/checkout`, `setup-node`, `setup-python`, `upload-artifact`). They run only in CI and are not shipped, so there is no notice obligation in the bundle.

## Evidence
- `e2e/acceptance-run.spec.ts` (all six projects).
- Final report `docs/development/release-report-web.md`: every command of the workflow executed locally, with its result.

## History
- Recorded 2026-11-26 as "Release QA of the web version: CI, hosting requirements and version number".
- Split on 2026-11-26: pixel baselines in CI → ADR-052; hosting requirements → ADR-078; version number → ADR-079.
