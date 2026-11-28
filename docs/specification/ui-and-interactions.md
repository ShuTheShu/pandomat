# UI and interaction specification

This document describes layouts, controls and interaction details. Decisions with real alternatives are in the ADRs (`docs/decisions/`); the sections below name the ADR a detail belongs to. German UI labels are quoted as they appear in the app, with an English gloss on first use.

## Information architecture

Navigation: **„Lernen“** (Learn – built-in and custom levels), **„Lernbuch“** (Learning book – all introductions, ADR-088), **„Sandbox“** (free world + automaton), **„Level erstellen“** (Create level – for everyone), **„Projekte“** (Projects), **„Einstellungen und Hilfe“** (Settings and help). The main navigation has seven entries since ADR-048; below 768 px it waits behind a button „Menü“ (Menu) that opens the links as a list of tiles and closes on Escape, a click beside it, a chosen link or a page change (PD-059, ADR-122). In learn mode, world, graphical automaton, transition table and simulation & debugger are clearly reachable views. No Blockly mode.

The start page begins with the small garden, the name and **„Weiterspielen: Level n „‹Titel›““** (Continue playing) – „Los geht's: …“ (Let's go) before any progress, „Alles geschafft! Zum Lernpfad“ (All done! To the learning path) after the main path – with the chapter below it and, before an unread introduction, „Zuerst kommt eine kurze Einführung.“ (PD-058, ADR-121); then the cards „Lernen“ and „Sandbox“. Below them (a card across both columns) and in „Einstellungen und Hilfe“ stands **„Dein Panda“** (Your panda, PD-042): the outfits „Klassisch“, „Ninja“, „Karate“ and „Panda-Mädchen“ as a radio group of pictures; the choice belongs to the active profile and changes the panda in the garden, on the path map, on the task card and in the introductions.

## Desktop (wide)

Top bar: project/level, actions save/import/export/help. Left: project/level navigation and, if needed, the object palette. Middle: game world with zoom/pan options. Right: graph editor; below it or switchable, the transition table. Bottom: the debugger as a dock sticking to the bottom edge, one row with transport controls, the verdict or run status and the step; field, state, rule, sensors, actions and history behind „Mehr“ (More) (ADR-080, ADR-117); world, automaton and debugger can be operated at the same time without scrolling. The mouse wheel scrolls the page also over world and graph; zoom with Ctrl/⌘ + mouse wheel, pinch or buttons (ADR-038). The split may change, but no essential function may be hidden behind hover.

## Tablet

Landscape: world on the left, automaton editor on the right, debugger as a collapsible area. Portrait: clear tabs and split panels where the width allows. Touch gestures must not collide with scrolling or drag and drop; one finger scrolls the page over world and diagram, two fingers pan and zoom (ADR-038). Changing orientation must not lose data.

## Phone

World, program and debugger are separate main views; **transition table first**. The state graph is reachable with pinch zoom and pan, but fine edge manipulation is never required. Dialogs and inputs must stay usable with the on-screen keyboard. The 20×20 field can be scaled and moved; zoom reset and fit-to-view via explicit controls. Touch targets are large enough according to accessible mobile principles (at least 44 × 44 CSS pixels, PD-010).

## Layout breakpoints

