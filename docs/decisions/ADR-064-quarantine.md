# ADR-064: Quarantine instead of deleting invalid records

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-008 and `security-and-recovery.md`)  
**Applies to:** Pandomat v1

## Context
Records can fail validation when loading (damaged data, older bugs, manual edits). Deleting them would be silent data loss; using them would be unsafe.

## Decision
- Records that fail validation when loading are moved to the store `quarantine`, not deleted.
- The app does not use custom levels that carry the ID of a built-in level (PD-008).
- The settings show the number of quarantined records, offer to save them as `quarantaene.json` and to delete them permanently after confirmation.

## Alternatives
- **Delete invalid records when loading:** silent data loss; the quarantine keeps them.

## Consequences
The rest of the data stays usable even if single records are damaged.

## Evidence
`src/persistence/database.test.ts` (quarantine; a failed quarantine write keeps the record).

## History
- Split from ADR-032 on 2026-11-26.
- 2026-11-28 (quality round): moving a record is now one transaction over its store and `quarantine`. Before, the record was deleted in one transaction and added to the quarantine in a second one, so a failed second write (e.g. `QuotaExceededError`) lost it, against this decision.
