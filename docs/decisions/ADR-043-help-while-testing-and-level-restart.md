# ADR-043: „Level neu beginnen“ (Restart level) resets one level as if it had never been opened

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-024)  
**Applies to:** Panda Garden v1

## Context
Feedback of the project owner (2026-11-26): „Ich würde gerne das aktuelle Level und dessen Hilfen zurücksetzen können.“ (I would like to be able to reset the current level and its helps.) ADR-042/ADR-084 had postponed resetting single levels.

## Decision
- The button „Level neu beginnen“ (Restart level) sits in the header of every level and asks for confirmation first.
- `workspace.resetLevel(levelId)` resets the level as if it had never been opened:
  - removes the level project including its versions;
  - forgets the level's progress in all revisions (`progress.forget`, deleted in the database too);
  - discards the session: results, revealed hints, confirmed and opened help, debugger.
- Afterwards the app saves immediately (`storageController().flush()`), and the page rebuilds the level with the new session.
- Other levels, the first-run tour and all settings stay. Since ADR-046 the level's introduction page is shown first again.

## Alternatives
- **Keep the completion when restarting:** rejected. "Restart" should look like an unused level; the confirmation says so explicitly. Keeping the completion is what „Nochmal allein versuchen“ (Try again alone, ADR-087) does.

## Consequences
New: `ui/learn/LevelReset.tsx`, `progress.forget`, `workspace.resetLevel`, `resetLevel` in `state/hooks.ts`.

## Evidence
- `src/state/level-reset.test.ts`: program, progress, hints and help of one level are reset, another level stays unchanged.
- E2E `e2e/guides.spec.ts`: „Level neu beginnen“ including a reload.

## History
- Recorded 2026-11-26 as "Introduction via „Was muss ich jetzt tun?“ (What do I do now?), help while testing and restarting a level".
- Split on 2026-11-26: the help opening by itself as the introduction → ADR-059; help while testing and debugging (run hints) → ADR-041; a stale run shows „… testen“ (test …) again instead of „Fortsetzen“ (Resume) → `ui-and-interactions.md`.
