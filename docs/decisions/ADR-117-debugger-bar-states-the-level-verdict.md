# ADR-117: The debugger bar states the level's verdict; its details wait behind „Mehr“

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-052)
**Applies to:** Pandomat v1
**Amends:** ADR-080 (what the dock shows)

## Context
The debugger dock of ADR-080 listed status, step, state, panda field, last rule, sensors, actions and the history slider, so it took several lines at the bottom of the screen. In a level it showed the engine's run status: a run that stopped normally but missed the goal said „Normal beendet – Stopp erreicht“ (ended normally – stop reached) in green while the result box above said „Fast!“ (almost). A run error was shown twice, in the dock and in the result box. In the UX review the owner chose prototype 1A (PD-052).

## Decision
- **One row.** `DebuggerPanel` (`src/ui/simulation/DebuggerPanel.tsx`) shows the transport controls, a status line (`.debugger-status`: one status pill and „Schritt n“), the settings (speed, step limit in the sandbox) and, once a snapshot exists, a toggle „Mehr“/„Weniger“ (`aria-expanded`, `aria-controls`). The former `dl.debugger-info`, the history slider and, in levels, the run error sit in `.debugger-details`, which is `hidden` until the toggle opens it. The open state is React state of the panel and is not stored.
- **The level's verdict.** New props `level` and `levelResult`. `LevelPage` passes `currentWorldResult(…)` of the shown world, the same result its tab and the result box use. In level mode, once the run has ended (not by „Stopp“) and a result exists, `levelVerdict(result, automaton)` replaces the run status: `pass` → „Geschafft“ (example words „Urteil stimmt“), `fail` → „Ziel nicht erreicht“ („Urteil stimmt nicht“), `stepLimitExceeded` → „Zu viele Schritte“, `error` → „Fehler: ‹title of the diagnostic›“; `cancelled` keeps the run status. `passed` chooses the class `is-pass` or `is-fail`; the stylesheet adds „✓“ or „✗“ in front of the text. While a run goes on, the plain run status stays.
- **The error is explained once.** In level mode the run error (`role="alert"`) is rendered only inside the details; the result box below the world explains it (PD-055). `ResultBanner` in `src/ui/learn/LevelStage.tsx` gets `reveal`: after a run it scrolls itself into view (`block: 'nearest'`, smooth unless the system asks for reduced motion) once the last step has been played; `scroll-padding-bottom: var(--dock-height)` (ADR-080) keeps it above the dock.
- **Sandbox:** no `levelResult`; the bar shows the run status, and the run error stays visible in the bar, because the sandbox has no result box.

## Alternatives
- **Prototype 1B, one verdict as the headline of the bar** („Fast!“, „Autsch!“ or „Bestanden!“ with „debuggen“), without the result box under the garden and without „Start“ in levels: not chosen by the owner. The result box is also where the unmet goals and the other gardens are explained (PD-051, PD-055), which does not fit into a one-row bar.
- **Keep the run status and only colour it by the level's result:** „Normal beendet“ is true for the engine; a true sentence in red reads like a contradiction. A verdict word says what the child needs to know.
- **A `<details>` element for the details:** its `summary` has to be the first child of the element, so the toggle could not stand at the end of the row next to the settings without moving the whole details block into the row.

## Consequences
- Texts `simulation.verdict.*`, `simulation.stepShort`, `simulation.more`, `simulation.less`.
- E2E tests read the status from `.debugger-status .status` instead of `.debugger-info .status`.
- Requirement §F (state, transition, sensors, actions, coordinates, step counter, history) is still met; those items are one click away behind „Mehr“.
- The bar's verdict is per garden: when the chosen garden passes and another fails (PD-064), the bar says „✓ Geschafft“ for the shown garden while the result box says „Noch nicht ganz!“.

## Evidence
- `src/ui/simulation/DebuggerPanel.test.tsx` („DebuggerPanel (PD-052: compact bar with the level verdict)“): a run that stops on the wrong cell says „Ziel nicht erreicht“ and never shows a tick; a crash into the rock names the problem in one short status and the details wait behind „Mehr“; a passing world says „Geschafft“ with a tick; the sandbox keeps the plain run status and its run error in the bar.
- `e2e/levels.spec.ts` and `e2e/program.spec.ts` read the verdict and the run status from the bar.

## History
- 2026-11-28: written with PD-052 (prototype branch `proto/01a-debugger-compact`).
