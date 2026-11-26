# Release notes

The app is in German. UI labels are quoted exactly as they appear in the app, with an English translation in parentheses on first use.

## Unreleased

### Programming
- **Several actions in one rule** (PD-011, ADR-091): a rule can again do up to 20 actions in a row; together they count as one step. In the table and in the graph's detail panel every action has its own choice, and an empty choice after them adds the next one („+ weitere Aktion“ (+ another action)); „– entfernen –“ (– remove –) takes one out. Programs get shorter: „Kehrtwende“ (U-turn) now needs one state instead of five, „Um den Felsen herum“ (Around the rock) one instead of eight.
- **„Auf Blüte“ (On blossom) and „Blüte?“ (Blossom?) exclude each other** (PD-033, ADR-092): both ask about the blossom under the panda, so a state uses only one of them. The other one is locked, with a short note. Before, a state with both could be saved, but was moved to the quarantine on the next start.

### Learning
- **New chapter 8 „Eine Aktion pro Regel“ (One action per rule)** (PD-032) before „Wörter und Sprachen“ (Words and languages): „Kehrtwende“, „Blütenreihe“ (Row of blossoms), „Hin und her“ (Back and forth) and, as a puzzle, „Um den Felsen herum“ again, but each rule may do only one action. The introduction „Ein Schritt, eine Aktion“ (One step, one action) shows how „In Einzelschritte aufteilen“ (Split into single steps) turns an action sequence into a chain of states, and that both kinds of automata are equally powerful. New glossary terms „Eine Aktion pro Regel“ and „Gleich mächtig“ (Equally powerful).
- **New kinds of tasks** (PD-034): „Was passiert?“ (What happens?) asks what a given program will do before it runs – where the panda ends, where it faces, whether it stops at all, the state after a step or the number of steps; „Ja oder Nein? Von Hand“ (Yes or no? By hand) judges words without an automaton. „Das Loch in der Reihe“ (The hole in the row) and „Die verflixte dritte Blüte“ (The tricky third blossom) give a program with a bug to find. „Ergänze: Bonsai suchen“ (Complete: find the bonsai) gives half a program with a locked state. „Spiegelbild“ (Mirror image), „Kehrtwende in Einzelschritten“ (U-turn in single steps) and „Ungerade viele Blüten“ (An odd number of blossoms) build on the learner's program of an earlier level; in „Kehrtwende in Einzelschritten“ the chain is built by hand. The puzzle „Gleich oder verschieden?“ (Same or different?) compares two acceptors. Each new kind of task has an introduction; new glossary terms „Vorhersage“ (Prediction), „Endlosschleife“ (Infinite loop), „Fehler im Programm“ (Bug in the program), „gesperrt“ (locked) and „gleichwertig“ (equivalent).
- **How the new tasks work:** a question card above the world, with „Prüfen“ (Check) only after an answer and „Ich weiß es nicht – zeig es mir“ (I don't know – show me); end cells by „Spalte“/„Zeile“ (column/row) or a tap on the world. Given programs are read-only; locked parts show a lock and „gesperrt“ (locked); changed cells get a „geändert“ (changed) badge. „Baue weiter“ (Build on it) levels say where the program came from and offer „Mit dem Beispielprogramm neu beginnen“ (Restart with the example program). An icon on the path map names the kind of task. „Hört nie auf“ (never stops) is only accepted when the run provably repeats (ADR-098).
- The learning path now has **63 levels in 10 chapters** and 36 introductions (before the task types: 53 levels, 30 introductions). „Spiegelbild“ and „Kehrtwende in Einzelschritten“ have a new revision and difficulty 2 instead of 3. The guide level „Anleitung: Zwei Schritte“ (Guide: Two steps) builds one rule with two actions; adding and renaming states is now introduced with the change of state in „Anleitung: Erst Blüte, dann Felsen“ (Guide: First blossom, then rock).
- Difficulties follow the scale again (ADR-074): „Bonsai schieben“ (Pushing a bonsai) 1, „Kehrtwende“ 2, „Blütenreihe“ 1, „Einmal rundherum“ (Once around) 4, „Nur die weißen“ (Only the white ones) 2.
- The first program introduction and the help text name the „Hilfe“ (Help) button instead of the former „Was muss ich jetzt tun?“; guide tips no longer say the guide is at the top.
- **Completion dialog:** „Weiter mit …“ (Continue with …) has the focus, so pressing Enter no longer triggers „Nochmal allein versuchen“ (Try again alone), which clears the program.

### Creating levels
- **„Art der Aufgabe“ (Kind of task)** (PD-034): own levels can be predict, find-the-bug, complete, build-on-it and comparison levels. Given programs are taken over from saved projects; allowed changes, locked states, „Höchstens so viele Zustände“ (At most this many states) and „„In Einzelschritte aufteilen“ anbieten“ (Offer „Split into single steps“) are options; questions and comparisons show their computed answer live. New optional fields `task`, `start`, `locks`, `maxStates` and `offerSplit` in level files and `start`, `answers` in projects (schema version 1).
- **„Nur eine Aktion pro Regel (Aktionsfolgen werden zu Zustandsketten)“** (Only one action per rule (action sequences become chains of states)): a checkbox for program levels. The rule travels with the level file (new optional field `maxActionsPerRule`, schema version 1).
- **Bug fixed:** after „Frühere Version wiederherstellen“ (Restore earlier version), an import that replaced the level, a change of the solution type, or deleting and re-adding a test world, the test world editor could show the old world and write it back on the next edit.

### Debugger
- In „Was passiert?“ (What happens?) levels the debugger appears only after an answer or „Ich weiß es nicht – zeig es mir“ (I don't know – show me).
- **Bug fixed:** going back in the history to the last step of a finished run showed it as paused and offered „Einzelschritt“ (Single step) and „Start“; that caused errors after the stop, an extra step beyond the step limit, and lost the error message or verdict. The end of the run is now shown again as it was.

### Storage and safety
- **Rescue screen instead of a blank page** (ADR-093): if a page fails, „Hoppla, hier ist etwas schiefgegangen“ (Oops, something went wrong) appears with „Zur Startseite“ (To the start page), „Seite neu laden“ (Reload page) and „Backup exportieren“ (Export backup). If the app cannot start, a screen offers reloading.
- **Backup import never swaps a level program silently:** a program for a level that already has one in this profile is marked; „Vorhandenes behalten“ (Keep existing) is preselected, „Vorhandenes ersetzen“ (Replace existing) swaps it. Before, a backup from another device replaced the learner's program by default.
- **Bug fixed:** a level with the id `constructor` (or another name of a built-in JavaScript object property) made „Lernen“ and „Level erstellen“ blank and could not be deleted. Such files are now rejected on import, and stored records are moved to the quarantine (ADR-095).
- **Hosting under any path** (ADR-094): the build uses relative paths, so it also runs below a sub-path such as `/panda-garden/` (checked by serving `dist/` there). Before, such a page stayed blank.

## After 1.0.0-rc.1 – Detailed introductions (2026-11-26)

- **Willkommen im Garten (Welcome to the garden)** (PD-019, ADR-049): the first introduction presents the panda, the garden, blossoms, rocks and bonsais, and explains every button.
- **Mini worlds:** in the first introductions you steer the panda yourself in a small garden.
- **Actions one at a time:** the first level has only „Vorwärts“ (Forward) and „Blüte aufheben“ (Pick up blossom). Putting down and turning are added later.
- **Every introduction motivates:** all introductions now have their own texts, not just terms.

## After 1.0.0-rc.1 – Learning book (2026-11-26)

- **Introductions on the path map** (PD-018, ADR-048): before every level with something new there is a book station. It turns blue once you have read it, and golden once all of its tasks are done. The level station leads straight into the level.
- **Learning book:** a new menu item shows all introductions for rereading. Below each introduction are its tasks with their status.
- **„Wie baue ich ein Programm?“ (How do I build a program?)** is now a question in „Hilfe“ (Help).
- **Trying again alone:** if you had a lot of help, the app suggests after solving that you try the level once more alone. The level stays solved.
- „Einführung starten“ (Start introduction) is now called „Rundgang: So funktioniert die Hilfe“ (Tour: How the help works).

## After 1.0.0-rc.1 – One help (2026-11-26)

- **One „Hilfe“ button** (PD-017, ADR-047) instead of „Tipp anzeigen“ (Show hint) and „Was muss ich jetzt tun?“ (What do I have to do now?). It asks what you need help with:
  - „Was muss ich nochmal tun?“ (What do I have to do again?) (the task in other words)
  - „Gib mir einen Tipp“ (Give me a hint)
  - „Ich komme gar nicht weiter“ (I'm completely stuck)
  - after a failure „Warum klappt es nicht?“ (Why doesn't it work?), after an error „Erkläre den Fehler“ (Explain the error)
- **Introduction:** at the end you choose between the demo, step by step with a guide, and trying it yourself right away.

## After 1.0.0-rc.1 – Introduction pages (2026-11-26)

- **Introduction before new levels** (PD-016, ADR-046): if a level brings new terms or controls, a separate page explains them beforehand. It contains examples to try out and small tasks „Probier es aus“ (Try it out). Then „Los geht's“ (Let's go) leads into the puzzle.
- **Newly introduced:** creating and renaming states, undo, the graph view, test worlds, „egal“ (any) and the debugger.
- **Step at the element:** in the demo, the guide and „Was muss ich jetzt tun?“, the yellow frame now says what to do instead of just „Hier!“ (Here!).

## After 1.0.0-rc.1 – Feedback from a test with a child (2026-11-26)

- **Sensors one at a time** (PD-015, ADR-045): the first program levels show no sensors. After that, each sensor is added in the level that introduces it under „Neu in diesem Level“ (New in this level).
- **Watching a demo:** where new terms come with a guide, the panda first builds and tests the program itself. Then you practice.
- **„Super, geschafft!“ (Great, you did it!):** after solving, a dialog leads straight to the next level.
- **Calmer help:** „Was muss ich jetzt tun?“ is a small button from the third program level on.
- **Table:** less text. „Zustand hinzufügen“ (Add state) is below the states, and for the next state there is „+ Neuer Zustand“ (+ New state).
- **Touch:** one finger on the world or the diagram scrolls the page; two fingers pan and zoom.

## After 1.0.0-rc.1 – Help while testing and restarting a level (2026-11-26)

- **Introduction:** in the first program level, „Was muss ich jetzt tun?“ opens by itself and explains itself; the separate introduction card is dropped (ADR-059).
- **Help while testing and debugging:** the help says what to do during a running, paused or failed test, and leads to „Einzelschritt“ (Single step) and „Alle Welten testen“ (Test all worlds).
- **Bug fixed:** if the program was changed during a test, an ineffective „Fortsetzen“ (Continue) was shown below the world. Now „… testen“ (Test …) appears again.
- **Restarting a level:** resets the program, results, hints, help and progress of a single level.
- **Bug fixed:** over `http` on the local network (for example `pnpm preview --host` on a tablet) the page stayed white, because `crypto.randomUUID` is missing there. IDs are now created without a secure context as well.
- **Program help** „So baust du ein Programm“ (How to build a program): now below the table and the graph, expanded only the first time, and with an X to collapse it (ADR-044).

## After 1.0.0-rc.1 – Profiles and starting over (2026-11-26)

- **Profiles** (PD-014, ADR-042): several children on one device, each with their own learning path, programs, projects and levels. The existing data forms the first profile „Mein Profil“ (My profile). Profiles have no password.
- **Resetting the learning path** in the settings: progress and level programs of the active profile are deleted; sandbox projects and custom levels are kept.

## After 1.0.0-rc.1 – Acceptors and guides (2026-11-26)

- **Acceptors, words and languages** (PD-012, ADR-040):
  - chapter 8 „Wörter und Sprachen“ (Words and languages) with 9 levels, chapter 9 „Bunte Beete“ (Colorful beds) with 5 levels
  - The panda reads a bed and says yes or no at the end.
  - Four help stages lead from „alles sichtbar“ (everything visible) to the classic DFA with a silent no.
  - New: example words, the word bar, „Eigenes Wort testen“ (Test your own word), „Mehr Hilfe anzeigen“ (Show more help) and „Fangzustand ergänzen“ (Add trap state).
  - The level editor and the sandbox support acceptors.
- **White blossoms and the sensor „Blüte?“ (Blossom?)** with the answers none, pink or white.
- **Step-by-step guides** (PD-013, ADR-041):
  - three guide levels that show every click, each followed by a similar task
  - „Was muss ich jetzt tun?“ in the first program levels
- Older files stay valid; new fields are optional (schema version 1).

## After 1.0.0-rc.1 – Feedback from the project owner (2026-11-26)

- **One action per rule** (PD-011, ADR-037): several actions in a row are built with several states. Older programs with several actions can still be opened; „In Einzelschritte aufteilen“ (Split into single steps) converts them with one click. *Reversed in „Unreleased“: rules may hold action sequences again; one action per rule is now a level rule (ADR-091).*
- **Unambiguous tasks:** all 32 levels checked. „Einmal rundherum“ (Once around) (new version) is now a corridor between rows of rocks with one blossom to collect; „Hin und her“ (Back and forth) (new version) has rock walls at the top and bottom; „Mehrere Blüten“ (Several blossoms) (new version) checks stopping in front of the rock; clearer texts in „Blüten pflanzen“ (Planting blossoms), „Eine Blüte vor dem Felsen“ (A blossom in front of the rock) and „Blüte zum Bonsai bringen“ (Bring a blossom to the bonsai).
- **The mouse wheel** scrolls the page also over the world and the state diagram; zoom with Ctrl (⌘) + mouse wheel, pinch or the magnifier buttons (ADR-038).
- **Debugger bar** at the bottom edge: world, program and debugger can be used at the same time; the program column follows the rule in use.
- **Learning path** as a garden path with stepping stones, sections already walked colored green, plants, and the panda at the next station.
- **Help „So baust du ein Programm“** and explanatory texts in the transition table.
- **Concept** for acceptors, words and languages: `docs/concepts/acceptors-and-languages.md` (document only, not implemented).

## 1.0.0-rc.1 – Web/PWA (2026-11-26)

First release candidate of the web version. Still missing until 1.0.0: ADR-036 and the final report (`docs/development/release-report-web.md`).

### Learning
- **32 built-in levels in 7 chapters**, as a garden path with optional puzzle branches. Difficulty 0 to 5: from direct control without a program up to mazes.
- Every level has:
  - a sentence from the panda
  - an exact task
  - graded hints
  - new technical terms with a child-friendly explanation („Neu: …“ (New: …)); all terms are in the glossary in the help
- **Testing:**
  - world by world with an animated run, adjustable speed, pause and stop
  - then „Alle Welten testen“
  - a large result banner and a finish with blossom confetti
- **Child-friendly feedback:**
  - „Autsch!“ (Ouch!) with the cause on errors, „Puh, das dauert zu lange!“ (Phew, this is taking too long!) at the step limit
  - reactions above the panda
  - a paw trail of the path walked
- **Guided introduction** in the first program level; progress per level revision.

### Programming
- Mealy automata with up to five sensors per state, editable as a **transition table** or a **state diagram** (one shared model, undo/redo).
- **Debugger** with single step forward and backward, history, sensor values and the last rule.
- **Sandbox** with a world editor (3 × 3 to 20 × 20, torus) and „Panda direkt steuern“ (Steer the panda directly).

### Custom levels and sharing
- **„Level erstellen“ (Create level)** for everyone, without signing in:
  - several test worlds, goals, step limits, hints
  - solution type program or direct control
  - a reference solution confirms solvability
- **Export/import** of worlds, levels, level packs and projects; **backup** of everything. Beforehand, a review overview shows every entry; nothing is silently overwritten.

### Storage, offline, security
- Automatic saving in the browser (IndexedDB) with the last five versions per project and level. Damaged entries go into a quarantine instead of being lost.
- Usable **offline** after the first load (PWA). New versions are offered, never forced.
- Strict Content Security Policy without `unsafe-eval`; imports are checked for size, depth, schema and semantics.
- No account, no cloud, no telemetry.

### Accessibility
- Keyboard operation, text description of the world, „Bewegung reduzieren“ (Reduce motion).
- axe without serious or critical violations in Chromium, Firefox and WebKit, on desktop, tablet and phone.

### Known limitations
- **Android** follows with M8; there is no Android build yet.
- A **manual pass** with a screen reader and keyboard only is pending.
- **Decorations** (lanterns, ponds …) are saved but not drawn yet.
- **Several open tabs** do not synchronize; per document, the last save wins.
- In Playwright's Firefox, the axe checking tool crashes on a level page after using select fields. This one check is skipped there (decision of the project owner).
