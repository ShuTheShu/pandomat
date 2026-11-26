# ADR-086: The demo replays the level's guide in a separate session

**Status:** Accepted (2026-11-26; notes of the project owner from a test with a child, implementation details by the coding agent – implements PD-027; amended by ADR-102 on 2026-11-26)  
**Applies to:** Panda Garden v1

## Context
Notes from a test with a child: the transition table must be introduced better. Proposal: for new concepts first a demo to watch, then practice oneself.

## Decision
- **What runs:** the demo replays the steps of the level's guide (`guide`, ADR-041) with the real editor commands. `followGuideStep` is the same function the golden test uses to check every guide. `demoTick` performs confirming, single steps and tests; tests run at speed „normal“.
- **In the UI:** the help shows every step with its frame for about 2.6 s, then it happens. On phones the demo switches to the matching view by itself. „Anhalten“ (Pause), „Weiter“ (Continue) and „Beenden“ (End) control it. At the end it says „Jetzt selbst probieren“ (Now try it yourself); *amended by ADR-102:* this end appears below the world, where the learner watched the test, and the demo says while it plays and at its end that the learner then builds the same program alone. Since ADR-046 the pointer at the control carries the step text.
- **Own session:** the demo runs in its own session (`createDemoStore`) with its own progress and without saving. The whole level page shows this session meanwhile. The own program, progress and versions stay untouched.
- **Where it is offered:** wherever a level has a guide and introduces new terms: L04, L47, L48, L01, L02 and L49. Afterwards one practices in the guide or in the level oneself. Entry points: on the level's introduction page „Erst zuschauen: Vorführung“ (First watch: demo, ADR-046) and in the task „Vorführung ansehen“ (Watch demo). As recorded in ADR-045 it was also offered in „Neu in diesem Level“ (New in this level), in the opened help while the program was empty, and otherwise as „Vorführen“ (Demonstrate) in the help's header; ADR-046 removed „Neu in diesem Level“, and ADR-047 reorganized the help.
- Every start of the demo counts as strong help (`watchDemo`, ADR-087).

## Alternatives
- **Demo as a video or its own step sequence:** rejected. The guides already describe every step and are covered by tests; a second description would drift apart.
- **Demo in the own program:** rejected. It would save and count the level as solved.

## Consequences
New: `state/guide-demo.ts`, texts `demo.*`.

## Evidence
- `src/state/guide-demo.test.ts`: every one of the ten guides runs as a demo to the end; the main world passes, the own program and progress stay empty.
- E2E `e2e/tester-feedback.spec.ts`; `e2e/lessons.spec.ts` (demo with step text at the pointer).

## History
- Split from ADR-045 on 2026-11-26. The entry points on the introduction page were added with ADR-046 and ADR-047.
- **2026-11-26 (ADR-102):** end of the demo below the world (`DemoDone`, demo store `finished`), texts that announce building the same program oneself (tester feedback #4, #15).
