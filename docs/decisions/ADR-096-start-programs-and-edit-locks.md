# ADR-096: Start programs and edit locks

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent). Amended by [ADR-146](ADR-146-jumps-as-an-edit-kind.md) (edit kind `jumps`).  
**Applies to:** Pandomat v1

## Context
„Finde den Fehler“ (find the bug), „Ergänze das Programm“ (complete the program) and „Baue weiter“ (build on it) give the learner a program to start from (PD-034). Some of them must keep parts of it unchanged: the locked first state of a completion task, or „only the Ja-Zustände may change“ in a complement task. Locks must hold in the editor and also for imported projects.

## Decision
- **Level fields** (optional, schema v1, ADR-100): `start: { purpose: 'fix' | 'complete' | 'continue', automaton, fromLevel? }` and `locks: { editable?, lockedStates?, lockedRules? }`. `editable` lists the kinds of change that are allowed (`addStates`, `removeStates`, `sensors`, `addRules`, `removeRules`, `conditions`, `actions`, `targets`, `accepting`); missing means all. Renaming states and moving nodes are always allowed. Locks need a start program; locks by id are checked against `start.automaton` (`LOCK_TARGET_MISSING`).
- **Ids are the anchor.** `programChanges(start, current)` in `src/core/locks.ts` compares by state and rule id; editor commands keep ids. A changed start state counts as `targets`; a rule that moved to another state counts only as `removeRules`. Conditions on a sensor that was added or removed count as the sensor change, because `setSelectedSensors` adds them as „egal“ (any).
- **One gate in the editor:** `ProgramEditorState.start` carries the start program and locks; the editor's single `edit` function refuses an edit that adds a violation (`newLockViolations`) with the rejection `LOCKED_PART_CHANGED`. Edits that keep existing violations stay possible, so an imported project with a broken lock can be repaired. The individual commands in `automaton-commands.ts` stay lock-free.
- **The checker checks again:** `levelRequirements(level, automaton, start)` reports `LOCKED_PART_CHANGED` (and `TOO_MANY_STATES`, ADR-101) as `openItems` of `checkLevel`; they block completion, not runs. The session's per-world completion uses the same function.
- **Start and reset:** a level session without a saved program starts with the start program; „Level neu beginnen“ (ADR-043) and „Nochmal allein versuchen“ (ADR-048) remove the project, so the start program comes back.
- **UI:** locked parts are text with a lock icon and „gesperrt“ (locked), not disabled controls; cells that differ from the start program get a „geändert“ (changed) badge, derived by `changedTargets` and never stored.

## Alternatives
- **Locks inside every editor command:** rejected; nine commands would need a lock context, and the result would be the same as one gate after the command.
- **Locks by position or name:** rejected; positions change with every insertion, names may be renamed.
- **Refuse every edit while a violation exists:** rejected; an imported project could then never be repaired.

## Consequences
- New diagnostics `LOCKED_PART_CHANGED`, `LOCK_TARGET_MISSING`, `START_KIND_MISMATCH`, `TASK_SPEC_MISMATCH`, `START_ALREADY_SOLVES` (catalog in `diagnostics-and-run-status.md`).
- Reference solutions of levels with locks must respect them (CI).

## Evidence
- `src/core/locks.test.ts` (one kind per editor command, locked states and rules, refusal only of new violations, badges).
- `src/state/task-types.test.ts` (refused edit, completion after repair, reset restores the start program).
- `tests/golden/reference-levels.test.ts` (references respect locks; start programs of fix and complete levels fail).

## History
- 2026-11-26: recorded with PD-034.
