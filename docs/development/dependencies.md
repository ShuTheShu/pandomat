# Dependencies – plan and installed state

**As of 2026-11-25 (M1):** the dependencies are installed with pnpm 12.23.0 and pinned in `package.json` (exact versions) and `pnpm-lock.yaml`. The **installed versions and verified licenses** are in [`../legal/third-party-licenses.md`](../legal/third-party-licenses.md) and, machine-readable, in `docs/legal/npm-license-report.json`; version decisions (among others TypeScript 6.0.3) are in [`environment.md`](environment.md). The tables below are the original plan with the reasoning for each package.
## Runtime / UI

| Package | Function | Preliminary license | Original source |
|---|---|---|---|
| `react`, `react-dom` | UI | MIT | https://github.com/facebook/react/blob/main/LICENSE |
| `pixi.js` | grid/sprite rendering | MIT | https://github.com/pixijs/pixijs/blob/dev/LICENSE |
| `@xyflow/react` | graphical automaton editor | MIT (library) | https://github.com/xyflow/xyflow/tree/main/packages/react |
| `zustand` | UI state management | MIT | https://github.com/pmndrs/zustand/blob/main/LICENSE |
| `@capacitor/core` | native bridge | MIT | https://github.com/ionic-team/capacitor/blob/main/core/LICENSE |
| `idb` | IndexedDB wrapper (ADR-011) | ISC (preliminary check, confirm before installation) | https://github.com/jakearchibald/idb |
| `ajv` | JSON schema validation, standalone code at build time (ADR-021) | MIT (preliminary check) | https://github.com/ajv-validator/ajv |
| `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share` | back button/lifecycle, export through the share menu (ADR-024, ADR-025) | MIT (preliminary check, confirm per package) | https://github.com/ionic-team/capacitor-plugins |

**Not used:** `zod` (ADR-021), i18n libraries (ADR-023), router libraries (ADR-024).

## Build / development / test

| Package / tool | Function | Preliminary license | Source |
|---|---|---|---|
| `vite`, `@vitejs/plugin-react` | web build | Vite: MIT; check the plugin separately | https://github.com/vitejs/vite/blob/main/LICENSE |
| `typescript` | language/compiler | check before installation | https://github.com/microsoft/TypeScript |
| `@capacitor/cli`, `@capacitor/android` | Android integration | Capacitor main project: MIT; check the concrete artifacts | https://github.com/ionic-team/capacitor/blob/main/LICENSE |
| `vitest`, `@vitest/coverage-v8` | unit tests/coverage | Vitest: MIT; check concretely | https://github.com/vitest-dev/vitest/blob/main/LICENSE |
| `@playwright/test` | browser E2E | Apache-2.0 | https://github.com/microsoft/playwright/blob/main/LICENSE |
| `eslint`, `typescript-eslint` | linting | ESLint: MIT; check plugins individually | https://github.com/eslint/eslint |
| `prettier` | formatting | MIT | https://github.com/prettier/prettier/blob/main/LICENSE |
| `@testing-library/react`, `@testing-library/jest-dom` | DOM tests | check concretely | https://github.com/testing-library |
| `@types/react`, `@types/react-dom`, `@types/node`, `jsdom` | types/DOM tests | check concretely | package metadata after installation |
| `vite-plugin-pwa` | service worker/manifest (ADR-026) | MIT (preliminary check) | https://github.com/vite-pwa/vite-plugin-pwa |
| `@eslint/js`, `globals` | ESLint base rules and globals | MIT (preliminary check) | https://github.com/eslint/eslint / https://github.com/sindresorhus/globals |
| `@testing-library/user-event` | user interaction in component tests | MIT (preliminary check) | https://github.com/testing-library/user-event |
| `@axe-core/playwright` | accessibility check in E2E (PD-010) | MPL-2.0 (preliminary check; development only, allowed per ADR-027) | https://github.com/dequelabs/axe-core-npm |
| Node.js, pnpm | toolchain | check the tools separately | https://nodejs.org/ / https://pnpm.io/ |

**Added after the plan** (also in `bootstrap/dependencies.json` since 2026-11-28; versions and verified licenses in [`third-party-licenses.md`](../legal/third-party-licenses.md)):

| Package | Function | License | Decision |
|---|---|---|---|
| `@fontsource-variable/fredoka` | display font, bundled offline | OFL-1.1 | ADR-111 |
| `workbox-window` | service worker registration, update notice | MIT | ADR-026, ADR-067 |
| `fake-indexeddb` | IndexedDB in Node for persistence tests (dev only) | Apache-2.0 | M6 |
| `eslint-plugin-react-hooks` | rules of hooks in lint (dev only) | MIT | M1 |
| `@testing-library/dom` | peer of `@testing-library/react` (dev only) | MIT | M1 |

**Important:** React Flow Pro examples/templates are under separate terms. Use only the MIT-licensed `@xyflow/react` library and self-developed widgets.

## Android and build toolchain

Verify the JDK, Android SDK/build tools, Gradle, Android Gradle Plugin, and their transitive Maven/Gradle dependencies at build time against the components actually used. Use a Gradle wrapper only after verifying its origin. A debug APK does not prove a successful emulator scenario; log both separately.

## Installation strategy

1. Determine compatible stable versions and Node/JDK/Android SDK requirements from official sources.
2. Initialize the project with `pnpm`; take the package list from `bootstrap/dependencies.json`.
3. **Version in Git** `pnpm-lock.yaml`, `package.json`, toolchain versions, and the Gradle files of the Android project.
4. Install `pnpm licenses list --json` (if available in the chosen pnpm) or a verified license checker tool; check transitive information.
5. Set up an automated unknown/restricted license policy according to ADR-027 (allowlist, `tools/check-licenses.mjs`, `docs/legal/license-exceptions.md`); keep version and SPDX up to date in `docs/legal/third-party-licenses.md`.
6. Include runtime/dev/Android license notices in `THIRD_PARTY_NOTICES.md` and the app distribution where required.

## Security audit

`pnpm audit` on 2026-11-28: no advisory in a shipped package. Two moderate advisories in build-time code only: `glob` 11.1.0 ([GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), AbortSignal handling) and `minimatch` 10.2.6 ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), slow brace patterns), both reached only through `vite-plugin-pwa > workbox-build` while the service worker is generated from our own fixed glob patterns. No untrusted input reaches them, so the risk is accepted; the fixed versions are new majors that `workbox-build` 7 does not accept, so no override was forced. Re-check with the next `vite-plugin-pwa` update. Do not run `pnpm audit --fix` unreviewed: it would add overrides across majors.

Web research as of today confirms, among others, MIT for React, PixiJS, React Flow, Zustand, Vite, Vitest, and Capacitor, and Apache-2.0 for Playwright. **It does not replace a version-exact audit**.
