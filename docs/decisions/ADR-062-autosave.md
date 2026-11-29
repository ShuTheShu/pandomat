# ADR-062: Autosave per document with a short debounce

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-011, ADR-024 and ADR-026)  
**Applies to:** Pandomat v1

## Context
ADR-011 requires autosave to avoid data loss; ADR-024 relies on autosave ("there are no unsaved changes"). When and how often to write was open.

## Decision
- Changes are queued per document; a later change to the same document replaces the earlier one.
- Writing happens 1 s after the last change and immediately on `visibilitychange`/`pagehide`, before export and before the update reload.
- Failed writes stay in the queue and are retried.
- `navigator.storage.persist()` is requested once after the first successful save and is **not awaited**. Firefox asks the user, and an unanswered request otherwise blocked every further save and the export (found by an E2E test).
- The header shows the save status in one line of fixed height (see `ui-and-interactions.md`).

## Alternatives
- **Save on every change without debounce:** creates many transactions while dragging in the world editor.
- **Manual saving only:** risk of data loss (ADR-011).

## Consequences
- Two tabs write independently; per document the last save wins (ADR-032).
- Switching profiles (ADR-042) and restarting a level (ADR-043) call `storageController().flush()` first.

## Evidence
`src/state/persistence.test.ts` (autosave, restart, projects); `e2e/persistence.spec.ts`.

## History
- Split from ADR-032 on 2026-11-26. Changes ADR-026's "request `persist()` on first save" so that saving never waits for the answer.
- 2026-11-28 (quality round): `flush()` resolves `false` while a write failed, and an explicit flush also writes changes made while it runs. The profile switch and the update reload no longer reload after a failed flush, which lost the queued changes; failed writes log their cause to the console.
- 2026-11-28 (PD-059): the save status in the header is a cloud icon with the text as tooltip and for screen readers; only problems stay visible as words. Still one line of fixed height.
