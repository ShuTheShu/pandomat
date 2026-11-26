# ADR-009: React Flow and a synchronized transition table

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Graphical state diagrams are instructive but hard to edit on small touchscreens.

## Decision
React Flow for the graph; a custom accessible table editor. Both edit one canonical, serializable automaton representation; there is no conversion between separate models.

## Alternatives
- Graph only: mobile and accessibility problems.
- Table only: weaker understanding of states.

## Consequences
Consistent undo/redo mechanics and validation display; no React Flow Pro templates.

## Evidence
An edit in either view is reflected immediately in the other; keyboard operation of the table.

## History
- Translated to English on 2026-11-26.
