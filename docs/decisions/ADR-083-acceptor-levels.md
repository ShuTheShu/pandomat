# ADR-083: Acceptor levels describe a language by example words

**Status:** Accepted (2026-11-26; concept accepted by the project owner, implementation details by the coding agent – implements PD-012)  
**Applies to:** Panda Garden v1

## Context
PD-012 lets an acceptor level describe a language by up to 63 example words with an expected verdict, without test worlds. Learn mode, debugger, level editor and sandbox were built around test worlds.

## Decision
- An acceptor level is `mode: "acceptor"` with `acceptor: { alphabet, stage, words[] }` and an empty `testCases`. The first word is the main word.
  - `testCasesOf(level)` turns the words into test worlds, so selection, debugger and results work as for worlds.
  - The learn page shows a word list, the word bar with a read head and „Eigenes Wort testen“ (Test your own word).
- Chapter 8 „Wörter und Sprachen“ (Words and languages, L33 to L41) and chapter 9 „Bunte Beete“ (Colorful beds, L42 to L46), each with reference automata. The help stage never decreases within a chapter; when it changes, the task showed „Neu in diesem Level“ (New in this level) – since ADR-046 the introduction page.
- Level editor: mode „Sprache erkennen (Akzeptor)“ (Recognize a language (acceptor)) with word editor, alphabet, help stage and „Wörter bis Länge n ergänzen“ (Add words up to length n). The author sets the verdict of new words.
- Sandbox: „Neuer Akzeptor mit Wort“ (New acceptor with word). The project stores `acceptor: { alphabet, stage, word }` instead of a world. The help stage can be switched at any time; the automaton is kept.

## Alternatives
- **Own field `words` instead of an empty `testCases`:** the field `testCases` stays mandatory and is empty for acceptor levels, so the type `Level` stays the same for all existing places. The schema requires with `if`/`then`: acceptor levels have no test worlds, other levels have no words.

## Consequences
New modules `state/bed.ts`, `ui/program/AcceptorTable.tsx`, `ui/simulation/WordBar.tsx`, `ui/learn/WordList.tsx`, `ui/learn/StageIntro.tsx`, `ui/create/WordsEditor.tsx`, `ui/sandbox/BedPanel.tsx`.

## Evidence
- `tests/golden/acceptor-levels.test.ts`: "always yes" and "always no" pass no level; the references separate the described language on all words up to length 6 (with three symbols up to length 4); the stage only increases within a chapter.
- `src/state/sandbox-acceptor.test.ts`, `src/core/level-commands.test.ts`.
- E2E `e2e/acceptors.spec.ts`: solving in the table, open end of word, long own word, sandbox, axe.

## History
- Split from ADR-040 on 2026-11-26.
