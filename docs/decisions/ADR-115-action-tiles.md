# ADR-115: Action tiles replace the action selects

**Status:** Accepted (2026-11-27; coding agent, on the project owner's decision PD-050)
**Applies to:** Pandomat v1
**Amends:** ADR-103 (sections 1 and 2: removing through the select, actions top to bottom)

## Context
Since ADR-091/ADR-103 each action of a rule was a `<select>`, top to bottom, and removing meant choosing „– entfernen –“. The owner asked for one-click removal and moving (PD-050). Arrows and a remove button beside each select made the actions column too wide; during a test the column got narrow and the buttons wrapped below every select.

## Decision
- `moveAction(automaton, rule, from, to)` in `src/core/automaton-commands.ts`, exposed as `moveAction` by the program editor store (one undo step).
- `ActionList` (`src/ui/program/controls.tsx`) renders an `ol.action-tiles` of `button.action-tile` (symbol, short word `program.actionShort.*`, accessible name `program.actionTile`, `aria-pressed` while chosen, `data-guide` key unchanged). The chosen tile shows a group `program.actionTools` with „nach links“, „nach rechts“, „ändern“ (opens the action buttons inside the group, `program.changeActionTo`) and „entfernen“. Escape closes it. The choice follows a moved action; focus goes back to the button that was pressed or to the tile.
- The last move or removal is kept in component state; the affected tiles get `slide-from-left` / `slide-from-right` and the moved one `is-moved` (CSS keyframes on `transform` and a ring, no opacity, none with reduced motion). A counter in the React key restarts the animation for a repeated move.
- `ActionText` (read-only and locked rules) renders the same tiles as `span.action-tile`, with the full name for screen readers.
- The actions cell has a minimum width for three tiles; the next state stays in the same table row.

## Alternatives
- **Arrows and a remove button beside each select:** built first; too wide, and the owner found the instant change confusing.
- **Dropdown with one „…“ menu per action:** narrower, but one extra click for every move.
- **Drag and drop, also into other rules:** fiddly on touch, conflicts with scrolling and needs a keyboard alternative anyway; moving into another rule is rare.

## Consequences
- „– entfernen –“ is gone; texts of the L50 guide, three lesson tasks and the program help name the tile, „ändern“ and „entfernen“.
- E2E tests use `actionTile` and `changeAction` from `e2e/support.ts`; the Windows pixel baseline of the table was renewed (wider actions column).

## Evidence
- `src/core/automaton-commands.test.ts`: moving keeps the other actions in order; bounds are checked.
- `src/ui/program/TransitionTable.test.tsx`: tiles left to right; choosing, changing in place, moving with the choice following, the ends without an outward arrow, removing, one undo step per click.
- `e2e/program.spec.ts`: „a chosen action tile moves left or right, changes or goes with one click (PD-050)“, with axe.

## History
- 2026-11-27: written with PD-050.
- 2026-11-28: `ActionEditor` puts tiles, the dashed „+ Aktion“ tile (`program.addAction`, one text for empty and filled rules) and what they open into one wrapping row; the table's extra row per rule is gone, and the action buttons of both palettes are tiles (accessible name = full action name).
