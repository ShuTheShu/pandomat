# ADR-010: Mobile-first with the table as primary program editor

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
On phones, node and edge editing with precision gestures is error-prone.

## Decision
Phone: table first, graph as an alternative view with zoom/pan; world and debugger as separate areas. Tablet landscape: split screen; desktop: side by side.

## Alternatives
- Scaling the desktop UI: unusable.
- Mobile in landscape only: an unnecessary hurdle.

## Consequences
Test touch targets, keyboard, safe area, reduced motion, 20×20 pan/zoom and screen readers from the start.

## Evidence
E2E at phone and tablet sizes; Android emulator rotation/keyboard/back.

## History
- Translated to English on 2026-11-26.
