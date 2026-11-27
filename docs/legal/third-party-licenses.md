# Third-party licenses

**As of 2026-11-25, milestone M1 (toolchain).** The npm dependencies are installed and pinned in `pnpm-lock.yaml`. Authoritative and machine-checked is [`npm-license-report.json`](npm-license-report.json) (621 packages including transitive dependencies), generated with `pnpm licenses:update` and checked in CI and locally with `pnpm licenses:check` per ADR-027. The license texts of the shipped packages are in [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md).

License information comes from the package metadata (`pnpm licenses list`), not from an individual legal review. **Android/Gradle artifacts are not recorded yet**; the Android project is created in M7.

## Direct dependencies

### Shipped (web bundle or APK)

| Package | Version | License | Purpose |
|---|---|---|---|
| `@capacitor/android` | 8.6.2 | MIT | Android runtime (ADR-001) |
| `@fontsource-variable/fredoka` | 5.3.0 | OFL-1.1 | Display font „Fredoka“ for the name and a few headings (ADR-111, PD-044); only the Latin variable file is bundled, unmodified; copyright 2016 The Fredoka Project Authors; source npm/github.com/fontsource/font-files; the OFL text is in `THIRD_PARTY_NOTICES.md` |
| `@capacitor/app` | 8.1.2 | MIT | Back button/lifecycle (ADR-024) |
| `@capacitor/core` | 8.6.2 | MIT | Native bridge |
| `@capacitor/filesystem` | 8.1.5 | MIT | Export on Android (ADR-025) |
| `@capacitor/share` | 8.0.3 | MIT | Share menu (ADR-025) |
| `@xyflow/react` | 13.0.3 | MIT | Graph editor (ADR-009); no Pro templates |
| `ajv` | 8.20.0 | MIT | Schema validation (ADR-021) |
| `idb` | 8.0.4 | ISC | IndexedDB (ADR-011) |
| `pixi.js` | 8.23.0 | MIT | World renderer (ADR-008) |
| `react`, `react-dom` | 19.3.1 | MIT | UI |
| `workbox-window` (transitively `workbox-core` 7.4.1, `@types/trusted-types` 2.0.7) | 7.4.1 | MIT | Service worker registration and update notice of the PWA (ADR-026, M6); source npm/github.com/GoogleChrome/workbox; notice in `THIRD_PARTY_NOTICES.md` |
| `zustand` | 5.1.0 | MIT | Application state |

### Development, build and test only

| Package | Version | License |
|---|---|---|
| `@axe-core/playwright` (transitively `axe-core`) | 4.14.1 | MPL-2.0 – test only, used unmodified, allowed per ADR-027 |
| `@capacitor/cli` | 8.6.2 | MIT |
| `@eslint/js` | 10.0.1 | MIT |
| `@playwright/test` | 1.65.1 | Apache-2.0 |
| `@testing-library/dom` / `jest-dom` / `react` / `user-event` | 10.4.2 / 8.0.0 / 16.3.3 / 14.6.13 | MIT |
| `@types/node` / `@types/react` / `@types/react-dom` | 26.6.6 / 19.3.0 / 19.3.0 | MIT |
| `@vitejs/plugin-react` | 6.3.0 | MIT |
| `@vitest/coverage-v8`, `vitest` | 5.1.1 | MIT |
| `eslint` | 10.15.0 | MIT |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT |
| `fake-indexeddb` | 6.2.8 | Apache-2.0 – test only: IndexedDB for persistence unit tests in Node (M6) |
| `globals` | 17.14.0 | MIT |
| `jsdom` | 31.0.1 | MIT |
| `prettier` | 3.10.1 | MIT |
| `typescript` | 6.0.3 | Apache-2.0 |
| `typescript-eslint` | 8.74.0 | MIT |
| `vite` | 8.3.8 | MIT |
| `vite-plugin-pwa` | 2.0.0 | MIT (transitively Workbox, MIT) |

## Transitive license distribution (all 645 packages)

The count includes the platform binaries of rolldown, rollup and lightningcss for Windows, Linux and macOS (x64 and arm64): `pnpm-workspace.yaml` installs them everywhere, so the report is the same on every machine and in CI.

MIT 526, ISC 34, Apache-2.0 29, BlueOak-1.0.0 18, BSD-2-Clause 11, BSD-3-Clause 10, MPL-2.0 11, Unlicense 2, 0BSD 1, CC-BY-4.0 1, OFL-1.1 1, `(MIT OR CC0-1.0)` 1. All shipped packages (52) use only MIT, ISC, BSD-3-Clause, 0BSD or – for the font, ADR-111 – OFL-1.1. MPL-2.0, Unlicense, CC-BY-4.0 and BlueOak-1.0.0 occur only in development tools. Exceptions per ADR-027: none.

## Tools outside npm

Node.js 26.13.1 (MIT), pnpm 12.23.0 (MIT, installed globally via npm), Git, Python 3.9.7 (preflight), Playwright browsers (Chromium 1255, Firefox 1572, WebKit 2388; test only, not shipped).
