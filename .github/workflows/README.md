# CI workflows

**Status (M7, 2026-11-26):** `web.yml` is implemented. The repository has no GitHub remote yet, so the workflow has **never run on GitHub**. Each of its commands was run locally on Windows; the result is in the final report `docs/development/release-report-web.md`.

## `web.yml` – web/PWA (gates 1–4 and 7–9 from `docs/specification/acceptance-criteria.md`)

| Job | Runner | Steps |
|---|---|---|
| `check` | Ubuntu 24.04 | Python + `jsonschema`, Node 26.13.1, pnpm 12.23.0, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test:coverage`, `pnpm build`, `dist` as an artifact |
| `e2e` | Ubuntu 24.04 | Playwright browsers with system packages, all E2E tests without pixel comparisons (`--grep-invert "@pixels"`); report as an artifact on failure |
| `e2e-windows` | Windows 2025 | only the pixel comparisons (`@pixels`) in the Chromium projects with baselines |

`pnpm check` covers:

- the specification check (`tools/validate_bundle.py`)
- type check, lint, format check
- all unit, architecture and golden tests, including all 57 reference automata and the reference answer of the built-in levels with the real engine and the negative test (REF-01/02)
- the license check (ADR-027)

A missing or failing reference level turns CI red.

**Why a separate Windows job:** the pixel baselines were recorded on Windows (`*-win32.png`, ADR-052). On Linux, Playwright would need its own `*-linux.png`. If the rendering on the GitHub Windows runner still differs (fonts, GPU), the baselines are recorded there once more and reviewed; that is then a deliberate commit.

## `android.yml` – follows with M8

Planned: JDK and Android SDK in compatible versions, `pnpm install`, web build, `cap sync`, `gradlew assembleDebug`, APK as an artifact, emulator smoke test. Android has been postponed by the project owner (2026-11-25). Until then, Android is not claimed to be verified.

## Rules

- Changes to dependencies or assets invalidate the license inventory. `pnpm licenses:check` then fails until the report and notices are updated.
- The GitHub Actions used (`actions/checkout`, `actions/setup-node`, `actions/setup-python`, `actions/upload-artifact`) run only in CI and are not shipped.
