# ADR-123: The slim guide bar folds per visit; its explanation is shown once per profile

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-060)
**Applies to:** Pandomat v1
**Amends:** ADR-041 (the card „Anleitung: Schritt für Schritt“ and its position), ADR-047 (guide levels keep their step card), ADR-059 (the explanation of the first-run tour)

## Context
A running guide was a large card above the program (ADR-041) with an explanation of two paragraphs; the step text stood once more in the bubble at the control. On phones the opened help pushed the table down. PD-060 replaces the card by a slim bar, puts the step only in the bubble and shows the explanation once.

## Decision
- **Bar instead of card.** `HelpPanel` (`src/ui/learn/HelpPanel.tsx`) renders a running guide as `GuidePanel` with the prop `bar`: in a guide level unless the guide is hidden (ADR-102), and after „Ich komme gar nicht weiter“ in a level with a guide. The bar holds the toggle „Hilfe ▾“ and an X (`hideGuide` in guide levels, `closeHelp` otherwise). The demo keeps its card.
- **Step in the bubble.** Text, „Schritt n von m“ and the step's buttons („Weiter“, „Zur Tabelle“ …) are passed to `GuideHighlight`, the bubble at the marked control. When the control is not on the page (another view on phones, or no target), the same content stands in the bar (`fallback`, decided before paint). A visually hidden live region in the bar announces each step once.
- **Folding.** `useFold` keeps whether the full help is open as React state of the panel: every visit starts folded, nothing is stored. „Hilfe ▾“ opens the full card (`GuidePanel` or the „Hilfe“ card), „Kleiner ▴“ (`CollapseChip`) folds it; the focus stays on the toggle. Choosing „Ich komme gar nicht weiter“ in a level with a guide folds the help into the bar.
- **Explanation once per profile.** `src/state/guide-bar.ts` stores the flag `guide-bar-intro-seen` through `platform/preferences` (profile scope, ADR-042). `HelpPanel` reads it once when it mounts (`guideBarIntroSeen`); `GuidePanel` sets it when the folded bar shows the line (`markGuideBarIntroSeen`), so the next guide starts without it. The first-run tour (ADR-059) shows only `levelHelp.introShort`.
- **Sheet on phones and tablets.** Below 1024 px the opened help of a level with a guide is wrapped in `Sheet` (`.guide-sheet`, fixed at the bottom of the screen, with the bar as its handle); Escape folds it, or closes the help when no guide runs. Levels without a guide keep the help card in the page.

## Alternatives
- **The flag per device:** children share devices with profiles (PD-014); each should read the line once, as with `program-help-seen` (ADR-047).
- **Show the explanation every time:** a sentence that never changes turns into noise in a bar that is meant to be slim.
- **Keep the fold state in the level session** (like `helpOpen`): the fold is a view choice, not learning state; starting folded keeps the table in sight on every visit.
- **The step only in the bar, no bubble:** PD-013 puts the step text at the marked control.

## Consequences
- Texts `guide.barIntro`, `guide.collapse`, `levelHelp.introShort`; removed `levelHelp.intro`, `levelHelp.introClose`.
- „Lernpfad zurücksetzen“ (ADR-084) resets `guide-bar-intro-seen` since PD-065 (2026-11-29); until then it did not, and whether it should was open.
- `guide-bar.ts` only calls `readFlag`/`writeFlag` of `platform/preferences`, whose profile scope `src/state/profiles.test.ts` checks; `src/state/learning-path-reset.test.ts` checks that the reset clears the flag.

## Evidence
- `e2e/levels.spec.ts`: the guide starts as the slim bar with its one-line explanation, the first time only; `e2e/learn-flow.spec.ts`: the guide is a slim bar above the program; `e2e/guides.spec.ts`: below 1024 px the open help is a sheet, and Escape closes it (all adapted in this round).
- The existing guide tests (`src/core/guide.test.ts`, `e2e/guides.spec.ts`) still check steps, run hints and `data-guide` targets.

## History
- 2026-11-28: written with PD-060 (prototype branch `proto/07-slim-guide`).
- 2026-11-29: the open question of the reset is decided by PD-065.
