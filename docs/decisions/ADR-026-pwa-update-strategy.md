# ADR-026: PWA, service worker and updates

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
ADR-011 requires a service worker update strategy and data migrations; an automatic reload during editing could interrupt work.

## Decision
- `vite-plugin-pwa` (Workbox) with `registerType: 'prompt'`: precache for the app shell, graphics and built-in levels; no external runtime resources (no CDN fonts).
- New versions are offered via the notice „Neue Version verfügbar – neu laden“ (New version available – reload); the reload happens only after autosave has finished, never automatically.
- The Capacitor build registers no service worker (assets are local; build variable `VITE_TARGET=android`).
- IndexedDB migrations run at startup before the work areas are rendered. If the database is newer than the app (downgrade), the app starts read-only with a notice and an export option.
- On the first save, `navigator.storage.persist()` is requested; the result appears in the settings together with the data backup notice.

## Alternatives
- `autoUpdate`: interrupts editing.
- No service worker: no offline operation in the browser.

## Consequences
`vite-plugin-pwa` becomes a required dependency (ADR-027). The offline E2E test must pass without network after the first load.

## Evidence
Playwright offline test, update prompt test with two builds, migration and downgrade test.

## History
- Translated to English on 2026-11-26.
- Saving no longer waits for `navigator.storage.persist()`: ADR-062; precaching and update prompt in detail: ADR-067.
