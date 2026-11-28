# ADR-126: „Super, geschafft!“ is a non-modal panel that waits for the panda

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-063)
**Applies to:** Pandomat v1
**Amends:** ADR-085 (modal dialog after 0.9 s)

## Context
The completion dialog of ADR-085 opened as a modal `<dialog>` 0.9 s after the level was completed. At slow speed or with a last step of several actions it covered the garden while the panda was still walking, and the dimmed page hid the moment the child should see: the panda at its goal. PD-063 asks for the panda to arrive first and for the garden to stay in sight.

## Decision
- **Non-modal.** `LevelCompleteDialog` (`src/ui/learn/LevelCompleteDialog.tsx`) opens with `dialog.show()` instead of `showModal()`, with the class `is-panel`: beside the world on wide screens, a bar at the bottom below 1024 px, where the world view is scrolled into view first. Nothing is dimmed and the page stays usable.
- **Focus.** On open the focus goes to „Weiter mit …“ (or the level list), as in ADR-085. Escape closes the panel – a non-modal dialog does not do that by itself – and the focus returns to the element that had it before.
- **Delay.** `celebrationDelayMs(simulation, reducedMotion)`: if the animation in the simulation store belongs to the final step, the rest of it (its actions × `actionAnimationMs(speed)`) plus `CELEBRATION_PAUSE_MS` (600 ms); otherwise only the pause; 0 with reduced motion (the app's setting or the system). The dialog gets the level's simulation store as a prop. This replaces the fixed 0.9 s.
- **Content.** The happy panda in the profile's outfit (`usePandaSprite`, `panda-south-happy`) jumps in CSS; eight bamboo leaves fly out (not rendered with reduced motion); `learn.completeDialog.progress` („{done} von {total} Leveln geschafft“) counts the completed built-in levels, with a bar. Buttons and their order are unchanged (ADR-085, ADR-102).

## Alternatives
- **Keep the modal dialog and only wait longer:** still covers and dims the garden; the owner chose the prototype with the panel.
- **A notice bar:** rejected in ADR-085, because a bar is overlooked as easily as the button below the world; the panel keeps the dialog's prominent button and its focus handling.
- **A longer fixed delay:** too long at „sehr schnell“ (very fast), still too short at „langsam“ (slow) for a last step with several actions.

## Consequences
- While the panel is open the page can be scrolled and used; E2E tests still close it with „Hier bleiben“ when they keep working on the same page.
- The blossom confetti of the summary below the world (ADR-077) stays.

## Evidence
- `src/ui/learn/LevelCompleteDialog.test.tsx` („delay of „Super, geschafft!“ (PD-063)“): waits for the last step's animation, then a short pause; only pauses when the final step has no animation of its own; opens at once with reduced motion.
- `e2e/support.ts` (`stayAfterCompletion`) and the suites that use it close the dialog after completing built-in levels.

## History
- 2026-11-28: written with PD-063 (prototype branch `proto/10-celebration`).