- **Sandbox (ADR-030):** from 1024 px width, world and debugger are on the left and the program with the tabs „Tabelle“ (Table) and „Graph“ on the right. Below that (phone, tablet portrait) every view – world, table, graph, debugger – is a page of its own with tab navigation; `#/sandbox` opens the table (ADR-010).
- **Learn mode (ADR-031, ADR-034, ADR-035):** from 1024 px, task, world, debugger and direct control are on the left, the program on the right. Narrower devices have the tabs „Aufgabe“ (Task), „Tabelle“, „Graph“ and „Debugger“; `#/learn/<id>` opens „Aufgabe“. Since ADR-034 „Aufgabe“ also shows the world, and the former tab „Welt“ (World) is gone. Since ADR-102 the task card (with the panda's sentence) stands above the world on every width and in every level, also in direct-control levels; until then narrow screens showed only the panda's sentence above the world and the task below it. On phones status and „Kopieren“ (Copy) share one row.
- **One screen per level (PD-057):** from 1024 px the world takes only the height left on the screen, at most half of it and 544 px, never less than 288 px (less for a flat bed that needs less at full cell size), so task, world, the test bar right below it and the dock fit together (`useFitWorldHeight`, ADR-120). Direct-control levels put task and „Hilfe“ in the left column and the world with the steering buttons in the right one. „Was passiert?“ levels show the card „Deine Vorhersage“ in the program column below the given program, beside the world.
- **Level header (PD-059):** „Level neu beginnen“ (Restart level) and „Mehr“ (⋯, More). „Mehr“ opens the origin („Eingebautes Level (schreibgeschützt)“ or „Eigenes Level“), one sentence about it and „Als eigenes Level kopieren“ or „Level bearbeiten“ (Edit level); Escape or a click beside it closes it (ADR-122).
- **Scroll position (ADR-102):** a new page – another level, an introduction, the map, another area – starts at the top (`pageKey`). Switching between views of the same page (table and graph on wide screens) keeps the position.
- **Narrow debugger view (ADR-080):** a smaller world, below it the dock, below that the transition table of the same program. When the view changes, the page starts at the top.
- Header, navigation (on phones behind „Menü“, PD-059) and level header are compact (ADR-034); on phones name, save status and „Menü“ share one row. Under sticky tabs `scroll-padding-top` keeps focused elements visible; `scroll-padding-bottom: var(--dock-height)` does the same for the debugger dock (WCAG 2.4.11).

## World view

- **Sprite sizes** as a fraction of the cell edge T (ADR-029): panda 0.74 · blossom 0.38 · rock 0.66 · bonsai 0.80 – all within the style guide, checked in `src/render/layout.test.ts`.
- **Covered blossoms** (overlay, unchanged size): under the panda bottom right (0.74 T | 0.74 T), under the bonsai at the pot rim bottom left (0.25 T | 0.76 T).
- **Edge strip** explaining the torus: ADR-050.
- **Camera:** zoom 0.05–4. Zoom with Ctrl/⌘ + mouse wheel, pinch or the magnifier buttons (ADR-038; until then the plain wheel zoomed, ADR-029). Pan with the tool „Verschieben“ (Move), the middle mouse button or two fingers. „Gesamtansicht“ (Fit to view) shows world and edge strip.
- **Animations** (pure, tested function, ADR-068): walking – step change, hop, sway; pushing – leaning against the bonsai, mirrored for west; picking up/placing – bending, the blossom keeps its size; turning – a small hop. After a normal halt the panda jumps twice for joy – in a level only when the garden passes; when it missed the goal the panda is sad instead, from the moment the result is shown until the next run (sad pose and a rain cloud, PD-056, ADR-119). With reduced motion animations are omitted; the sad pose is a still picture and stays.
- **Reactions and trail** (ADR-077): a star with "!" above the panda on an error, a "Zz" bubble at the step limit, a grey rain cloud with two drops above the sad panda (PD-056), all drawn statically; paw prints on the cells the panda left, at most 300, older ones fade.
- In introductions the world area is lower (20 rem) and has no object list (ADR-090).
- **Pictures of controls in introductions (ADR-102):** a round icon tile and the quoted name, inside a figure captioned „So sehen die Knöpfe aus. Hier sind es nur Bilder.“; never a button shape or a filled button color.
- **Facing directions in texts (PD-036):** the panda's facing is named as seen on the screen – „nach oben“ (up), „nach rechts“ (right), „nach unten“ (down), „nach links“ (left) – never as a compass point. Where a facing is chosen, an arrow stands next to it. Turns („Links drehen“, „Rechts drehen“) and the side sensors („Felsen links“, „Felsen rechts“) stay relative to the panda; lessons and glossary say so explicitly („zu seiner linken Seite“ – to its left side).

## World editor

- New worlds are 8 × 8; the panda stands in the middle and faces south (ADR-029).
- A drag gesture is **one** undo step (multiple placement).
- Rejected edits show the diagnostic and change nothing.
- Shrinking a world: ADR-051.
- „Reset“ (requirements §C) is fulfilled in v1 by „Neuer Garten …“ (New garden …) plus undo; resetting to a *saved* state was planned to follow with persistence (M6).
- Tools include „Goldener Bambus“ (Golden bamboo, ADR-082).
- **Keyboard and text alternative (PD-010):** the game world is focusable. Arrow keys move the marker (with torus wrap-around), Enter or Space apply the tool, `+`, `-` and `0` zoom, Ctrl+Z and Ctrl+Y undo and redo. A live region describes the marked cell; a complete object list („Objekte im Garten“) is read by screen readers and not shown (PD-062). On phones the tools are icon buttons whose names remain for screen readers and as tooltips.
- **Toolbar (PD-062):** the seven tools are one row of pictures with captions; then „Panda links drehen“ and „Panda rechts drehen“ (Turn the panda left/right; icons only on phones, with a small panda face), „Rückgängig“ and „Wiederholen“ (Undo, Redo) as icon buttons with tooltips, and the group „Garten“ with „Raster anzeigen“ (Show grid), „Größe ändern …“ (Change size …), „Neuer Garten …“ (New garden …), „Garten exportieren“ and „Garten importieren“ (Export/Import garden), always visible. There is no menu „Garten ⋯“ and there are no starter gardens. The same toolbar edits test worlds in the level editor.

## Program editor (table and graph)

- **New elements (ADR-030):** states are called „Zustand N“ (State N) with the IDs `s1, s2, …`; rules have the IDs `t1, t2, …`. IDs never appear in the UI; rules are called „Regel N in „Zustand““ (Rule N in „state“). Every state has exactly one rule per case of its sensors (PD-046, ADR-112): a new program and every new state come with one rule without action that leads to „Stopp“; selecting a sensor splits the rules, removing one merges them, „egal“ (any) takes over cases. Rules are not added or deleted by hand; „Regel … hinzufügen“ (add rule) appears only for cases an older file left open, and such a rule also leads to „Stopp“. The last state cannot be deleted (editor code `CANNOT_REMOVE_LAST_STATE`).
- **Adding states (ADR-045):** in the table „Zustand hinzufügen“ (Add state) sits below the last state; in the graph it stays in the toolbar. The target-state selection (and the cells of the acceptor table) offers „+ Neuer Zustand“ (+ New state); the commands `setTargetToNewState` and `setSymbolTargetToNewState` create the state and set it as the target in one undo step.
- **Actions (ADR-091, ADR-103):** table and the graph's detail panel edit the rule's action sequence: one tile per action with its symbol and a short word, left to right in execution order (PD-050, ADR-115); an empty rule shows only the tile „+ Aktion“; the text „keine Aktion“ (no action) is visually hidden for screen readers (PD-054). Tapping a tile chooses it; below the tiles „nach links“ (to the left), „nach rechts“ (to the right), „ändern“ (change, opens the action buttons) and „entfernen“ (remove) act on it with one click, and the tiles slide to their new place (not with reduced motion). After the last tile a dashed tile „+ Aktion“ (+ action; the same for an empty rule and for every further action, owner feedback 2026-11-28) opens a group of action tiles below („Vorwärts“ … „Pflanzen“ and „Fertig“ – Done); every tap appends that action, also the same one again, and the group stays open until „Fertig“. The first action is added exactly like every further one (tester feedback 2026-11-27, #5); the buttons show the same icons as the steering buttons of the direct-control levels. In the table every rule is one row: conditions, tiles with „+ Aktion“ and the next state („Folgezustand“) stand on its first line; what a tile or „+ Aktion“ opens appears below the tiles in the same cell. Up to 600 px width every rule has a second row instead of the column „Folgezustand“: „→ weiter mit ‹Folgezustand›“ (→ continue with) with the select, spanning the whole table (PD-053, ADR-118). In levels with one action per rule the add button is hidden; a longer rule shows „Diese Regel hat N Aktionen. Hier ist nur eine Aktion pro Regel erlaubt.“ (This rule has N actions. Only one action per rule is allowed here.) and the button „In Einzelschritte aufteilen“ (Split into single steps) in that row. Graph edges show the rule as chips: per sensor of the state its name with „ja“ (green, tick), „nein“ (red, cross) or „egal“ (dashed), or a pale „immer“ (always) without sensors; below them the action tiles as in the table, without an arrow and without a chip for an empty rule; screen readers read the rule as a sentence (PD-061, ADR-124). Acceptor edges keep text labels. Each tile has its own `data-guide` key `action-<state>-<rule>-<index>`; the key of the next free position marks „+ Aktion“.
- **Sensors:** the selection is visibly labeled „Sensoren“ (Sensors) and shows only the sensors offered so far (ADR-045); explanations live in the help, not in the table (ADR-047). While „Auf Bambus“ (On blossom) is selected, the chip „Bambus?“ is locked, and vice versa. Below the chips stands „„Auf Bambus“ oder „Bambus?“: Ein Zustand nimmt nur einen von beiden.“ (… or …: a state takes only one of them); the locked chip tells screen readers „Nicht zusammen mit „…“ wählbar.“ (Cannot be selected together with „…“, ADR-092).
- **Acceptor table:** one card per state instead of a wide matrix, so one does not have to scroll sideways (owner feedback on „Das erste Zeichen“ – The first symbol, ADR-040).
- **Graph (ADR-030):** React Flow (MIT) with visible attribution, without Pro features. The view fits its measured content (states, lines and labels) once the nodes are measured, when the number of nodes changes and when the canvas changes size, with a zoom between 65 % and 160 %; a larger diagram starts at its top left corner. „Ganzes Diagramm zeigen“ (Show the whole diagram) at the bottom left shows everything (PD-061, ADR-125). Deleting only via buttons; React Flow's Delete key is disabled to avoid accidental deletion. Dragging a handle onto another state redirects the first rule of the state that does nothing yet (no action, „Stopp“) to that state; if every rule already does something, the editor refuses with `ALL_CASES_HAVE_RULES` (PD-046). A detail panel uses the same controls as the table. Layout: ADR-039; edges: ADR-070; labels that avoid each other: ADR-124.
- **Markers only with text or line style (PD-010):** „→ Start“, „▶ aktiv“ (active), „▶ zuletzt ausgeführt“ (last executed), „⚠ Fehler“ (error, plus a dashed line), „! Warnung“ (warning). The run status is written out, e.g. „Normal beendet – Stopp erreicht“ (Ended normally – stop reached) or „Schrittlimit erreicht – kein normales Ende“ (Step limit reached – no normal end).
- **Program help in the sandbox (ADR-047):** the opened help has a close button with an X at the top right („Hilfe zuklappen“ – Collapse help, 44 × 44 px). It sits next to the heading (`summary`), not inside it, so there are no nested controls. The open state is controlled by React and synchronized with the `details` element via `onToggle`.

## Simulation and debugger

- A single step while a run is running pauses it (ADR-030).
- The sandbox step limit (default 10 000) can be set before the start.
- A history slider (behind „Mehr“) jumps to every recorded step (`jumpTo`). Back on the last step of a finished run, the debugger shows how the run ended (normal end, error or step limit, with the message) and offers no further step (`Run.end`, `diagnostics-and-run-status.md` §7).
- **Speeds:** „langsam / normal / schnell / sehr schnell“ (slow / normal / fast / very fast) = 1000 / 500 / 200 / 60 ms per action; „maximal“ (maximum) = up to 500 steps per 16 ms without animation. A step with n actions plays them one after another and takes n intervals (ADR-103); each action's animation lasts 80 % of its interval. A step without an action takes no time, and the first step follows „Start“ at once; the paw trail grows with each move (ADR-108). With `prefers-reduced-motion` or „Bewegung reduzieren“ nothing glides: the actions of a step appear one by one as still pictures. „Einzelschritt“ (Single step) still executes one whole step, played the same way. The result banner of a test waits until the last step has been played.
- **Program changed during a run (ADR-103):** the debugger resets by itself; the world shows the start again, the test bar below the world shows „… testen“ (test …), and the debugger says „Programm oder Garten geändert: Der Debugger fängt wieder von vorn an.“ until the next run. Moving states in the graph is no change. This replaces the former „Veraltet“ (stale) run of ADR-043.
- **Debugger dock:** ADR-080. One row: transport controls, a status pill with the step („Schritt n“), speed and step limit (sandbox) and „Mehr“/„Weniger“ (More/Less). In a level, once the run of the shown world has ended, the pill states the level's verdict on it – „✓ Geschafft“, „✗ Ziel nicht erreicht“, „✗ Zu viele Schritte“, „✗ Fehler: ‹Problem›“, for words „✓ Urteil stimmt“ / „✗ Urteil stimmt nicht“ – and the run error stands only in the result box (behind „Mehr“ in the dock); the sandbox shows the run status and keeps the run error in the dock (PD-052, ADR-117).

## Learn mode

- Level worlds are read-only in learn mode; the step limit comes fixed from the selected test world (ADR-031).
- **Test worlds** are compact tabs following WAI-ARIA (arrow keys) with a status symbol: ✓ passed, ✗ not passed, ○ open (ADR-034). The world of the selected test world stands directly below the task.
- „‹Garten› debuggen“ (Debug ‹garden›) selects the test world, resets the simulation and, on narrow devices, switches to the debugger.
- **Result** as a large banner with symbol, title and text, after the animation of the last step; after a run it scrolls into view above the dock (ADR-117). Missed goals appear only on failure, together with „‹Garten› debuggen“ (resets). When the chosen world passes but another one fails, the banner is red with a cross and says „Noch nicht ganz!“ (PD-064). A completion panel leads to the next level; the dialog „Super, geschafft!“ (Great, done!) is ADR-085: since ADR-126 a non-modal panel beside the world (a bar at the bottom below 1024 px), opened after the last step's animation and 600 ms (at once with reduced motion), with the happy panda in the outfit, flying bamboo leaves (not with reduced motion) and „n von m Leveln geschafft“ (n of m levels done) with a path bar; Escape closes it like „Hier bleiben“. When it opens, focus goes explicitly to „Weiter mit …“ (Continue with …) or, without a next level, to the level list, never to „Nochmal allein versuchen“ (Try again alone), which would clear the program.
- **Result texts (ADR-077):**

  | Result | Title | Text |
  |---|---|---|
  | Error | „Autsch!“ (Ouch!) | the concrete cause (e.g. rock in the way) and a pointer to "debug" |
  | Step limit | „Puh, das dauert zu lange!“ (Phew, this takes too long!) | „schläft vor Müdigkeit ein“ (falls asleep from tiredness) and the question about the rule to the stop state |
  | Goal missed | „Fast!“ (Almost!) | as before |
  | Passed | „Bestanden!“ (Passed!) | steps; „Auch alle anderen Gärten klappen.“ when the other worlds pass too (PD-051) |
  | Passed, another world fails | „Noch nicht ganz!“ (Not quite yet!), red | „Aber „‹Garten›“ klappt noch nicht.“ and „„‹Garten›“ ansehen“ (PD-064) |

- **Goals and errors in words (PD-055):** unmet position goals of one type (and bamboo kind) share one line with their visible cells – „Noch nicht geschafft: Auf 2 Feldern fehlt noch Bambus: (1 | 1), (2 | 1).“, „Noch nicht geschafft: Der Panda soll auf Feld (2 | 1) stehen.“; a single goal of its type reads „Auf Feld (3 | 2) soll Bambus wachsen.“. The garden shows no goal markers. A failed action is phrased relative to the panda („Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.“) after the place of the step (PD-049); its cell („(Feld 2 | 1)“) is visually hidden. The same texts appear in „Warum klappt es nicht?“, „Erkläre den Fehler“ and direct control.

- **„Was passiert?“ (ADR-104):** one card „Deine Vorhersage“ (Your prediction) lists every question with a number badge; the question being worked on has a frame and its world is shown. „Prüfen“ (Check) is enabled once every question has an answer and checks all of them; „Noch N Fragen ohne Antwort.“ (N questions without an answer yet) explains a disabled „Prüfen“. Results per question are „Richtig!“ or „Noch nicht richtig.“ with a symbol, plus a summary in a live region; the right answer is not shown on the card. A cell question has no inputs of its own: the learner taps the cell on the world (marked with a filled, framed cell under the objects); „Tippe auf ein Feld. Das ist deine Antwort auf Frage N.“ above the world names the question, and „Feld im Garten wählen“ moves the focus to the world for arrow keys and Enter. „Ich weiß es nicht – zeig es mir“ disappears once the run is unlocked; then the test bar offers „Lauf ansehen“ (Watch the run).
- **Hints:** until ADR-047 a button „Tipp anzeigen (n Tipps verfügbar)“ (Show hint (n hints available)) with numbered hint boxes; since ADR-047 all help is in „Hilfe“ (Help).
- **Page kind (ADR-102):** the level header carries a chip „Aufgabe · Level n“ (flag icon), „Knobel-Aufgabe · freiwillig und schwerer“ (puzzle) or „Aufgabe · eigenes Level“; an introduction carries „Einführung“ (book icon) with „Lesen und ausprobieren – hier wird nichts geprüft.“
- **Completion dialog order (ADR-102):** „Weiter mit …“ (primary, labeled „Hauptweg“ when a bonus level branches off), the dashed box „Abzweigung zum Knobeln“ with one button „Knobel-Level: ‹Titel›“ per unsolved bonus level, the optional „Nochmal allein versuchen“ (label „Freiwillig“, quiet button), „Hier bleiben“. The summary shows „Nochmal allein versuchen“ below its links too.
- **Guide levels (ADR-102):** the card „Anleitung: Schritt für Schritt“ has „Anleitung ausblenden“ (Hide guide); while hidden, the help row shows „Anleitung zeigen“ (Show guide) next to „Hilfe“. The step text at the control stands beside it from 600 px viewport width (at most 360 px wide) and spans the screen only on phones.
- **Slim guide bar (PD-060, ADR-123):** while a guide runs (a guide level, or „Ich komme gar nicht weiter“ with a guide) the card is a slim bar with „Hilfe ▾“ and an X („Anleitung ausblenden“ in guide levels). The bubble at the control carries „Schritt n von m“, the step and its buttons; without the control on the page they stand in the bar. „Hilfe ▾“ opens the full card, „Kleiner ▴“ (Smaller) folds it; every visit starts folded. The line „Der gelbe Rahmen zeigt, wo du klickst. Der blaue Kasten sagt, was du tust.“ appears once per profile. Below 1024 px the opened help of a level with a guide is a sheet from the bottom; Escape folds it.
- **End of the demo (ADR-102):** below the world, a card with „Fertig! … Bau dasselbe Programm selbst.“ and „Jetzt selbst probieren“ (scrolled into view and focused once; on phones it continues in the table). The demo card at the top then says only „Die Vorführung ist fertig. Unter dem Garten geht es für dich weiter.“
- The save status in the header stays in one line of fixed height; a changing text must not shift the layout (on phones taps otherwise hit other controls, ADR-062). Since PD-059 it is a cloud icon (with a tick when saved) whose text is the tooltip and is read by screen readers; only problems („Speichern fehlgeschlagen“, „Schreibgeschützt“, „Nicht gespeichert“) are shown as words.
- **Backup notice (PD-059):** „Deine Arbeit wird automatisch in diesem Browser gespeichert …“ appears only under „Einstellungen und Hilfe“ and „Projekte“ (on the settings page without the link to itself); the warnings for read-only or unavailable storage stay on every page.

## Level editor

- `#/create` and `#/create/<id>` are reachable without an account (ADR-016). Built-in levels open there only a notice with „Als eigenes Level kopieren“ (Copy as own level).
- Test worlds are edited with the same world editor as in the sandbox, each with its own undo history.
- The criterion „Programm endet normal“ (Program ends normally) is fixed and cannot be removed. The main world is always required and cannot be deleted. New test worlds are called „Testgarten N“ (Test garden N) and are 8 × 8; the first one is the „Hauptgarten“ (main garden).
- Fields „Lösungsweg“ (Solution path) for direct-control levels and „Satz des Pandas“ (Panda's sentence) (ADR-072, ADR-074); acceptor mode as in ADR-083.
- Program levels have the checkbox „Nur eine Aktion pro Regel (Aktionsfolgen werden zu Zustandsketten)“ (Only one action per rule (action sequences become chains of states)); it sets `maxActionsPerRule: 1` (ADR-091).
- Program levels also have „Sensoren in diesem Level (ohne Haken bietet das Level den Sensor nicht an)“ (Sensors in this level (without a check the level does not offer the sensor)): one checkbox per sensor, all checked for a new level; it sets `allowedSensors` (ADR-105). In the level the sensor picker then leaves the unchecked sensors out; a sensor a state already selects stays, with the error `SENSOR_NOT_AVAILABLE`.
- A test world editor is created again when the level holds a world it did not write itself (after „Frühere Version wiederherstellen“ (Restore earlier version), an import that replaced the level, a mode switch, or deleting and re-adding a test world), so it never shows or writes back an outdated world.

## Error screens (ADR-093)

- An error while rendering a page shows „Hoppla, hier ist etwas schiefgegangen“ (Oops, something went wrong) in place of the page; header and navigation stay usable. Buttons: „Zur Startseite“ (To the start page), „Seite neu laden“ (Reload page) and „Backup exportieren“ (Export backup); „Technische Angaben“ (Technical details) shows the message. Navigating to another page clears the error.
- If the start-up itself fails, a screen says that Pandomat could not start and offers only „Seite neu laden“.

## Learning path map

Computed from `learn-path.json` (ADR-071); book stations: ADR-048. Garden-path styling (ADR-071):
- **Path:** gravel path with border and stepping stones. Walked sections – those whose start station is completed – turn green with blossom stones. Bonus branches are narrow trails.
- **Stations:** round stepping stones; completed stations are moss green with a check mark.
- **Titles** stand on a light sign so the path does not cross them.
- **Next station:** the panda waits there (`suggestion`, ADR-121). When the map opens it scrolls that station to the centre (jumps with reduced motion; not before any progress); while it is out of sight, a floating button „Zu meinem Panda“ (To my panda) at the bottom right, with an arrow up or down, scrolls back and focuses it (PD-058).
- **Key (ADR-102):** above the map a list „Zeichenerklärung“ (Legend) explains the book station (introduction: read and try, nothing is checked), the numbered stone (level: solve a task and have it checked) and the dashed puzzle (bonus level: optional and harder).
- **Decoration:** lawn background. Plants (bush, flower, bamboo) stand deterministically only on free cells of the side lane. They are `aria-hidden`; the semantics stay an ordered list of links.

## UI state model

- Editor changes and autosave work only on validatable model data.
- An active simulation uses an immutable world/automaton snapshot; editing actions end or invalidate the run transparently (ADR-053).
- Switching between test worlds does not discard the program but starts a new world snapshot.
- Results of all worlds show status and a „Debuggen“ (Debug) entry. No hidden tests in v1.
- When the chosen test world passes, the other worlds are checked at once (PD-051, ADR-116): the result says „Auch alle anderen Gärten klappen.“ or names the first one that fails, with a button „„‹Garten›“ ansehen“ (look at ‹garden›). There is no „Alle Gärten testen“ (Test all gardens) button. A level with a single test world is completed by passing it (tester feedback #14; the first levels of the path have one world until the tutorial „Anleitung: Bis zum Felsen“ introduces test worlds).
- Error status is separate from manual stop and normal program end.
- Undo/redo in the editor is separate from backward debugging.

## Basic interaction flows

1. Start a level → look at the world → open the graphical automaton or the table → choose sensors per state → edit transitions → test run → world debugger → several test worlds → save success locally.
2. Sandbox → edit the world → create an automaton → pause/single step/backward → save the project locally/export it.
3. Create a level → design the world → define task/success criteria → add further test worlds → try with the same automaton solution → save/export → come back without a role check.
4. Open a bundled level → „Als eigenes Level kopieren“ → the original stays unchanged.

## Style, animation and binding rules

Soft flat / storybook UI with clear contrast, central design tokens and own assets. The active transition is marked **not only by color**. German error messages explain the affected action and coordinates; in levels a failed action is told relative to the panda and the coordinates are read only by screen readers (PD-055). Movements and turns may be animated smoothly, but steps are logically discrete. Blossoms always keep the same size; the panda's south sprite has recognizable eyes. See [`../design/visual-guidelines.md`](../design/visual-guidelines.md).

## Accessibility

Keyboard operation of all table actions and contextual inputs. Graph alternatives via the table. Visible focus indicators, good contrast, reduced animation, screen-reader texts for world coordinates and status, no pure red/green as status distinction. Full use of the app without precise drag gestures, thanks to buttons and table operation.
