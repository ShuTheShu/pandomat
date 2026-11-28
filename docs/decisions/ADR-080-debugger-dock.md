# ADR-080: The debugger is a dock at the bottom edge

**Status:** Accepted (2026-11-26; feedback of the project owner on `1.0.0-rc.1`, implementation details by the coding agent); amended by ADR-117 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
Feedback of the project owner (2026-11-26): the debugger sits at the very bottom of the page. It must be usable while world and automaton are visible, without scrolling.

## Decision
- **Wide screens (from 1024 px, sandbox and levels):**
  - the debugger is a **compact dock** that sticks to the bottom edge (`position: sticky`). It contains controls, status, step, state, last rule, sensor values, action, history and, in the sandbox, speed and step limit; *amended by ADR-117:* one row with controls, verdict or status and step, the rest behind „Mehr“;
  - the **program column** on the right sticks at the top and scrolls internally if needed. Its height leaves room for the dock, which publishes its height as `--dock-height`;
  - world on the left, program on the right and debugger at the bottom are visible at the same time;
  - on a single step only the program column scrolls to the rule just used, never the page.
- **Narrow screens:** the view „Debugger“ shows a smaller world, below it the dock and below that the transition table of the same program. When switching views the page starts at the top; otherwise controls landed under the sticky tabs after switching from a long view.
- **WCAG 2.4.11 (focus not obscured):** `scroll-padding-bottom: var(--dock-height)` makes sure the dock never covers a focused or scrolled-to element.

## Alternatives
- **Debugger as a floating window:** rejected. It covers world or program, is harder to operate with keyboard and screen reader and impractical on tablets.
- **Fixed three-column view with a height of 100 vh:** rejected. Task, hints and result need variable height on learn pages; the sticky dock with a sticky program column works without a rigid layout.

## Consequences
- New module `src/ui/useScrollTopOnViewChange.ts`.
- `DebuggerPanel` has the option `dock`; `SimulationWorldPane` has the option `foldDetails`.
- Since ADR-048 the level help above the program is no longer sticky, because it covered the table on a landscape tablet.

## Evidence
- E2E: on wide screens, world, dock and the used rule stay visible without scrolling on a single step, and the dock does not cover the world.
- axe on all viewports.

## History
- Split from ADR-038 on 2026-11-26.
- 2026-11-28: amended by ADR-117 (PD-052): the dock is one row with the controls, the verdict or run status and the step; field, state, rule, sensors, actions and history wait behind „Mehr“.
