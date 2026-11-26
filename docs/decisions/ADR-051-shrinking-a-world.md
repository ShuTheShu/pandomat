# ADR-051: Shrinking a world removes objects outside the new size

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-022)  
**Applies to:** Panda Garden v1

## Context
The world editor can resize a world (3–20 cells, PD-007). When a world gets smaller, objects may lie outside the new size.

## Decision
- When shrinking, objects outside the new size are removed.
- A panda outside is moved to the nearest cell inside; a rock or bonsai on that cell is removed.
- The dialog shows these consequences before applying the change. The change is one undo step.

## Alternatives
- Reject shrinking while objects lie outside: forces tedious clean-up without added value.

## Consequences
Resizing is a pure editor command in `core`; its result is always a valid world.

## Evidence
Unit tests of the editing commands (property test) and `e2e/world-editor.spec.ts` in all six projects (Chromium, Firefox, WebKit; desktop, tablet, phone).

## History
- Split from ADR-029 on 2026-11-26.
