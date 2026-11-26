# ADR-022: Editor documents, undo/redo and graph layout

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Graph and table edit one model (ADR-009); undo/redo is required for the world, automaton and level editors and must be separate from backward debugging. The schema had no place for node positions.

## Decision
- Editable data are immutable documents (world, automaton, level, project). Changes go through pure command functions in `core` (`(doc, args) => Result<doc, Diagnostic[]>`); graph and table call the same commands.
- Undo/redo stores earlier document versions per open document (structural sharing), at most 100 entries (PD-007). Continuous gestures (dragging, typing) are merged into one entry. The history is not persisted and is independent of the simulation history.
- Node positions are stored in the project under `editor.graph.nodes` (integer `x`, `y` per state ID and for `STOP`). Layout changes can be undone but do not change the `automatonHash` (ADR-020). If positions are missing, the editor computes a deterministic layout without a layout library (since ADR-039 layered from the start state instead of a fixed grid).
- Reference automata and level files contain no layout.

## Alternatives
- Command pattern with inverse operations: error-prone.
- Layout inside the automaton: every node move would invalidate test results.

## Consequences
The project schema gets the optional section `editor`. Autosave stores only documents that can be validated (UI specification).

## Evidence
The same command sequence via graph and table yields identical canonical documents; undo/redo roundtrip; a layout change keeps test results valid.

## History
- Translated to English on 2026-11-26.
- Automatic layout: ADR-039.
