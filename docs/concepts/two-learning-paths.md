# Concept: Two learning paths instead of one

**Status:** Draft for the project owner (2026-12-06). The cut and the access are decided (section 6); the open questions are in section 7. A PD and an ADR follow once the mock-up „Pandomat – Zwei Lernpfade“ is approved.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** the learning path of the built-in levels (ADR-035, ADR-048), the start page (PD-058) and the learning book (ADR-088). No level, lesson text or task changes; levels keep their ids, revisions and progress.

## 0. Summary

The path has 63 levels in 10 chapters and two very different halves: the panda in the garden (chapters 1–7) and words, languages and acceptors (chapters 9–10), with chapter 8 „Eine Aktion pro Regel“ (one action per rule) as the bridge (PD-032). This concept cuts the path **before chapter 8** into two paths:

| Path | Chapters | Main levels | „Knobel“ levels |
|---|---|---|---|
| **Pfad 1 „Panda-Programme“** (panda programs) | 1–7, up to „Labyrinthe“ | 36 | 5 |
| **Pfad 2 „Panda-Profi“** (panda pro) | 8–10: „Eine Aktion pro Regel“, „Wörter und Sprachen“, „Bunte Beete“ | 17 | 5 |

Why:

- **A real goal for younger learners:** whoever stops after the labyrinths has finished something, instead of standing at level 36 of 53.
- **An honest new start:** from chapter 8 on the way of thinking changes (equally powerful automata, example words instead of test gardens, Ja/Nein instead of tasks in the garden). A path of its own says so.
- **Shorter maps and counts that motivate:** „12 von 22“ instead of „53 von 63“.

Path 1 ends with „Labyrinth“, a strong finale. Chapter 8 opens path 2: it is already the bridge to the acceptors (an acceptor does exactly one action per symbol), and „gleich mächtig“ (equally powerful) is a first idea about automata themselves.

## 1. Today

- `src/content/learn-path.json` is one list of chapters; `pathEntries()` numbers the main levels 1 to 53 across all chapters, and „Knobel“ levels branch off the main level before them.
- The path map („Lernen“, `PathMap.tsx`) draws all chapters as one garden way, with „{done} von {total} Leveln abgeschlossen“ for all 63 levels.
- `suggestion()` (the waiting panda and „Weiterspielen“ on the start page, ADR-121) is the first main level not completed, across the whole path.
- „Aufgabe · Level n“, „Einführung vor Level n“, „Weiter mit …“ in the completion dialog and „Kapitel n“ use the one numbering.
- The learning book lists the introductions in path order; „Lernpfad zurücksetzen“ (PD-065) resets everything learned on the path.
- Several rules read the path **in order across chapters**: which sensors and actions a level offers (`sensorsAvailableAt`, `actionsAvailableAt`), which views of acceptor rules (`ruleViewsAt`), the level rule before an acceptor level (`previousAcceptorTrap`), and which concepts are already known.

## 2. Two paths on „Lernen“

- At the top of „Lernen“ two **path cards**, side by side (one above the other on phones): „Pfad 1“ and „Pfad 2“, each with title, one sentence, chapters and levels, a progress bar and „{done} von {total} geschafft“. They are pressed-state buttons; the map below shows the chosen path.
- **Both paths are open from the start** (nothing is locked by progress, as for the outfits in PD-042). Pfad 2 carries „Am besten nach Pfad 1“ (best after path 1) until path 1 is done.
- **Which path is shown first:** the path of the suggested station (section 4), so a learner lands where the panda waits. The choice is not stored.
- Each path has its own map with its own chapters, starting at „Kapitel 1“, and its own **level numbers starting at 1**. A finished path card shows „Geschafft ✓“ in gold.
- „Eigene Level“ (custom levels) stay below the map, as today.

## 3. The end of path 1: a clear ending

The owner wants a clear ending, not a way straight into path 2 (answer 6.4). After the last main level of path 1 („Labyrinth“) the completion dialog becomes a celebration of the path:

