# ADR-102: Learn flow after tester feedback – page kinds, scroll position, optional guides and demo, task on top

**Status:** Accepted (2026-11-26; tester feedback relayed by the project owner, who asked the coding agent to "make sensible decisions"; implements PD-035)  
**Applies to:** Panda Garden v1

## Context
A tester went through the learning path and reported, among other things (numbers of the feedback list):

- **#2** „Willkommen im Garten“: the field „Fertig“ is green but has no function. The introduction drew pictures of the controls as button look-alikes (`lesson-button-look`, the primary one filled green).
- **#3** The difference between introduction pages and tasks was not clear; the tester was confused at first.
- **#4** After a demo, „Jetzt selbst probieren“ (Now try it yourself) stands at the very top; otherwise the page continues at the bottom. The learner watches the world while the demo's test runs.
- **#5** Introductions should always allow trying it right away; demo and guide should always be optional. Guide levels (`guide.mode: 'tutorial'`) offered only „Los geht's mit der Anleitung“ (Let's go with the guide).
- **#8** Changing the page (for example to a task or an introduction) should always scroll to the top. Only the narrow view tabs did (`useScrollTopOnViewChange`, ADR-038).
- **#13** A level started with the guide cannot hide the guide, even if one wants to try alone; the guide is in the way on small screens (at least on a tablet). The step text at the control spanned the whole screen width below 1024 px.
- **#15** After a level with guide or demo the same level comes again; that feels like a repetition and should be optional and clearly communicated. The owner clarified that this means both „Nochmal allein versuchen“ (Try again alone, ADR-087) and building the level oneself after the demo.
- **#16** In the first tasks the task stands below the world, in later ones above it. It should always be on top. Narrow layouts showed only the panda's line above the world and the task below it (ADR-035, `ui-and-interactions.md`).
- **#21** When a bonus level branches off, the „next level“ dialog should suggest it and make clear what the main path is and that bonus levels are hard.

## Decision

