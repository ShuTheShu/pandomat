# ADR-122: Small popups are disclosures that `useDismiss` closes

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-059)
**Applies to:** Pandomat v1

## Context
PD-059 moves two things behind a button: the main navigation on phones („Menü“, menu) and, in the level header, origin, copy and edit of a level („Mehr“ (⋯), more). Both open a small panel that must close when the learner is done with it, by keyboard as well as by pointer, and must not stay open over the next page.

## Decision
- **Disclosure pattern.** `MainNav` (`src/ui/MainNav.tsx`) and `LevelMoreMenu` (`src/ui/learn/LevelMoreMenu.tsx`) are a button with `aria-expanded` and `aria-controls` and a plain panel (`hidden` while closed): a `nav` with the list of links, and a `role="group"` with the origin, one sentence and „Als eigenes Level kopieren“ or „Level bearbeiten“. They are not ARIA menus.
- **`useDismiss(open, close, container, trigger)`** (`src/ui/useDismiss.ts`) closes an open panel on Escape, giving the focus back to the trigger, and on a pointer press outside the container. It registers its listeners only while open.
- **Navigation.** `MainNav` remembers the `pageKey` (ADR-102) on which it was opened; on another page it is closed without an effect. A chosen link closes it. From 768 px the stylesheet hides the toggle and shows the links as a row, as before.

## Alternatives
- **`role="menu"` with `menuitem`s:** the ARIA menu pattern promises arrow-key navigation and application-like behaviour; the panels hold links and a sentence of text, which the disclosure pattern describes better.
- **`<details>` and `<summary>`:** does not close on a click outside or on a page change by itself, so the same code would be needed, and the open state would live in the DOM rather than in React.
- No other alternative was evaluated.

## Consequences
- One hook for both panels; a later popup uses the same pattern.
- The header of the level shows only „Level neu beginnen“ and „Mehr“; texts `level.more`, `level.builtInHint`, `level.customHint`, `app.menu`.

## Evidence
- `src/ui/quiet-chrome.test.tsx`: „Menü“ toggles the link panel and closes it on Escape and on a chosen link; „Mehr“ hides origin and copy of a built-in level until it is opened; a custom level offers „Level bearbeiten“.
- `e2e/levels.spec.ts` opens „Mehr“ to copy a built-in level.

## History
- 2026-11-28: written with PD-059 (prototype branch `proto/05-quiet-chrome`).
