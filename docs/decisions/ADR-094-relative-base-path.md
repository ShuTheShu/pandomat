# ADR-094: Relative base path for the web build

**Status:** Accepted (2026-11-26; coding agent, after the repository review)  
**Applies to:** Panda Garden v1

## Context
`docs/development/deployment.md` promises that the static build runs under any path, for example `https://example.org/panda-garden/`. The build referenced `/assets/…`, `/icons/…` and `/sw.js` from the server root, so hosting under a sub-path gave a blank page.

## Decision
- `vite.config.ts` sets `base: './'`; `index.html` references its icons relatively. Assets, manifest and service worker resolve relative to the page; the service worker scope is the folder of the page.
- Routes stay in the URL hash (ADR-024), so the document URL never changes below the base path.

## Alternatives
- **A configurable absolute base per deployment:** rejected; it needs a build per host, and the hosting decision is still open (ADR-078).

## Consequences
No change for hosting at the root. The CSP (ADR-033) is unchanged.

## Evidence
Built `dist/` served under `/panda-garden/`: page, sprites and service worker (scope `…/panda-garden/`) load without 404 (manual check 2026-11-26); `e2e/pwa.spec.ts` offline test at the root.

## History
- 2026-11-26: recorded.