### 1. Pictures of controls are pictures (#2)
- The figure `controls` of an introduction shows each control as a round icon tile (like the pictures of the garden's things) and its name as quoted text („Fertig – Panda hält an“), without frame, fill or button shape.
- The figure is a `<figure>` with the caption „So sehen die Knöpfe aus. Hier sind es nur Bilder.“ (This is what the buttons look like. Here they are only pictures.); it contains no button.

### 2. Page kinds are named (#3)
- An introduction carries the chip „Einführung“ (Introduction, book icon, blue like its book station) with the line „Lesen und ausprobieren – hier wird nichts geprüft.“ (Read and try out – nothing is checked here.).
- A level carries the chip „Aufgabe · Level n“ (Task · level n, flag icon, moss green); a bonus level „Knobel-Aufgabe · freiwillig und schwerer“ (Bonus task · optional and harder, puzzle icon); a custom level „Aufgabe · eigenes Level“ (Task · own level). The chip text carries the meaning; color only repeats it (PD-010).
- The path map has a key („Zeichenerklärung“, Legend) with the three kinds of station: book – introduction, numbered stone – level, dashed puzzle – bonus level. The map's intro text says that an introduction comes before new things and the level with the task after it.

### 3. A new page starts at the top (#8)
- `pageKey(route)` (`state/navigation.ts`) is the route without its view: `level/<id>`, `lesson/<id>`, `editLevel/<id>` or the area. `App` sets the document's scroll position to 0 whenever the page key changes.
- Views of the same page keep the position: table and graph of a level or the sandbox on wide screens are one page. Narrow layouts keep resetting on every view change (`useScrollTopOnViewChange`, ADR-038).

### 4. The task stands above the world on every screen (#16)
- The level stage is the same on all widths: task card (with the panda's line), start banner, in direct-control levels the help, then the world, then the end of a demo, then the summary.
- This reverses the narrow order of ADR-035 (panda's line above, task below the world). The world stays reachable on phones by scrolling; the task card is short, and the owner's rule "the task always on top" weighs more than the world in the first screen.

### 5. Guides and the demo are optional (#5, #13, #15b)
- **Introductions of guide levels** offer three ways like the others: „Erst zuschauen: Vorführung“, „Los geht's mit der Anleitung“ (primary, the level is built for it) and „Ich probiere es gleich selbst“. A note says that demo and guide are optional, that after the demo one builds the program oneself, and (guide levels) that the guide can be hidden and shown again in the level.
- **Hiding the guide:** the level session has `guideHidden` with `hideGuide()` and `showGuide()`. The card „Anleitung: Schritt für Schritt“ has „Anleitung ausblenden“ (Hide guide); while hidden, the level shows the usual „Hilfe“ with the extra button „Anleitung zeigen“ (Show guide), and „Ich komme gar nicht weiter“ still shows the next step. „Ich probiere es gleich selbst“ opens the level with the guide hidden; „Los geht's mit der Anleitung“ shows it. Like `helpOpen`, the flag lives only for the visit; opening a guide level directly shows the guide.
- Hiding or showing the guide is not help and is not counted (`strongHelp`, ADR-087).
- **Step text on tablets:** from 600 px viewport width the step text stands beside the control, at most 360 px wide, as on wide screens; only phones below 600 px keep the full-width bubble. On a portrait tablet the full-width bar covered the table one was working in.
- **The demo says what follows:** while it plays: „… Danach baust du dasselbe Programm selbst …“ (Afterwards you build the same program yourself); at the end: „Jetzt bist du dran: Bau dasselbe Programm selbst.“

### 6. The end of the demo appears where the learner watched (#4)
- The demo store has `finished` and `finish()`: set when the guide has no step left or `demoTick` reports `finished`. A finished demo stays on screen until the learner ends it.
- `DemoDone` stands below the world in the level stage: the done text and „Jetzt selbst probieren“, scrolled into view and focused once. On phones the button continues in the table. The demo card at the top then only says „Die Vorführung ist fertig. Unter dem Garten geht es für dich weiter.“ When the world is not on screen (a phone on another view), the card keeps the button as before.

### 7. The completion dialog: main path first, extras optional (#15a, #21)
- Order in „Super, geschafft!“: the primary „Weiter mit ‹next main level›“ (focused, ADR-085); if bonus levels branch off here, the label „Hauptweg“ (Main path) above it and below it a dashed box „Abzweigung zum Knobeln“ (Branch for puzzling) with „Hier zweigt ein Knobel-Level ab. Es ist freiwillig und schwerer als der Hauptweg …“ and one button per unsolved bonus level („Knobel-Level: ‹title›“); then „Nochmal allein versuchen“ (ADR-087), now labeled „Freiwillig“ (Optional) and with a quiet button; finally „Hier bleiben“.
- The summary below the world shows „Nochmal allein versuchen“ below its links as well.

## Alternatives
- **#2: keep the button look but grey it out:** rejected. A disabled-looking button still looks like a control that might work later.
- **#3: different background colors for the two pages only:** rejected as the sole signal (PD-010: never color alone) and because a tester does not learn what a color means; the named chip plus the map key do.
- **#8: scroll to top on every route change:** rejected. Switching between table and graph on wide screens would jump the page.
- **#8: let the browser restore scroll positions per history entry:** rejected. The tester asked for the top on every page change; hash routes keep the previous position anyway.
- **#16: keep the world in the first screen on phones and show the task in a collapsed area:** rejected. The tester's complaint was the inconsistent place; a collapsed task hides it again.
- **#13: hide the guide permanently per profile:** rejected. The guide is the core of a guide level; it should come back on the next visit unless the learner hides it again.
- **#13: remove the step text at the control on small screens:** rejected. PD-013 requires the text at the marked element; placing it beside the control fixes the covering.
- **#4: move the whole demo card below the world:** rejected. On wide screens the steps of the demo happen in the program column; the card belongs there while the demo builds.
- **#21: make the bonus level the primary button when it branches off:** rejected. The main path is the recommendation (ADR-035); bonus levels stay optional.

## Consequences
- New: `pageKey` (`state/navigation.ts`), `guideHidden`/`hideGuide`/`showGuide` (`state/level-session.ts`), `finished`/`finish` (`state/guide-demo.ts`), `ui/learn/DemoDone.tsx`, the chip `PageKind` in `LevelPage.tsx`, the map key in `LevelListPage.tsx`; texts `learn.kind.*`, `learn.legend.*`, `learn.completeDialog.mainPath`/`branchTitle`/`branchText`/`branchTextMany`, `learn.tryAlone.optional`, `lesson.figure.controlsCaption`/`controlName`, `lesson.optionalNote`/`optionalNoteTutorial`, `guide.hide`/`guide.show`, `demo.doneShort`; changed texts `learn.intro`, `learn.tryAlone.text`, `demo.note`, `demo.done`.
- Removed: the CSS `lesson-button-look`, the prop `withStory` of `TaskCard` and the export `PandaSays`.
- `TaskCard` is the same on all widths. `GuideHighlight` decides itself whether the text stands beside the control (wide screens or at least 600 px).

## Evidence
- Unit: `src/state/world-editor.test.ts` (`pageKey`), `src/state/level-help.test.ts` (hide and show the guide, not counted), `src/state/level-reset.test.ts` (a restart shows the guide again), `src/state/guide-demo.test.ts` (`finish`).
- E2E `e2e/learn-flow.spec.ts`: pictures of controls without buttons; page kinds and map key; top of the page after a station and after an introduction, position kept between table and graph on wide screens; task above the world in L10 and L04; guide level tried alone, guide hidden and shown, next step in „Hilfe“; step text beside the control from 600 px; completion dialog with main path, bonus branch and the main path first.
- E2E `e2e/tester-feedback.spec.ts` (demo end below the world, focused, in view) and `e2e/lessons.spec.ts` (try again alone is optional and below the way on).

## History
- Recorded 2026-11-26 for the tester feedback items #2, #3, #4, #5, #8, #13, #15, #16 and #21 (one round, one record for the learn flow as asked by the project owner; each section is one decision).
- Amends ADR-035 (narrow order of task and world; dialog offers bonus levels), ADR-041 (guide card can be hidden; step text beside the control from 600 px), ADR-046 (three ways also for guide levels), ADR-047 (guide levels fall back to „Hilfe“ while the guide is hidden), ADR-085 (dialog order), ADR-086 (demo end below the world) and ADR-087 (try again alone optional and below the way on).
