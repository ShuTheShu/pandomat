# Panda Garden – Guide

This guide is for teachers and parents. Children do not need it: the app explains itself in the learning path, with hints and a glossary. Applies to the web version 1.0.0-rc.1 and the changes listed since then in the [release notes](release-notes.md).

The app is in German. Buttons and menu items are quoted here exactly as they appear in the app, followed by an English translation in parentheses on first use.

## What it is about
A panda walks through a garden. It can move forward, turn, and pick up or put down blossoms. Sensors tell it whether there is a rock in front of it, to its left or to its right, whether a bonsai is in front of it, and whether it is standing on a blossom (later also which kind: pink or white). Children teach it tasks by building an **automaton**: states and rules of the form "If the sensors report this, then do these actions and switch to this state". A rule can perform several actions in a row (an **action sequence**, up to 20); together they count as one step. In the chapter „Eine Aktion pro Regel“ (One action per rule), each rule may perform only one action, as in textbook Mealy automata with one output symbol per transition; an action sequence then becomes a chain of states. Both kinds of automata can solve the same tasks („Gleich mächtig“, equally powerful); the chain only needs more steps and states.

The garden has no wall: whoever walks out on the right comes back in on the left (torus).

## Getting started
- The app runs in the browser (current Chrome, Edge, Firefox or Safari) on computers, tablets and phones. A school can host it on any static web server, also under a sub-path such as `/panda-garden/` ([`development/deployment.md`](development/deployment.md)).
- After the first complete load it works **without internet**. It can be installed as an app via the browser menu.
- There is **no account**. Everything is stored only in this browser on this device.

## Learning
Under **„Lernen“ (Learn)**, a garden path leads through 63 levels in 10 chapters; 10 of them are optional puzzle levels.

| Chapter | Levels | Content |
|---|---|---|
| 1 „Den Panda kennenlernen“ (Meet the panda) | 5 | Steering with buttons, without any program (difficulty 0) |
| 2 „Erste Programme“ (First programs) | 9 | one rule, several actions in one rule, the first sensor; with two **guide levels**; „Was passiert?“ (What happens?): predict a given program, also one that never stops |
| 3 „Blüten sammeln und pflanzen“ (Collecting and planting blossoms) | 6 (1 puzzle) | several sensors, „egal“ (any) in conditions; find the bug in a given program |
| 4 „Bonsai im Kübel“ (Bonsai in a pot) | 5 | pushing, hidden blossoms, adding states and changing between them (with a guide); complete a half-given program |
| 5 „Wege finden“ (Finding paths) | 6 (1 puzzle) | detours, gaps, back and forth, laps across the edge; „Spiegelbild“ (Mirror image) builds on the program of „Durch die Lücke“ (Through the gap) |
| 6 „Zählen und merken“ (Counting and remembering) | 6 (1 puzzle) | states as memory: counting, even/odd; a counting bug to find, reading a run step by step |
| 7 „Labyrinthe“ (Mazes) | 4 (2 puzzles) | the right-hand rule |
| 8 „Eine Aktion pro Regel“ (One action per rule) | 5 (1 puzzle) | known tasks again, but each rule may do only one action: action sequences become chains of states (the first one by hand, from the own program of „Kehrtwende“ (U-turn)); both kinds of automata are equally powerful, the chains need more steps |
| 9 „Wörter und Sprachen“ (Words and languages) | 12 (3 puzzles) | acceptors: read a bed and say yes or no, in four help stages; first by hand, then with an automaton; the complement by changing only the yes states; comparing two acceptors |
| 10 „Bunte Beete“ (Colorful beds) | 5 (1 puzzle) | pink and white blossoms, the sensor „Blüte?“ (Blossom?), three symbols |

