# ADR-067: The service worker precaches the complete build; updates need one click

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-011 and ADR-026)  
**Applies to:** Pandomat v1 (web/PWA build)

## Context
ADR-026 fixes `vite-plugin-pwa` with `registerType: 'prompt'`. The cache scope, the update interaction and the icons were open.

## Decision
- **Service worker:** `generateSW` with a precache of all build files (JS, CSS, HTML, SVG, PNG, manifest), including the lazily loaded work areas, without the render lab. The first installation takes over the open page immediately (`clientsClaim`); later versions wait.
- **Update:** when a version is waiting, „Eine neue Version von Pandomat ist verfügbar … Neu laden“ (A new version of Pandomat is available … Reload) appears. „Neu laden“ first saves pending changes (ADR-062) and then activates the new version. There is never an automatic reload. The settings show whether the app works offline.
- **Android (M8):** with `VITE_TARGET=android` no service worker is built or registered.
- **Registration** via `virtual:pwa-register` in the module `app`; the architecture rule allows `app` this virtual build module. New runtime dependency `workbox-window` 7.4.1 (MIT, transitively `workbox-core`, `@types/trusted-types`), with notices.
- **Icons:** 192/512, "maskable" with safe margin, Apple touch icon and SVG favicon, rendered with `tools/render-icons.mjs` from the own panda sprite and listed in the asset manifest.

## Alternatives
- **`autoUpdate`:** interrupts editing (ADR-026).

## Consequences
Every build contains `sw.js` and `manifest.webmanifest`. An update needs one click by the user.

## Evidence
`e2e/pwa.spec.ts` in all six Playwright projects: after the first visit, reload, learn mode and graph work without network.

## History
- Split from ADR-033 on 2026-11-26.
- 2026-12-06: when the browser looks for a new version: also on coming back to the app and once an hour (ADR-137).
