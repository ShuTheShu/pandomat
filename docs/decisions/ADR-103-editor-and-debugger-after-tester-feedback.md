# ADR-103: Program editor and debugger after the tester feedback of 2026-11-26

**Status:** Accepted (2026-11-26; decisions delegated to the coding agent by the project owner – "make sensible decisions yourself")  
**Applies to:** Panda Garden v1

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

## Alternatives
- **#7 – keep the add select and reset it more carefully** (blur, remount with a new key): still depends on how each platform's native picker reports a choice; a button has no state to get out of sync.
- **#7 – a dialog for adding actions:** one more layer for children and more taps; the inline group keeps the result visible right above it.
- **#7 – a permanent row of five action buttons in every rule:** too much clutter in tables with many rules, above all on phones.
- **#6 – keep the add control inside the action cell and align the next state with CSS arithmetic** (padding per action): breaks with larger fonts and while the action buttons are open; a separate row is robust.

## Consequences
- `ActionSelect` is replaced by `ActionList` and `ActionExtras` (`src/ui/program/controls.tsx`), shared by the table and the graph's detail panel (one model, ADR-009). New store command `appendAction` (`src/state/program-editor.ts`).
- The rule just executed is marked by tinted cells and a bar at the row header (both rows) plus the badge „zuletzt ausgeführt“, instead of a dashed outline around one row.
- Guide texts of L15, L16 and L47 and the introduction „Mehrere Aktionen in einer Regel“ say „Klicke … auf „+ weitere Aktion“ und dann auf „Vorwärts““; text-only changes keep the level revisions (ADR-055).

## Evidence
- `src/ui/program/TransitionTable.test.tsx`: `#7 the select the learner used keeps the chosen action and stays the same element` (failed before the fix), `#7 adds the same action several times with one tap each`, `#7 the details panel of the graph appends equal actions the same way`, `#7 the add buttons disappear when the level limit is reached`, `#6 shows the actions top to bottom and the next state beside the last one`.
- E2E: `e2e/acceptors.spec.ts` (tutorial L47), `e2e/lessons.spec.ts` (sequence example).

## History
- 2026-11-26: recorded for tester feedback #6 and #7; amends the editing bullet of ADR-091.