- „Pfad 1 „Panda-Programme“ geschafft“ – „Du kannst den Panda programmieren!“, one sentence on what was learned, three small facts (7 Kapitel, 36 Level, „Labyrinth“ gelöst).
- **A note on the new path, without a button into it:** „Neu für dich: Pfad 2 „Panda-Profi““ with one sentence on what it is about and where it is („unter „Lernen“, wann immer du Lust hast“).
- One line that the „Knobel“ levels of path 1 stay on the map; no „Abzweigung zum Knobeln“ buttons here.
- **One button: „Zur Startseite“** (to the start page).
- The end of path 2 (after „Keine gleichen Nachbarn“) ends the same way, without the note.

## 4. The start page and the waiting panda

- **Proposal:** the suggestion is the first open main level of path 1; once path 1 is done, the first open main level of path 2. A learner who tries path 2 early is still led back to path 1 (open question 7.3).
- **After path 1** the start page invites to path 2 instead of continuing silently: „Pfad 2 beginnen: „Kehrtwende in Einzelschritten““ (start path 2) with „Pfad 1 geschafft ✓ – Pfad 2 wartet auf dich.“ below. Once a level of path 2 is started, the button says „Weiterspielen: Pfad 2 · Level n …“.
- With both paths done: „Alles geschafft! Zum Lernpfad“ as today.
- The start page card „Lernen“ names both paths with their progress; path 2 shows „Neu“ after path 1 until it is started.

## 5. What else changes

- **Content format:** `learn-path.json` gets `paths: [{ id, title, intro, chapters }]`; `LEARN_PATH` stays the flat list of chapters for the rules of section 1 that read across chapters, so path 2 still knows the sensors, actions and concepts of path 1. Numbering, maps, suggestion and progress work per path. English overlay for the new titles.
- **Texts that name numbers:** „Aufgabe · Level n“, „Einführung vor Level n“ and the station labels use the number within the path; the path is named where it is not obvious („Pfad 2 · Level 7“, open question 7.2).
- **Learning book:** one book in two parts, „Pfad 1“ and „Pfad 2“ (open question 7.4).
- **„Lernpfad zurücksetzen“:** resets both paths, as PD-065 says (open question 7.5).
- **No change** to level ids, revisions, progress entries, files or completions; a learner keeps everything solved.
- **Records:** a PD (two paths, cut, access, numbering) amending PD-032 and PD-058; an ADR for the content format and the per-path functions; user guide, release notes, glossary („Lernpfad“), the screenshot of the path map.
- **Tests:** numbering and suggestion per path, path cards (pressed state, „Am besten nach Pfad 1“), the celebration after „Labyrinth“, the start page, axe on „Lernen“ in every project, golden tests that the two paths together hold every built-in level once.

## 6. Decided so far

| # | Question | Answer (2026-12-06) |
|---|---|---|
| 6.1 | Where to cut | before chapter 8: path 1 ends with „Labyrinthe“, path 2 starts with „Eine Aktion pro Regel“ |
| 6.2 | Access to path 2 | open from the start, with „Am besten nach Pfad 1“ |
| 6.3 | Before building | concept and mock-up first |
| 6.4 | End of path 1 | a clear ending: a note on path 2, then back to the start page – no „Weiter mit Pfad 2“ |
| 6.5 | Names | „Panda-Programme“ and „Panda-Profi“ – a step up and a pair; „Profi“ also carries chapter 8 (chosen from four pairs) |

## 7. Open questions

1. *(answered, 6.5)*
2. **Numbering:** level numbers start at 1 in each path, and „Pfad 2“ is named where it matters (recommended)? Or keep one numbering 1–53 across both paths?
3. **„Weiterspielen“ while path 1 is open:** always back to path 1 (recommended, simple and predictable), or to the path the learner last played in?
4. **Learning book:** one book in two parts (recommended), or one book per path?
5. **„Lernpfad zurücksetzen“:** both paths at once (recommended, as PD-065), or a choice per path?
