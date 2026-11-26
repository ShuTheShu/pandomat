# ADR-074: Content of the built-in learning path and the difficulty scale

**Status:** Accepted (2026-11-26; requirements of the project owner, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
M6.5 brief: about **25 levels or more**, including more levels from difficulty 3 but also easy ones; some levels with difficulty 0; children must manage the path alone, so more hints; one line of story per level.

## Decision
- **32 built-in levels in 7 chapters** (M6.5): 5 direct-control levels (difficulty 0), 27 program levels (difficulty 1 to 5), 5 of them bonus levels.
  - Chapters: „Den Panda kennenlernen“ (Meet the panda), „Erste Programme“ (First programs), „Blüten sammeln und pflanzen“ (Collect and plant blossoms), „Bonsai im Kübel“ (Bonsai in a pot), „Wege finden“ (Find paths), „Zählen und merken“ (Count and remember), „Labyrinthe“ (Mazes).
  - New techniques: action sequences, detours in one rule, blossom as a marker, counting and parity with states, right-hand rule, bed in serpentines.
  - Only v1 mechanics, no new objects or sensors.
- **Difficulty is a guideline, not computed:** 0 direct control · 1 one state, at most one sensor · 2 one state with several sensors or long action sequences · 3 two states · 4 three states, counting or wall following · 5 large combinations (mazes with dead ends, four states). Adjusted accordingly: L03 from 3 to 2 and L06 from 2 to 1 – metadata only, the revisions stay. The scale is applied to the reference solution with action sequences (ADR-091); guided levels („Anleitung“) count one level lower, because every click is shown.
- **Every built-in level** has one line from the panda (`metadata.story`, at most 300 characters, never a success rule) and at least two graded hints: a nudge, a concrete hint, almost the solution.
- Later content: acceptor chapters (ADR-083), guide levels L47–L49 (ADR-041), the one-action chapter L50–L53 (PD-032, ADR-091) and the first wave of further task types L54–L63 (PD-034); now 63 levels in 10 chapters (PD-008).

## Alternatives
No alternatives were recorded.

## Consequences
- Level editor: field „Satz des Pandas“ (Panda's sentence).
- Since ADR-091 the texts, hints and guides teach action sequences again. Re-rating on 2026-11-26 with the scale: L05 2 → 1, L16 1 → 2, L17 2 → 1, L24 3 → 4, L42 3 → 2; L50 3, L51 3, L52 4, L53 4 (chains count by their states).
- With the further task types (PD-034) the scale is applied to what the learner works on: predict levels rate the given program one lower (reading is easier than writing, at least 1); complete and continue levels rate the reference one lower (its structure is given); fix and distinguish levels rate the full program. Re-rating: L09 3 → 2 and L50 3 → 2 (both now continue levels, new revisions for other reasons, `src/content/README.md`).

## Evidence
- `tests/golden/reference-levels.test.ts`: all 32 references with the real engine.
- `tests/golden/learn-path.test.ts`: difficulty 0 only for direct-control levels, hints and panda sentence.
- `tests/golden/level-descriptions.test.ts`: location statements of all new levels against all test worlds.
- `src/core/level-commands.test.ts`: difficulty 0, panda sentence.

## History
- Split from ADR-035 on 2026-11-26.
- 2026-11-26: re-rated after ADR-091.