- Branches marked with a **puzzle piece** are optional puzzle levels. All levels are open at any time; the path is a recommendation.
- In every level the panda says one sentence, and the exact task is shown below it. New technical terms are explained beforehand in the introduction. Help is available via the **„Hilfe“ (Help)** button (without any scoring).
- **„‹Welt› testen“ (Test ‹world›)** plays the run as an animation; speed, pause and stop can be adjusted. Only once the selected world has passed can „Alle Welten testen“ (Test all worlds) be pressed. The program must work in **all test worlds**, so counting steps does not help.
- When an error occurs, the panda shows a star, the message names the cause, and **„debuggen“ (debug)** goes through the run step by step. The paw trail shows the path walked.
- Below the table and the graph, **„Hilfe: So baust du ein Programm“ (Help: How to build a program)** explains what states and rules are and when you need new ones. For the first program the help is expanded; after that it stays collapsed and opens with a click on its heading. The X at the top right collapses it.
- On large screens the **debugger sticks as a bar** to the bottom edge: world, program and debugger are visible at the same time. The mouse wheel scrolls the page; **zooming** works with Ctrl (⌘) + mouse wheel, with two fingers or with the magnifier buttons.
- **Step-by-step guides:** three levels show click by click how to build a program. A yellow frame marks the control, next to it is what to do, and the step is done as soon as the program shows it. In the level after that, you build a similar program alone. In other levels with a guide, **„Hilfe“ → „Ich komme gar nicht weiter“ (I'm completely stuck)** shows the next step. While testing, the help also says what to do right now: watch, continue, debug with „Einzelschritt“ (Single step) after a failure, and finally test all worlds. In the first program level the help opens by itself the first time and explains itself; that is the introduction.
- **Sensors one at a time:** the first program levels have no sensors. Each sensor is added in the level whose introduction explains it. In custom levels and in the sandbox, all sensors are available. „Auf Blüte“ (On blossom) and „Blüte?“ ask the same question, so a state uses only one of them: while one is ticked, the other is locked and a short note says why.
- **Watching a demo:** where a level introduces new terms with a guide, you can watch first. The panda builds the program step by step and tests it without changing your own program. Afterwards you build it yourself.
- **Done:** after solving a level in the learning path, the dialog „Super, geschafft!“ (Great, you did it!) leads straight to the next level. „Hier bleiben“ (Stay here) closes it.
- **Table:** „Zustand hinzufügen“ (Add state) is below the last state. For the next state, „+ Neuer Zustand“ (+ New state) creates a new state right away. Each rule has one choice per action; the empty choice after them („keine Aktion“ (no action) while the rule is empty, then „+ weitere Aktion“ (+ another action)) adds the next action, and „– entfernen –“ (– remove –) takes one out. The graph's detail panel works the same way.
- **One action per rule:** in the levels of chapter 8 each rule may have only one action; the add choice is then hidden. A rule with more actions shows a note and the button „In Einzelschritte aufteilen“ (Split into single steps), which turns it into a chain of states with one action each.
- **Touch:** one finger on the world or the diagram scrolls the page; two fingers pan or zoom.
- **Help:** every level has a „Hilfe“ button. It asks what you need help with. „Was muss ich nochmal tun?“ (What do I have to do again?) explains the task in other words. „Gib mir einen Tipp“ (Give me a hint) reveals the hints one by one. „Ich komme gar nicht weiter“ shows the next step of the guide, and in levels without a guide the most precise hint. „Wie baue ich ein Programm?“ (How do I build a program?) explains states, rules and how to use the table or the graph. After a failed test, „Warum klappt es nicht?“ (Why doesn't it work?) is added, and after an error in the program, „Erkläre den Fehler“ (Explain the error).
- **Actions one at a time:** the first level has only „Vorwärts“ (Forward) and „Blüte aufheben“ (Pick up blossom); the second adds „Blüte ablegen“ (Put down blossom), and the third adds turning. The introductions explain each new button with a picture, and in small gardens you can try it right away.
- **Learning book and book stations:** each introduction is a book station on the path map, directly before its level. To skip it, click the level station. The menu item „Lernbuch“ (Learning book) shows all introductions for rereading, each with its tasks and their status. Once all required tasks of an introduction are done, it turns golden, on the map as well as in the learning book. Puzzle levels do not count for this.
- **Trying again alone:** if a child solved a level with a lot of help (the demo or „Ich komme gar nicht weiter“ more than once, or all hints), the app suggests trying it once more alone. The program is then cleared; the level stays solved.
- **Introduction:** if a level brings new terms or controls, the path map opens an introduction page the first time. It explains what is new, and examples on it can be tried without changing your own program. Small tasks „Probier es aus“ (Try it out) report „Geschafft!“ (Done!) as soon as they are completed. At the end you choose: the demo first, step by step with a guide, or trying it yourself right away (the first two only in levels with a guide). „Einführung noch einmal ansehen“ (View introduction again) in the task leads back.
- **Restarting a level:** the button in the header of every level resets, after confirmation, only this level: program, results, revealed hints, the help and the level's progress.
- **Acceptors (chapters 9 and 10):** instead of test worlds there are **example words** with the expected verdict („soll: Ja“ (should be: Yes)). The **word bar** above the bed shows which symbol the panda is currently reading. In the table, every state has a card with one field per symbol and one for the end of the word; the fields wrap depending on the width, so you never have to scroll sideways. The level's **help stage** determines what is shown:
  1. Everything visible: „vorwärts“ (forward) on every rule, „Ende: Ja / Nein“ (End: Yes / No) in every state
  2. „vorwärts“ is dropped
  3. Yes states with a double border instead of „Ende: Ja“
  4. missing rules silently mean No

  **„Mehr Hilfe anzeigen“ (Show more help)** shows the earlier help again. **„Fangzustand ergänzen“ (Add trap state)** fills all missing rules with a trap. **„Eigenes Wort testen“ (Test your own word)** tries out words of up to 40 symbols, also when looking for counterexamples. Judging all example words correctly does not yet mean that the whole language is recognized.
- **Kinds of tasks** (PD-034): most levels ask for a program built from scratch. Others say at the top what to do, and an icon beside the level on the path map names the kind of task:
  - **„Was passiert?“ (What happens?, magnifier):** the program is given and can only be read. A card above the world asks questions: on which cell the panda ends (choose „Spalte“ (column) and „Zeile“ (row), or tap the cell in the world), where it faces, how the run ends („Er hält an.“ (It stops.), „Er bleibt mit einem Fehler stehen.“ (It stops with an error.), „Er hört nie auf.“ (It never stops.)), in which state it is after a step, how many steps it needs, or whether a word belongs to a language. **„Prüfen“ (Check)** works only after an answer; it says whether the answer is right and plays the run. **„Ich weiß es nicht – zeig es mir“ (I don't know – show me)** plays the run first; the answer still counts afterwards. The debugger appears only after an answer or „zeig es mir“: first think, then watch. „Hört nie auf“ is only right when the run really repeats itself.
  - **„Finde den Fehler“ (Find the bug, wrench):** a program is given that fails in at least one test world. Test, debug and repair it.
  - **„Ergänze das Programm“ (Complete the program, pencil):** part of the program is given. Locked parts show a lock and the word „gesperrt“ (locked); everything else may be changed. On phones, the rules of a locked state are folded away („Regeln zeigen“ (show rules)).
  - **„Baue weiter“ (Build on it, arrow):** the program of an earlier level is taken over, if it passes there; otherwise an example program is used, and the banner says so. **„Mit dem Beispielprogramm neu beginnen“ (Restart with the example program)** is always possible. The banner lists what may be changed („Ändern darfst du: …“ (You may change: …)).
  - **„Gleich oder verschieden?“ (Same or different?, scales):** two acceptors, „Automat von Mia“ and „Automat von Ben“. Build a word with the symbol buttons; both verdicts are shown right away. **„Bei diesem Wort sagen sie Verschiedenes“ (On this word they say different things)** or **„Sie sagen immer dasselbe“ (They always say the same)**. A wrong „immer dasselbe“ says how many symbols a word needs to tell them apart, but not the word.
  - Cells changed against the given program get a small **„geändert“ (changed)** badge. It is a reading aid, not a score. „Level neu beginnen“ brings the given program back.
- There are deliberately **no points, stars, times or leaderboards**. A solved level is celebrated and ticked off on the path.

## Sandbox
In the **sandbox**, children design their own worlds (panda, rocks, bonsai, pink and white blossoms; 3 × 3 to 20 × 20 cells) and try out programs freely, also with „Panda direkt steuern“ (Steer the panda directly). With **„Neuer Akzeptor mit Wort“ (New acceptor with word)**, an acceptor is created instead: you lay out a word and choose the symbols (blossom, or pink and white) and the help stage. The help stage can be changed at any time; the automaton is kept. Under **„Projekte“ (Projects)**, projects can be saved, renamed and exported, and earlier versions can be restored.

## Creating custom levels
Under **„Level erstellen“ (Create level)** you create your own tasks, without signing in:
- **Title, the panda's sentence, task text and hints.** The task text should say exactly what holds in all test worlds.
- **Solution type:** „Programm schreiben“ (Write a program), „Panda direkt steuern“ (difficulty 0) or „Sprache erkennen (Akzeptor)“ (Recognize a language (acceptor)). An acceptor level has **example words** instead of test worlds: symbols, help stage and, for each word, „soll: Ja“ or „soll: Nein“ (should be: No). „Fehlende Wörter ergänzen“ (Add missing words) creates all words up to a given length.
- **„Nur eine Aktion pro Regel“ (Only one action per rule):** a checkbox for program levels; rules with several actions must then be split into chains of states.
- **„Art der Aufgabe“ (Kind of task):** what the learners do – „Programm bauen (leer)“ (build a program), „Finde den Fehler“, „Ergänze das Programm“, „Baue weiter“, „Was passiert? (vorhersagen)“ (predict) or, in acceptor levels, „Gleich oder verschieden?“. Given programs are taken over from saved projects („Programm übernehmen aus“ (Take over the program from)): build them first in the sandbox or under „Ausprobieren“ (Try out). For a start program you choose the allowed changes and the states to lock; „Baue weiter“ also needs the level it builds on. Questions show their answer right away; the app computes it, so nothing can be entered wrong. A comparison shows the shortest word on which the two acceptors differ, or that they always agree. „Höchstens so viele Zustände“ (At most this many states) and „„In Einzelschritte aufteilen“ anbieten“ (Offer „Split into single steps“) are further options. Predict and comparison levels count as solvable as soon as they are valid.
- **Test worlds** with **goals**, for example „Keine Blüte übrig“ (No blossom left) or „Panda auf Feld (3 | 5)“ (Panda on cell (3 | 5)), and a step limit. Preferably several test worlds, so that only general solutions pass.
- **„Ausprobieren“ (Try out)** opens the level in learning mode. Whoever solves it can adopt the solution as the **reference solution**. The level then counts as „lösbar bestätigt“ (confirmed solvable).
- Built-in levels are read-only; **„Als eigenes Level kopieren“ (Copy as custom level)** creates an editable copy.

## Sharing in class
- **Exporting a level** creates a file `name.pglevel.json`; **exporting a level pack** puts several levels into one file. Learning progress is never included.
- The children import the file under „Level erstellen“ → **„Level oder Paket importieren“ (Import level or pack)**. Before the import, an overview shows every entry. Existing data is never silently overwritten.

## Profiles and starting over
- **Profiles:** if several children learn on the same device, each creates their own profile under **„Einstellungen und Hilfe“ (Settings and help) → „Profile“ (Profiles)**. Each profile has its own learning path, programs, projects and levels. You switch there or via „Profil: … – wechseln“ (Profile: … – switch) at the top of the header; the app then briefly reloads. Profiles have **no password** – anyone at the device can open any profile.
- A backup saves only the currently active profile.
- **Resetting the learning path** (also in the settings) starts over in the active profile: the progress and programs of the levels are deleted, and the introduction appears again. Sandbox projects and custom levels are kept. The app asks first; anyone who wants to keep the old state saves it with a backup.

## Backing up and restoring
- **„Einstellungen und Hilfe“ → „Backup exportieren“ (Export backup)** saves projects, custom levels and progress in one `.pgbackup.json` file.
- Data in the browser can be lost: when browser data is cleared, in private mode, or on another device. **Make a backup regularly**, especially on shared school devices.
- When a backup is read in, existing entries are kept by default. Replacing happens only after an explicit choice; completions are never lost.
- If the backup holds a program for a level that already has a program in this profile (for example from another device), the overview marks it. „Vorhandenes behalten“ (Keep existing) is preselected; „Vorhandenes ersetzen“ (Replace existing) swaps in the imported program. The same program is recognized as already present.

## Accessibility
- Everything can be operated with the **keyboard**. The transition table fully replaces the state diagram, and the world has a text description („Objekte in dieser Welt“ (Objects in this world)).
- **„Bewegung reduzieren“ (Reduce motion)** in the settings turns off animations; the device's system setting is respected anyway.
- The app is checked automatically with axe against WCAG 2.2 AA. A manual pass with a screen reader is still pending (see the final report).

## Privacy
Panda Garden sends no data: no account, no cloud, no analytics, no advertising, no fonts or libraries from external servers. Files are created only when someone deliberately exports.

## Frequently asked questions
- **„Hoppla, hier ist etwas schiefgegangen“ (Oops, something went wrong):** a page could not be shown because of a program error. Saved work is not lost. „Zur Startseite“ (To the start page) or „Seite neu laden“ (Reload page) usually helps; „Backup exportieren“ (Export backup) saves everything first. If Panda Garden cannot start at all, a screen offers only „Seite neu laden“; if reloading does not help, report the problem together with the text under „Technische Angaben“ (Technical details).
- **„Neue Version verfügbar – neu laden“ (New version available – reload):** the app has been updated. It reloads only after a click; your work is saved beforehand.
- **„Schreibgeschützt“ (Read-only) in the settings:** the stored data comes from a newer app version. The app then does not change it. Solution: open the newer version or read in a backup.
- **A level shows „Neue Version verfügbar – erneut lösen“ (New version available – solve again):** the task has been changed. The old completion stays visible; the new version is still open.
