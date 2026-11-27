# ADR-027: License allowlist and checking tools

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Pandomat v1

## Context
`license-policy.md` requires an automatic unknown/restricted check without defining the tool or the allowed licenses.

## Decision
- **Shipped dependencies** (contained in the web bundle or APK): allowed are `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `Apache-2.0`, `0BSD`, `Zlib`, `CC0-1.0`, and `OFL-1.1` for fonts (added by ADR-111).
- **Development/build/test only** (not shipped): additionally `BlueOak-1.0.0`, `CC-BY-4.0` (e.g. browser data), `Python-2.0`, `Unlicense`, and `MPL-2.0` when used unmodified (e.g. `axe-core` for accessibility tests).
- Everything else – in particular GPL/LGPL/AGPL, SSPL, NC clauses, proprietary, `UNLICENSED`, unknown – fails CI, unless there is a justified exception in `docs/legal/license-exceptions.md`.
- **npm:** `pnpm licenses list --json` (prod and all), evaluated by an own script `tools/check-licenses.mjs` without extra dependency. The machine-readable report `docs/legal/npm-license-report.json` is committed; CI regenerates it and fails on differences. This file is a deliberate exception to "do not commit generated artifacts", because `AGENTS.md` requires the license documentation in Git.
- **Android/Gradle:** license report via a Gradle license report plugin (candidate `com.github.jk1.dependency-license-report`; check version and license on installation), same allowlist.

## Alternatives
- license-checker or similar as an npm package: another dependency with its own maintenance.
- Manual checking: not reproducible.

## Consequences
Every new dependency adds to `third-party-licenses.md`; notices for shipped packages in `THIRD_PARTY_NOTICES.md` and in the app (settings → licenses).

## Evidence
CI license check step for npm and Gradle; negative test with a simulated forbidden license in the script test.

## History
- Translated to English on 2026-11-26.
- 2026-11-27: the first CI run on Linux found the report outdated, because `pnpm licenses list` sees only the installed platform binaries. `pnpm-workspace.yaml` now installs them for Windows, Linux (glibc and musl) and macOS (`supportedArchitectures`); on a mismatch the check names the differing packages, so the report is the same everywhere (644 packages).
- 2026-11-27: `OFL-1.1` added to the shipped allowlist for the display font „Fredoka“ (ADR-111).
