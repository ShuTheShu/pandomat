# ADR-065: Three storage modes – writable, read-only, unavailable

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-011 and ADR-026)  
**Applies to:** Panda Garden v1

## Context
ADR-026 requires a read-only start when the database is newer than the app. Browsers can also deny IndexedDB entirely (private windows, blocked site data).

## Decision
- *writable*: normal operation.
- *read-only*: the database comes from a newer app version. The data are shown and can be exported as a backup; changes are not saved, and a banner says so.
- *unavailable*: no IndexedDB; work happens only in memory, with a banner.

## Alternatives
No alternatives were recorded.

## Consequences
The app never pretends durability it does not have.

## Evidence
`src/persistence/database.test.ts` (read-only, unavailable).

## History
- Split from ADR-032 on 2026-11-26.
