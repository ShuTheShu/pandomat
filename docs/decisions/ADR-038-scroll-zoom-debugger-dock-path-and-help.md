# ADR-038: Scrolling the page takes precedence over zooming world and diagram

**Status:** Accepted (2026-11-26; feedback of the project owner on `1.0.0-rc.1` and notes from a test with a child, implementation details by the coding agent – implements PD-028; changes the camera input of ADR-029)  
**Applies to:** Panda Garden v1

## Context
- Feedback of the project owner (2026-11-26): when the mouse is over the world or the state diagram, the mouse wheel zooms instead of scrolling the page. That is confusing.
- Notes from a test with a child (2026-11-26): on touch devices one often moves the world or the diagram instead of scrolling the page.

## Decision
- **Mouse wheel, world:** a plain mouse wheel scrolls the page. Zooming uses Ctrl (⌘) + mouse wheel, two-finger pinch (the browser reports it as a wheel with `ctrlKey`) or the magnifier buttons.
- **Mouse wheel, state diagram:** the same rule. Technically `zoomOnScroll={false}`, `preventScrolling={false}` and `zoomActivationKeyCode` Ctrl/⌘. Pinch and the zoom controls remain.
- **Hint:** a plain mouse wheel over world or diagram briefly shows „Zum Zoomen Strg (⌘) gedrückt halten …“ (Hold Ctrl (⌘) to zoom …), as many know from map applications. The hint is purely visual; the accessible way to zoom are the buttons.
- **Touch, world:** in a world that is only displayed, one finger scrolls the page (`touch-action: pan-x pan-y`, also against PixiJS's inline style on the canvas). Two fingers zoom. In the world editor one finger still draws.
- **Touch, diagram:** one finger on the empty pane does not reach React Flow; it is stopped in the capturing phase, and CSS releases scrolling. With the second finger d3-zoom sees both touches and pans or zooms the diagram.
- Nodes, rules and handles keep their dragging. The mouse behaves as before.

## Alternatives
- **Zoom only via buttons:** rejected. Pinch and Ctrl + wheel are learned gestures.
- **Touch: move the diagram only via buttons:** rejected. Two fingers are familiar, and React Flow supports them when a single finger does not arrive.

## Consequences
- New module `src/ui/wheel-hint.tsx`.

## Evidence
- E2E: the mouse wheel scrolls and shows the hint, Ctrl + wheel zooms (world); the mouse wheel over the graph does not zoom.
- E2E `e2e/tester-feedback.spec.ts`: touch via the Chromium DevTools protocol on the phone profile.

## History
- Recorded 2026-11-26 as "Mouse wheel, debugger dock, garden path and program help".
- Split on 2026-11-26: debugger dock → ADR-080; garden path → ADR-071; program help → ADR-047.
- Touch rule merged in from ADR-045 (2026-11-26).
- Before this record, ADR-029 (2026-11-25) let the mouse wheel and two fingers zoom and the middle mouse button pan.
