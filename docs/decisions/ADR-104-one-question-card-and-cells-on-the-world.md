# ADR-104: One question card, „Erst alle, dann Lauf“, and cells chosen on the world

**Status:** Accepted (2026-11-26; project owner decided „Erst alle, dann Lauf“ in PD-036, the details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
Testers of the „Was passiert?“ (What happens?) levels reported (PD-036): after the first „Prüfen“ (check) the run was shown, so the remaining questions were trivial; „Nächste Frage“ (next question) was not green although green always means "go on here"; and choosing a cell with the selects „Spalte“ (column) and „Zeile“ (row) was confusing, because the origin was unclear and counting started at 0. The project owner decided: all questions on one card, answer all first, one „Prüfen“ for all, only then the run. How „Ich weiß es nicht – zeig es mir“ (I don't know – show me), retries, questions about different test worlds and the tap on the world fit together was left to the coding agent.

## Decision
- **One card** „Deine Vorhersage“ (Your prediction) lists every question of the level in order, each with a number badge and its own input. There is no „Nächste Frage“ and no per-question navigation, so no "go on" button can lack the green highlight.
- **„Prüfen“ for all.** It is enabled once every question has a non-empty answer (`allAnswered`); a disabled button is explained by „Noch N Fragen ohne Antwort.“. `checkAnswers()` checks every question with the unchanged `checkQuestion` (ADR-098), stores the results, sets `answersChecked`, plays the run of the shown world and completes the level when every result is correct.
- **Feedback without the answer.** Each question shows „Richtig!“ or „Noch nicht richtig.“; a live region sums up („2 von 3 Antworten richtig.“). The card never shows the right answer; the run is the feedback. „Warum stimmt meine Antwort nicht?“ (Why is my answer wrong?) in the help still names the given and the right answer of every wrong question, as an explicit request for help.
- **Retry.** Answers stay editable. Changing an answer removes that question's result (a result belongs to exactly the answer checked); right answers keep theirs. The next „Prüfen“ checks all again.
- **Run lock.** `runUnlocked = revealed || answersChecked`. Before that, the debugger is hidden (dock and phone view, `question.runLocked`) and the test bar has no run button; afterwards it offers „Lauf ansehen“ (Watch the run) for the shown world. Both flags belong to the visit and are not saved; saved answers come back, but the run stays locked until the next „Prüfen“.
- **„Ich weiß es nicht – zeig es mir“** is one button for the whole card. `revealRun()` unlocks and plays the run of the shown world and counts **once** as strong help (ADR-048). The button disappears once the run is unlocked. Answers given afterwards still count (ADR-098).
- **Question being answered.** `questionId` is the question being worked on: focusing or changing any of its inputs, or its „Feld im Garten wählen“ (Choose a cell in the garden), calls `selectQuestion`, which shows that question's world (tab) as before. The item has a visible frame.
- **Which question a tap answers.** `pickQuestion(level, questionId, shownTestCaseId)`: the question being answered if it asks for a cell of the shown world, otherwise the first cell question about the shown world, otherwise none (the world is then not a picker). So switching the world tab is enough to answer that world's cell question. A line above the world says „Tippe auf ein Feld. Das ist deine Antwort auf Frage N.“ and the canvas is named „Garten für Frage N …“.
- **Cells without coordinates.** A cell question has no inputs: it shows „Tippe im Garten auf das Feld.“ or „Gewählt. Das Feld ist im Garten markiert.“ and the button „Feld im Garten wählen“, which moves the focus to the world. On the world, pointer and touch choose a cell; with the keyboard, arrow keys move the cursor (with wrap) and Enter or Space choose (existing `WorldView` editing path). The chosen cell is drawn by the renderer as `mark` (a filled, thickly framed cell under the objects, visible without focus, distinct from the thin keyboard cursor). Screen readers hear `describePickCell`: „Feld 3 von links in Reihe 2 von oben: Felsen. Gewählt. …“ – counted from 1 with the starting edges named. The same `cellPosition` text replaces coordinates wherever a predict answer is written out (help, level editor). The stored answer form `x,y` (ADR-098) is unchanged, so the golden cases and `tools/validate_bundle.py` are unaffected.

## Alternatives
- **Keep one card per question, but run only after the last one:** rejected; learners would still navigate between cards and „Nächste Frage“ would stay.
- **Show the right answer after „Prüfen“** (as before): rejected; the retry would become copying, which is what #11 criticised. The help still gives it on request.
- **Per-question „zeig es mir“:** rejected; with one card and one run per world it would reveal every question about that world anyway, and counting it per question would overstate the help.
- **An explicit "answering question N" selector or radio for the world:** rejected; the question being worked on and the shown world tab already say it, without another control.
- **Keep „Spalte“/„Zeile“ selects, but counted from 1:** rejected; the tester asked for tapping the cell, and selects stay an indirection for children. The keyboard way is the focusable world itself.
- **A separate focusable grid of buttons over the canvas:** rejected; the world view already is a focusable `application` with arrow keys, Enter and a live description, used by the world editor.

## Consequences
- `LevelSessionState`: `revealed` is a boolean, new `answersChecked`; actions `checkAnswers` and `revealRun` replace `checkAnswer(id)` and `revealAnswer(id)`; helpers `allAnswered`, `runUnlocked`, `pickQuestion`.
- `RendererState.mark`, `WorldView` props `mark` and `describe`, `SimulationWorldPane` `pick.label`; `describe.ts` gets `cellPosition` and `describePickCell`.
- No format change, no new diagnostic, no new dependency.

## Evidence
- `src/state/task-types.test.ts` (check only with all answers, all checked together, retry drops one result, run lock, reveal once, `pickQuestion`, shown world follows the question).
- `src/ui/learn/task-types.test.tsx` (one card, no selects, „Feld im Garten wählen“, arrows for facings, no right answer on the card).
- `src/ui/world-editor/WorldDescription.test.tsx` (`cellPosition`, `describePickCell`).
- `e2e/task-types.spec.ts` (keyboard pick, tap or click on another world, one „Prüfen“, retry, axe) on chromium-desktop, chromium-phone and webkit-desktop.

## History
- 2026-11-26: recorded after tester feedback #9–#11 with PD-036; amends ADR-098 (completion and UI).
