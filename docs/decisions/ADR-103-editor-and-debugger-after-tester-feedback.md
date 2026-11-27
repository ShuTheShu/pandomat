# ADR-103: Program editor and debugger after the tester feedback of 2026-11-26

**Status:** Accepted (2026-11-26; decisions delegated to the coding agent by the project owner – "make sensible decisions yourself")  
**Applies to:** Pandomat v1

## Context
A round of tester feedback (items #6, #7, #17, #18, #23 and #27 of the German feedback list) found six problems in the program editor and the debugger. Each section below records one decision with its reason; the game semantics stay unchanged: a rule's actions still run as **one** atomic step with the sensors read before the first action (`game-semantics.md` §6, PD-011).

## Decision

### 1. Adding actions: buttons instead of a select (#7)
Tester: „Probleme, mehrere Aktionen zu einer Kante hinzuzufügen … wenn die gleiche Aktion mehrfach gewählt werden sollte, blieb die gewählte Aktion manchmal grau und war nicht wirklich ausgewählt.“ (problems adding several actions to an edge; choosing the same action again sometimes left it grey and not really selected.)

**Root cause.** ADR-091 added the next action through an empty `<select>` behind the action selects. That select was a *command* dressed as a value: after each choice the program inserted a new select **before** it and reset it to empty (grey, dashed). So the select the learner had just touched turned into the grey „+ weitere Aktion“, and the chosen action appeared in a different element. Existing selects were keyed by position *and* value, so changing an action replaced the element under the finger. A select reports only a *changed* value: wherever the native picker kept the old choice after the programmatic reset (iPadOS keeps its picker open during the change event), choosing the same action again fired no `change` event and nothing was added – exactly the grey, unselected action of the report.

**Decision.**
- Each action of a rule is one select keyed by its position only (`ActionList`). The select the learner uses stays the same element and keeps the chosen action. An empty rule shows one select „keine Aktion“ (no action), which becomes the first action in place.
- „+ weitere Aktion“ (+ another action) is a button (`ActionExtras`, `aria-expanded`) that opens a group of action buttons („Aktion anhängen an Regel N in „…““ – append an action to …). Every tap appends that action (`appendAction`, one undo step per tap), also the same action again; the group stays open until „Fertig“ (Done) and announces „Vorwärts angehängt. Jetzt 3 Aktionen.“ in a polite live region. A button fires on every tap, so there is no value to reset.
- Removing stays in the select („– entfernen –“, „keine Aktion“ in the first one), which is a real change of value.
- `data-guide` keys are unchanged: `action-<state>-<rule>-<index>`; the key of the next free position sits on the „+ weitere Aktion“ area.

### 2. Actions top to bottom, next state beside the last action (#6)
Tester: the next state should line up with the last action, so it is clear that all actions run before the panda changes to the next state („oben nach unten, links nach rechts“).

The table shows a rule's actions as a vertical list; the cell „Folgezustand“ (next state) is aligned to the bottom (`vertical-align: bottom`) and therefore sits on the line of the last action. „+ weitere Aktion“ (or the split hint of ADR-091) gets a table row of its own below the rule (`tr.rule-extras`); the rule header, the conditions and the delete button span both rows (`rowspan`). Read-only rules list their actions the same way. The graph's detail panel keeps its order (actions, then next state).

### 3. The app is light only, also in dark mode (#23)
Tester: „Die Graphenanzeige war auf dem Tablet (iPad) defekt, der Hintergrund war schwarz.“ (The graph was broken on the iPad; its background was black.) Whether the iPad was in dark mode is unknown.

**Cause.** React Flow 13 (`@xyflow/react`) colours itself with `color-scheme: light dark` and `light-dark()` (pane `#141414`, controls `#2b2b2b` in dark mode). The app declared no colour scheme, so on a device in dark mode the diagram pane turned black while the rest of the app stayed light. Reproduced with Playwright WebKit and Chromium and an emulated dark colour scheme (pane `rgb(20, 20, 20)`). A second, WebKit-specific risk: Safari before 17.5 does not know `light-dark()`, so every React Flow colour built from it becomes invalid there.

**Decision.** The app is explicitly light: `<meta name="color-scheme" content="light">` in `index.html` and `color-scheme: light` on `html` (native controls stay light too). The graph sets `color-scheme: light` on `.react-flow` and gives the React Flow variables it uses (`--xy-background-color`, pattern, edge, controls, attribution, selection) plain light values without `light-dark()`, so older Safari versions draw the same colours. A dark theme is not part of v1.

### 4. The missing-rule warning names the missing case (#18)
Tester: „Die Warnung vor unvollständigen Kombinationen war verwirrend. Es war unklar, was mit „Kombination“ gemeint ist. Außerdem ist das zu viel Text.“ (The warning about incomplete combinations was confusing; „combination“ was unclear, and it was too much text.)

`INCOMPLETE_COVERAGE` keeps its code and severity and gets two parameters: `missing`, one missing case, and `moreCount`. `missingCase` (`src/core/automaton.ts`) starts from the first uncovered assignment and leaves out every sensor, in the state's sensor order, for which all assignments then stand uncovered too; so a state that never handles „Felsen vorne: ja“ gets exactly that case, not two cases with „Auf Blüte“. The editor turns it into one question: „Was soll der Panda in „Zustand 1“ tun bei „Felsen vorne: ja · Auf Blüte: nein“? Dafür fehlt eine Regel.“, plus „– und für 2 weitere Fälle“ when more is missing, or „„Zustand 1“ braucht noch eine Regel.“ for a state without rules. The title is „Eine Regel fehlt“ (A rule is missing). The words „Kombination“ and „Sensorwerte“ and the consequence sentence are gone; the runtime error explains itself when it happens.

### 5. A program change resets the debugger (#17)
Tester: „Wenn der Automat geändert wird, sollte der Debugger automatisch zurückgesetzt werden.“ (When the automaton is changed, the debugger should reset itself.)

Until now a change during a run kept the run as „Veraltet“ (stale, PD-006): paused, not continuable, only its history viewable. Now every change of the program (not of the graph layout), the world, the flower bed or the custom level calls `discardRun()` on the simulation store: the run is dropped, the clock stops, the world shows the start again and the next „Einzelschritt“ or test starts a new run with the current program. The debugger says „Programm oder Garten geändert: Der Debugger fängt wieder von vorn an.“ (`discarded`) until the next run or reset, so the jump back is explained. A practice copy of direct control is not touched. The `stale` property, `markStale` and the „Veraltet“ notice are removed from engine, stores and UI. Renaming a state is a change of the program too and resets the run, as it made the run stale before. Step-by-step guides and the demo read the run phase; a dropped run is „no run“ for them, as a stale run was. Test results stay bound to program and revision (ADR-056) – a dropped run records no result.

**Product decision needed:** PD-006 still says a run becomes stale; the owner's request supersedes that bullet. This ADR implements it; the PD record should be updated by the project owner.

### 6. Several actions of a step are played one after another (#27)
Tester: „Beim „Testen“ werden mehrere Aktionen an einer Kante genauso schnell ausgeführt wie eine einzelne Aktion. Das sieht merkwürdig aus und fühlt sich falsch an.“ (Several actions on an edge run as fast as a single action; that looks odd and feels wrong.)

The engine is unchanged: a rule's actions are one atomic step (`stepForward`), sensors read before the first action. Only the presentation changes:
- `SPEED_INTERVAL` is the time **per action**. While running, the clock waits `stepInterval(speed, n)` = interval × max(1, n) after a step with n actions (a `setTimeout` per step instead of a fixed `setInterval`); a rule with no action takes one interval. „maximal“ stays 16 ms without animation. *Amended by [ADR-108](ADR-108-playback-paced-by-actions.md) on 2026-11-27: no minimum of one interval – a step without an action takes no time, and the paw trail grows action by action.*
- The renderer plays the step's frames (one per action, `stepFrames`) in equal parts of n × `actionAnimationMs(speed)` (80 % of the interval each), so each action looks like a single action.
- „Einzelschritt“ is still one step: it executes the whole rule at once (the debugger shows the step's result) and plays its actions the same way.
- Reduced motion (system setting or „Bewegung reduzieren“): nothing glides, but the actions of a multi-action step appear one by one as still pictures at their times, so the order stays visible; a single action jumps as before.
- The result banner of a level test waits for all actions of the last step.

## Alternatives
- **#7 – keep the add select and reset it more carefully** (blur, remount with a new key): still depends on how each platform's native picker reports a choice; a button has no state to get out of sync.
- **#7 – a dialog for adding actions:** one more layer for children and more taps; the inline group keeps the result visible right above it.
- **#7 – a permanent row of five action buttons in every rule:** too much clutter in tables with many rules, above all on phones.
- **#23 – a dark theme for the whole app:** a product extension (contrast checks, sprites, world colours); not in the v1 scope.
- **#23 – only React Flow's light class:** would leave native form controls and older Safari versions without `light-dark()` to chance.
- **#18 – list every missing case:** five sensors give up to 32 lines; one concrete case plus a count is enough to act on.
- **#18 – compute the case in the UI:** the rule of which case to name belongs to the domain (coding guidelines §3); the diagnostic carries it, the UI only words it.
- **#17 – keep the stale run and add a „Neu starten“ button:** one more step for the learner, which is what the tester complained about.
- **#17 – keep the stale property in the engine:** nothing would set it any more; dead code.
- **#27 – split the engine step into one step per action:** would change the semantics (sensors, step counts, step limit, golden fixtures); the owner asked only for the presentation.
- **#27 – keep the step interval and only slow the animation down inside it:** a three-action step would still take as long as a single action, which was the complaint.
- **#27 – no pictures at all under reduced motion:** the order of the actions would be lost; still pictures are no motion.
- **#6 – keep the add control inside the action cell and align the next state with CSS arithmetic** (padding per action): breaks with larger fonts and while the action buttons are open; a separate row is robust.

## Consequences
- `ActionSelect` is replaced by `ActionList` and `ActionExtras` (`src/ui/program/controls.tsx`), shared by the table and the graph's detail panel (one model, ADR-009). New store command `appendAction` (`src/state/program-editor.ts`).
- The rule just executed is marked by tinted cells and a bar at the row header (both rows) plus the badge „zuletzt ausgeführt“, instead of a dashed outline around one row.
- Guide texts of L15, L16 and L47 and the introduction „Mehrere Aktionen in einer Regel“ say „Klicke … auf „+ weitere Aktion“ und dann auf „Vorwärts““; text-only changes keep the level revisions (ADR-055).

- Light only (#23): `index.html`, `src/ui/styles/base.css`, `.program-graph .react-flow` in `src/ui/styles/sandbox.css`.

- `INCOMPLETE_COVERAGE` (#18): parameters `missing` and `moreCount` (`missingCase`, `encodeCase`, `decodeCase` in `src/core/automaton.ts`), texts `program.missingCase*` and `program.missingAllRules`; the generic detail text stays as a fallback.

- Reset on change (#17): `discardRun` and `discarded` in `src/state/simulation.ts`; `Run` has no `stale` any more (`src/simulation/run.ts`); the i18n text `simulation.stale` is replaced by `simulation.discarded`. Amends ADR-053 and the stale bullets of `ui-and-interactions.md` and `diagnostics-and-run-status.md` §7.

- Playback (#27): `stepInterval`, `actionAnimationMs` and the clock in `src/state/simulation.ts`, `WorldRenderer.animate(frames, durationMs, base, stills)` in `src/render/world-renderer.ts`, `WorldView`, `SimulationWorldPane`, `LevelStage` (result delay).

## Evidence
- `src/ui/program/TransitionTable.test.tsx`: `#7 the select the learner used keeps the chosen action and stays the same element` (failed before the fix), `#7 adds the same action several times with one tap each`, `#7 the details panel of the graph appends equal actions the same way`, `#7 the add buttons disappear when the level limit is reached`, `#6 shows the actions top to bottom and the next state beside the last one`.
- E2E: `e2e/acceptors.spec.ts` (tutorial L47), `e2e/lessons.spec.ts` (sequence example), `e2e/program.spec.ts` `#7 the same action is appended several times, by touch too, also in the graph details` (taps on touch projects; also checks #6 alignment).
- `src/core/automaton.test.ts` (`#18 names the missing case …`, `#18 missingCase widens in sensor order …`), `src/ui/program/TransitionTable.test.tsx` (`#18 …`).
- `src/state/sandbox.test.ts` (`#17 editing the program or world resets the debugger …`, `#17 discarding a run keeps the practice copy …`), `src/state/levels.test.ts` (`#17 …`); E2E `e2e/program.spec.ts` `#17 editing the program during a run resets the debugger …`, `e2e/guides.spec.ts` (paused test reset by a program change).
- `src/state/sandbox.test.ts` (`#27 a step with several actions takes one interval per action …`, `#27 stepInterval and actionAnimationMs`); manual check of a three-action step at „langsam“ in Chromium (screenshots every 350 ms: move, turn, move one after another, next step after 3 s).
- E2E `e2e/program.spec.ts` `#23 the page and the graph stay light on a device in dark mode` (emulated dark colour scheme; failed before the fix with pane `rgb(20, 20, 20)` in WebKit).

## History
- 2026-11-26: recorded for tester feedback #6 and #7; amends the editing bullet of ADR-091.
- 2026-11-26: section 3 (light only, #23) added.
- 2026-11-26: section 4 (missing-rule warning, #18) added.
- 2026-11-26: section 5 (reset on change, #17) added; amends ADR-053.
- 2026-11-26: section 6 (actions played one after another, #27) added.
- 2026-11-27: section 6 amended by ADR-108 (steps without an action take no time).
- 2026-11-27: sections 1 and 2 amended by ADR-115 (action tiles left to right; removing and moving with one click).
