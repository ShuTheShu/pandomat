# ADR-041: Step-by-step guides that check the program and follow the run

**Status:** Accepted (2026-11-26, extended twice on 2026-11-26; feedback of the project owner, implementation details by the coding agent – implements PD-013; amended by ADR-102 on 2026-11-26); amended by ADR-123 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
Feedback of the project owner (2026-11-26): the first tasks with states are still hard for children. He asked for a step-by-step guide that shows where to click, then a similar task to solve alone, and in the first tasks a button „Was muss ich jetzt tun?“ (What do I do now?) with its own instructions and visual help. Later the same day: the help should also show how to test – especially while a test is already running – and, if possible, how to debug; and the marker should say what happens instead of only „Hier!“ (Here!).

## Decision
- **Data:** a level can have `guide: { mode, steps[] }` (`core/guide.ts`). A step has three parts:
  - a text; `{state0}`, `{state1}` … are replaced by the current state names;
  - a target control (`target`); states and rules are addressed by position;
  - a check (`done`), e.g. `stateCount`, `sensors`, `condition`, `action`, `target`, `passed`, or `confirm` for pure info steps.
- **Progress:** the current step is the first one not yet done (`currentGuideStep`). The guide thus follows what learners really do; if someone undoes something, it goes back. Only confirmed info steps are stored, and only for the session.
- **Modes:**
  - `tutorial`: the card „Anleitung: Schritt für Schritt“ (Guide: step by step) is always visible, with progress and „Weiter“ (Next) for info steps; *amended by ADR-102:* „Anleitung ausblenden“ (Hide guide) hides it for the visit and „Anleitung zeigen“ (Show guide) brings it back;
  - `onRequest`: only the next step is shown when asked – originally via the button „Was muss ich jetzt tun?“, since ADR-047 via „Ich komme gar nicht weiter“ (I'm completely stuck) in „Hilfe“ (Help).
- **Marker:** controls carry `data-guide` keys. A frame lies as its own layer over the control and follows when scrolling; it does not change the controls. The frame is decorative (`aria-hidden`), because the step is present as text with `aria-live`. With reduced motion it does not pulse.
  - The pointer at the control carries the **text of the step** – in the demo, in the help and in guides. On phones it spans the screen width; on wide screens it sits next to the control, at most 360 px wide.
- **Card position:** on wide screens at the top of the program column, sticky when scrolling; on phones above every view, also sticky. *Amended by ADR-123:* while a guide runs, a slim bar takes the card's place and the step stands in the bubble; „Hilfe ▾“ opens the card, below 1024 px as a sheet from the bottom. If the control lies in another view, the card shows „Zur Tabelle“ (To the table), „Zur Aufgabe“ (To the task) or „Zum Debugger“ (To the debugger).
- **The guide follows the run:** `runHint(guide, index, run)` replaces the current step as soon as testing is concerned – when the step points at `testWorld` or `step` or checks `ran`/`passed`, or when all steps are done. Building steps stay unchanged, so a test started too early does not hide what is still missing in the program.

| Situation | Hint | Frame on |
|---|---|---|
| Test is running | „Der Panda läuft gerade. Schau ihm zu …“ (The panda is walking. Watch him …) | world |
| Test paused | „Klicke auf ‚Fortsetzen‘ …“ (Click „Fortsetzen“ (Resume) …) | „Fortsetzen“ |
| World failed, run finished | „Klicke unter der Meldung auf ‚… debuggen‘ …“ (Below the message, click „… debuggen“ (debug) …) | „… debuggen“ |
| World failed, no run or paused | „Klicke auf ‚Einzelschritt‘ … in der Tabelle ist die Regel markiert …“ (Click „Einzelschritt“ (Single step) … the rule is marked in the table …) | „Einzelschritt“ |
| All steps done, level not solved | „Klicke jetzt auf ‚Alle Gärten testen‘“ (Now click „Alle Gärten testen“ (Test all gardens)) | „Alle Gärten testen“ |

  - The situation follows from the run of the current program (`GuideRunInfo.phase`), the result of the selected world and the progress. A stale run counts as "no run" (since ADR-103 a program change discards the run, so there is none).
  - Acceptor levels get their own texts for "debug" and „Alle Wörter testen“ (Test all words).
  - On phones „Zum Debugger“ or „Zur Aufgabe“ leads to the control, as for building steps.
  - New `data-guide` targets: `world`, `resume`, `debug`, `testAll`. The debugger now sets `step` explicitly (`guide` property instead of deriving it from the CSS class).
- **Content:** L47 „Anleitung: Zwei Schritte“ (Guide: two steps) before L15; L48 „Anleitung: Bis zum Felsen“ (Guide: up to the rock) before L01; L49 „Anleitung: Erst Blüte, dann Felsen“ (Guide: first blossom, then rock) before L08. On-request guides in L04, L05, L15, L16, L01, L02 and L08. The terms „Aktionsfolge“ (action sequence), „Sensor“, „Bedingung“ (condition), „Schleife“ (loop) and „Zustandswechsel“ (state change) are introduced in the guides.
- A guide level does not open the general program help by itself, so only one guide speaks.

## Alternatives
- **Guided tour as a popover chain over the whole app:** rejected. It covers the controls, is hard to use with keyboard and screen reader, and does not fit learners taking their own paths.
- **Count steps by clicks:** rejected. Checking the program is more robust, also with undo and other paths.
- **Guide as part of the hints:** rejected. Hints reveal solution ideas; the guide shows the operation.
- **Test hints as extra steps in `builtin-levels.json`:** rejected. Running, pausing and failing depend on the run, not on the program. A fixed step sequence cannot express them, and every level would need the same steps.

## Consequences
- New modules `core/guide.ts`, `ui/learn/GuidePanel.tsx`, `ui/styles/guide.css`; later `runHint`, `RUN_HINT_TARGETS`, `GuideRunPhase`.
- The level schema has the optional field `guide` (schema version 1, ADR-073).
- The readability tests also check the guide texts (ADR-075).
- New controls that a guide points at need a `data-guide` key (AGENTS.md).
- Since ADR-047 `GuidePanel` is only the step view: for guide levels, the demo (ADR-086) and embedded in „Ich komme gar nicht weiter“. The text `guide.here` is removed.

## Evidence
- `tests/golden/level-guides.test.ts`: every guide is followed with the real editor commands; every step is done afterwards; at the end the level is completed; every guide level is followed by a level with an on-request guide.
- `src/core/guide.test.ts`: hints for every situation; building steps stay even while a test runs.
- E2E `e2e/acceptors.spec.ts`: guide L47 click by click up to „Geschafft!“ (Done!), the on-request guide in L15, axe.
- E2E `e2e/guides.spec.ts`: running, paused and stale test up to „Alle Gärten testen“; failed test up to „Einzelschritt“.
- E2E `e2e/lessons.spec.ts`: demo with the step text at the pointer.

## History
- Recorded 2026-11-26 as "Step-by-step guides and „Was muss ich jetzt tun?“".
- Merged in on 2026-11-26: run hints from ADR-043 ("help while testing and debugging"); step text at the control instead of „Hier!“ from ADR-046 (first only for the demo; after the owner still found „Hier!“ in „Blüte ablegen“ (Place blossom), step 2 of 4, it was removed everywhere).
- Moved on 2026-11-26: the button „Was muss ich jetzt tun?“ and its size → ADR-047.
- **2026-11-26 (ADR-102):** the tutorial card can be hidden and shown again; the step text beside the control applies from 600 px viewport width, the full-width bubble only on phones (tester feedback #13).
- Content changed on 2026-11-26 (tester feedback #22, #24, #25): L49 is now „Anleitung: Die zweite Blüte“ (Guide: the second blossom), where the second state is really needed; L03 „Die Blüte am Felsen“ and L57 „Ergänze: Zurück zur Blüte“ have on-request guides, which start from their given program. The mechanism is unchanged.
- 2026-11-28: amended by ADR-116 (the other test worlds are checked once the chosen one passed; no „Alle Gärten testen“ button).
- 2026-11-28: amended by ADR-123 (PD-060): a running guide is a slim bar with „Hilfe ▾“; the step, its number and its buttons stand in the bubble at the control; the explanation is one line, shown once per profile.
