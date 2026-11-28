# ADR-118: On phones the next state of a rule is a second table row

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-053)
**Applies to:** Pandomat v1

## Context
Since PD-050 every rule is one table row: conditions, action tiles and the next state („Folgezustand“). On a phone the row was wider than the screen as soon as a state had a sensor, and the next state was the part scrolled out of sight. The owner chose prototype 2A: two lines per rule up to 600 px (PD-053).

## Decision
- `TransitionTable` (`src/ui/program/TransitionTable.tsx`) reads `useMediaQuery('(max-width: 600px)')` (`TWO_LINE_QUERY`). Below that width every rule renders **two `<tr>`**: the first with the row header, the condition cells and the action cell; the second directly after it with one cell (`colSpan` over all columns) that holds „→ weiter mit“ and the select of the next state. The column header „Folgezustand“ is left out.
- The select keeps its full accessible name („Folgezustand für Regel 1 in „Zustand 1““), so a screen reader reads rule → conditions → actions → next state in that order.
- From 601 px the table renders exactly as before (one row per rule).

## Alternatives
- **Restyle the rows with CSS grid or flex** so the next-state cell wraps to a second line: a table whose rows are restyled this way loses its table semantics in some screen readers (Safari with VoiceOver), and with it the column and row headers.
- **Prototype 2B, a narrower one-line table** („1“ instead of „Regel 1“, narrower selects, long names cut with „…“, a fading edge with an arrow when it is still too wide): not chosen by the owner; the next state still scrolled out of sight with several sensors.
- **One card per rule** like the acceptor table (ADR-040): a much larger change of the table, which is the main editor on phones (ADR-010), and it would lose the column headers.

## Consequences
- The layout is chosen in JavaScript: crossing 600 px re-renders the rows. The width breakpoint is the same as for the phone layout of the step text (ADR-102).
- New text `program.continueWith` („weiter mit“).

## Evidence
- `src/ui/program/TransitionTable.test.tsx`: „on phones shows each rule in two lines, the next state in a second row (PD-053)“.

## History
- 2026-11-28: written with PD-053 (prototype branch `proto/02a-phone-two-lines`).
