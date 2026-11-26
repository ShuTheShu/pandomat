# ADR-093: Error boundary and start-up failure screen

**Status:** Accepted (2026-11-26; coding agent, after the repository review)  
**Applies to:** Panda Garden v1

## Context
The coding guidelines (§4) require that programming errors are caught at the app boundary, shown with a hint and never swallowed. The app had no React error boundary, and the start-up promise in `src/app/main.tsx` had no rejection handler: any exception while rendering or starting left a blank page. A level imported with the id `constructor` showed that one bad record could blank the learning path on every start.

## Decision
- `ErrorBoundary` (`src/ui/ErrorBoundary.tsx`) wraps every page inside the app shell, keyed by the route: header and navigation stay usable, and leaving the page clears the error. A second boundary wraps the whole app.
- The rescue screen says that saved work is not lost and offers „Zur Startseite“ (start page), „Seite neu laden“ (reload) and „Backup exportieren“ (export backup, shared helper `src/ui/backup-export.ts`). Technical details sit in a collapsed section. The error is logged with `console.error`.
- A failed start-up (`bootstrapAppState` rejects) renders the same screen without backup and start page, because the stores do not exist yet.

## Alternatives
- **Only fix the known causes:** rejected; a single unforeseen error would again blank the app with no way to save work.
- **Reload automatically:** rejected; an error that repeats on every render would loop.

## Consequences
Errors in event handlers and timers are not caught by React boundaries; they keep their own handling.

## Evidence
`src/ui/ErrorBoundary.test.tsx` (rescue screen, recovery on another route, start-up variant).

## History
- 2026-11-26: recorded.
