# ADR-149: The success criterion „Kein Bambus auf Feld“ (`noBlossomAt`)

**Status:** Accepted (2026-12-09; coding agent, on the levels the project owner accepted in PD-102)  
**Applies to:** Pandomat v1

## Context
PD-102 brings levels whose result is an exact pattern of bamboo: a row moved on by one square, a row copied, or a number of bamboo planted without gaps („Doppelt so viele“, „Punkte auszahlen“). The criteria so far could ask for bamboo on a square (`blossomAt`) or for no bamboo anywhere (`noBlossomsRemaining`), but not for an empty square. A program that plants on every square of the row would then pass these levels.

## Decision
- **A sixth criterion.** `{ type: 'noBlossomAt', x, y }` holds when no blossom of any kind lies on the square. It has no `kind`: a square that should stay empty stays empty of gold as well.
- **Evaluation.** `evaluateCriterion` (`core/level.ts`) and the independent check in `tools/validate_bundle.py` both read the final world.
- **Validation.** `blossomAt` and `noBlossomAt` on the same square of one test world give the warning `CONFLICTING_CRITERIA` with `type: 'noBlossomAt'`, like two different `pandaAt`.
- **Texts.** As a goal: „Kein Bambus auf Feld (x | y)“; in the level editor: „Kein Bambus auf Feld“. Unmet, it is a position goal like the others (PD-055): „Auf Feld (3 | 2) soll kein Bambus wachsen.“ for a single one, else „Auf 2 Feldern wächst noch Bambus, der dort nicht hingehört: …“.
- **Format.** The criterion enters schema version 1 as an additive change (ADR-073).

## Alternatives
- **A criterion for the exact set of blossoms in the world:** one criterion per world, but it fixes squares the task does not care about (markers in „Genau in der Mitte“) and its unmet text could not name single squares.
- **A count criterion („genau n Bambusse in Reihe y“):** fits the arithmetic levels, but not „Alle eins weiter“, where the place of each gap matters, and it needs a new notion of rows.
- **Only the cell after the last bamboo, by putting a rock there:** changes the puzzles, because the panda could then plant until the rock.

## Consequences
- `core/types.ts`, `core/level.ts`, `ui/learn/criteria.ts`, `ui/create/CriteriaEditor.tsx`, `src/i18n/locales/de.json` and `en.json`, `fixtures/schemas/level-v1.schema.json` and `tools/validate_bundle.py` change.
- Files with the criterion are rejected by `1.0.0-rc.1` with `SCHEMA_VIOLATION` (ADR-073).

## Evidence
`src/core/level.test.ts` (evaluation and the conflict warning), `src/ui/learn/criteria.test.tsx` (texts), `src/ui/create/CriteriaEditor.test.tsx` (choosing the criterion), `python tools/validate_bundle.py` (seed levels checked independently).

## History
- Written on 2026-12-09 together with PD-102.
