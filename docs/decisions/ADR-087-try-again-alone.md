# ADR-087: Encourage trying a level again alone after much help

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-029; amended by ADR-102 on 2026-11-26)  
**Applies to:** Panda Garden v1

## Context
Wish of the project owner after ADR-047: whoever needs a lot of help should be encouraged to try again alone – especially after the demo, „Schritt für Schritt mit Anleitung“ (Step by step with a guide) or „Ich komme gar nicht weiter“ (I'm completely stuck) more than once.

## Decision
- **What counts:** the session of a level counts strong help (`strongHelp`): every start of the demo (`watchDemo`) and every new „Ich komme gar nicht weiter“, also via „Schritt für Schritt mit Anleitung“. Several clicks on the same answer count once.
- **Not counted** is the help the app opens by itself on the first visit of L04 (first-run tour, ADR-059).
- **Threshold:** much help means `neededMuchHelp`: strong help at least twice; all hints of the level count as one more.
- **What appears then:** if a level is solved with much help, the dialog „Super, geschafft!“ (ADR-085) and the summary encourage trying it again alone. *Amended by ADR-102:* marked „Freiwillig“ (Optional), with a quiet button, below the way to the next level.
- **„Nochmal allein versuchen“** (Try again alone, `retryLevel`) empties the program including versions and the session. The level stays solved.

## Alternatives
- **Encourage already during the level:** rejected. Before solving, help should be reachable without a bad conscience (PD-021). The encouragement comes only once the level is solved.
- **„Nochmal allein versuchen“ via „Level neu beginnen“ (Restart level):** rejected. Progress should not be lost.

## Consequences
New: `ui/learn/TryAlone.tsx`, `neededMuchHelp`, `workspace.retryLevel`, `retryLevelAlone`, `watchDemo`, texts `learn.tryAlone.*`.

## Evidence
- `src/core/help.test.ts`: `neededMuchHelp`.
- `src/state/level-help.test.ts`: counting strong help, not the help opened by the app; `retryLevel` empties the program and keeps the completion.
- E2E `e2e/lessons.spec.ts`: „Nochmal allein versuchen“.

## History
- Split from ADR-048 on 2026-11-26.
- **2026-11-26 (ADR-102):** the offer is labeled optional and placed below the way on (tester feedback #15).
