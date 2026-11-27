# ADR-033: Content Security Policy without `unsafe-eval`

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-021, ADR-026, ADR-027 and `security-and-recovery.md`, not proof of implementation; amended by PD-040 on 2026-11-27)  
**Applies to:** Panda Garden v1 (web/PWA build)

## Context
`security-and-recovery.md` names a target CSP without `unsafe-eval`. ADR-021 already generates validators as standalone code for this reason. The practical consequences for the rest of the build were open.

## Decision
- **CSP** via `<meta>` in the web build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`.
- `frame-ancestors` works only as an HTTP header and belongs to the hosting configuration (M7, ADR-078).
- *Amended by PD-040:* no `frame-ancestors` is set at all; other pages may embed the app.
- Not in the development server, because Vite injects inline scripts there.
- **Consequences in the build:**
  - PixiJS runs via `pixi.js/unsafe-eval` (polyfills instead of `new Function`).
  - Ajv validators are standalone code (ADR-021, ADR-060).
  - Assets are no longer embedded as `data:` URLs (`assetsInlineLimit: 0`), because PixiJS loads sprites via `fetch` and `connect-src` would otherwise need `data:`.

## Alternatives
- **CSP with `connect-src data:`:** would hide the cause; separate files are cleaner and are also cached offline.
- **No CSP:** would contradict `security-and-recovery.md`.

## Consequences
Libraries that need `eval` in the future fail visibly; the E2E test reports every CSP violation.

## Evidence
`e2e/pwa.spec.ts` in all six Playwright projects: CSP set and without violations (WebGL world, graph, learn mode, settings). `tests/spec/deployment.test.ts` keeps the documented header and the build CSP equal (ADR-078).

## History
- Recorded 2026-11-25 as "PWA, offline operation and CSP".
- Split on 2026-11-26: service worker, update prompt, registration and icons → ADR-067.
- 2026-11-27: amended by PD-040 (embedding allowed, no `frame-ancestors`).
