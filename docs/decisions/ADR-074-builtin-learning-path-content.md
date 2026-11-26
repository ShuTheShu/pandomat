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
- **Difficulty is a guideline, not computed:** 0 direct control · 1 one state, at most one sensor · 2 one state with several sensors or long action sequences · 3 two states · 4 three states, counting or wall following · 5 large combinations (mazes with dead ends, four states). Adjusted accordingly: L03 from 3 to 2 and L06 from 2 to 1 – metadata only, the revisions stay.
- **Every built-in level** has one line from the panda (`metadata.story`, at most 300 characters, never a success rule) and at least two graded hints: a nudge, a concrete hint, almost the solution.
- Later content: acceptor chapters 8 and 9 (ADR-083) and guide levels L47–L49 (ADR-041); since then 49 levels in 9 chapters (PD-008).

## Alternatives
No alternatives were recorded.

## Consequences
- Level editor: field „Satz des Pandas“ (Panda's sentence).
- Since ADR-037 the texts and hints of L15, L16, L17, L20, L21, L22, L07, L23, L24, L27, L29 and L31, the glossary (action sequence, rule) and the introduction of chapter 7 were rewritten for one action per rule.

## Evidence
- `tests/golden/reference-levels.test.ts`: all 32 references with the real engine.
- `tests/golden/learn-path.test.ts`: difficulty 0 only for direct-control levels, hints and panda sentence.
- `tests/golden/level-descriptions.test.ts`: location statements of all new levels against all test worlds.
- `src/core/level-commands.test.ts`: difficulty 0, panda sentence.

## History
- Split from ADR-035 on 2026-11-26.
