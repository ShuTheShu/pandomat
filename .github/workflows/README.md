# CI workflows

**Status (2026-11-28):** `web.yml` runs on GitHub for every pull request and every push to `main` (first green run on 2026-11-27, progress log "On GitHub; closed test on Cloudflare Pages"). The release report of 2026-11-26 (`docs/development/release-report-web.md`) predates the remote and describes the local runs.

## `web.yml` – web/PWA (gates 1–4 and 7–9 from `docs/specification/acceptance-criteria.md`)

| Job | Runner | Steps |
|---|---|---|
| `check` | Ubuntu 24.04 | Python + `jsonschema`, Node 26.13.1, pnpm 12.23.0, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test:coverage` (coverage gates in `vitest.config.ts`, [`docs/testing.md`](../../docs/testing.md#coverage-gates)), `pnpm build`, `dist` as an artifact |
| `e2e` | Ubuntu 24.04, 4 shards | Playwright browsers with system packages, all E2E tests without pixel comparisons (`--grep-invert "@pixels"`, `--shard=n/4`); report as an artifact on failure |
| `e2e-windows` | Windows 2025 | only the pixel comparisons (`@pixels`) in the Chromium projects with baselines |
| `deploy` | Ubuntu 24.04 | only on a push to `main` after all gates, and only while the repository variable `DEPLOY_CLOUDFLARE` is `true`: uploads exactly the tested `dist` to Cloudflare Pages behind Cloudflare Access ([ADR-110](../../docs/decisions/ADR-110-closed-test-on-cloudflare-pages.md)) |

## `release.yml` – download package (ADR-127)

Runs on a pushed tag `v*`. Job `gates` calls `web.yml` as a reusable workflow (`workflow_call`), so a release passes exactly the checks of a pull request; the `deploy` job stays off because the ref is a tag. Job `release` (the only job with `contents: write`) checks that the tag equals `v` + the version in `package.json`, downloads the tested `dist` artifact, stages it with `node tools/package-web.mjs`, zips `release/pandomat/` as `pandomat-web.zip` and runs `gh release create … --latest --generate-notes`. How to cut a release: [`docs/development/deployment.md`](../../docs/development/deployment.md#download-package).

## `cloudflare-pages-setup.yml` – one-off, started by hand

Creates the empty Cloudflare Pages project „pandomat“ so that Cloudflare Access can protect its hostnames before the first upload (ADR-110). It deploys nothing.

`pnpm check` covers:

- the specification check (`tools/validate_bundle.py`)
- type check, lint, format check
- all unit, architecture and golden tests, including all 57 reference automata and the reference answer of the built-in levels with the real engine and the negative test (REF-01/02)
- the license check (ADR-027)

A missing or failing reference level turns CI red.

**Why a separate Windows job:** the pixel baselines were recorded on Windows (`*-win32.png`, ADR-052). On Linux, Playwright would need its own `*-linux.png`. If the rendering on the GitHub Windows runner still differs (fonts, GPU), the baselines are recorded there once more and reviewed; that is then a deliberate commit.

## `android.yml` – follows with M8

Planned: JDK and Android SDK in compatible versions, `pnpm install`, web build, `cap sync`, `gradlew assembleDebug`, APK as an artifact, emulator smoke test. Android has been postponed by the project owner (2026-11-25). Until then, Android is not claimed to be verified.

## Repository settings that depend on these workflows

The ruleset „Protect main“ (set 2026-12-02 when the repository went public) forbids force-pushes and deleting `main` and requires a pull request whose checks pass: `Spec, typecheck, lint, unit, coverage, licenses`, the four `Browser E2E incl. axe and offline (shard n/4)` and `Visual regression (Windows baselines)`. It matches these **job names**, so renaming a job means updating the ruleset in the same change, or pull requests wait for a check that never comes. Repository admins may bypass it. Workflow runs from first-time and outside contributors wait for approval (`all_external_contributors`), because a pull request's workflow code runs on our runners.

## Rules

- Changes to dependencies or assets invalidate the license inventory. `pnpm licenses:check` then fails until the report and notices are updated.
- The GitHub Actions used (`actions/checkout` v7, `actions/setup-node` v7, `actions/setup-python` v7, `actions/upload-artifact` v7, `actions/download-artifact` v8, `cloudflare/wrangler-action` v4, all on Node 24) run only in CI and are not shipped. `setup-node` runs with `package-manager-cache: false` because pnpm is installed in the step after it.
