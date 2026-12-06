# Concept: Patterns – regular expressions for acceptors („Muster“)

**Status:** Accepted 2026-12-06 by the project owner („setze dann die Regulären Ausdrücke um. Reguläre Ausdrücke nicht nur lesen und verstehen, sondern auch schreiben.“): the recommendations of section 10 are decided as [PD-081](../specification/accepted-product-decisions.md#pd-081--patterns-regular-expressions-in-path-4-panda-detektiv), implemented in [ADR-136](../decisions/ADR-136-patterns.md). The mock-up of 10.12 was skipped; the owner asked to implement directly. Implemented in the milestones of section 7 (2026-12-06): `pattern.ts`, the editor with the lit places, the three chapters of path 4, the sandbox kind with „Automat bauen“ and the fields of „Level erstellen“; where levels differ from section 3, [`src/content/README.md`](../../src/content/README.md) says why.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** acceptors only, as in PD-012, PD-079 and [ADR-135](../decisions/ADR-135-nondeterministic-acceptors.md). Mealy programs, worlds and existing levels do not change.

## 0. Summary

Path 3 „Panda-Meister“ ends with automata that jump without reading (ε-NFA). Its chapter 4 already holds three building blocks without naming them:

| Level of path 3 | What the learner glued with jumps | In a pattern |
|---|---|---|
| „Entweder – oder“ (either – or) | a new start with two jumps | **or**: `X | Y` |
| „Erst das eine, dann das andere“ (first one, then the other) | a jump from the end of one automaton to the start of the next | **one after the other**: `X Y` |
| „Immer wieder von vorn“ (again and again) | a jump back to the start, the start a Ja-state | **any number of times**: `X*` |

A **regular expression** is a short way to write such a language down, and turning it into an automaton is exactly this gluing. So regular expressions are the natural **application** of ε-automata: first the learners read and write patterns, then they build the automaton for a pattern with the blocks they know, and they see that both say the same – „Gleich mächtig“ (equally powerful), the thread of paths 2 and 3.

In the app the word is **„Muster“** (pattern); „regulärer Ausdruck“ (regular expression) appears only under „Mehr dazu“ (more about it), as „NEA“, „DEA“ and „ε“ do (PD-079). A pattern is written with **picture tiles** for the symbols („Bambus“, „Lücke“) and three operators: one after the other (tiles side by side), **„oder“** (`|`) and **„beliebig oft“** (any number of times, `*`), with brackets.

Recommended: a **path 4** (working name „Panda-Detektiv“, the panda who recognizes patterns), open from the start with „Am besten nach Pfad 3“ and the difficulty „Meisterklasse“ (PD-080), with three chapters:

| Chapter | New | Levels |
|---|---|---|
| 1 „Muster lesen“ (reading patterns) | one after the other, „oder“, „beliebig oft“, brackets; does a word fit? | 4 + 1 „Knobel“ (puzzle) |
| 2 „Muster schreiben“ (writing patterns) | a pattern for a language the learners already know as an automaton | 4 + 1 Knobel |
| 3 „Aus Mustern werden Automaten“ (patterns become automata) | each operator is a block of states and jumps | 4 + 1 Knobel |

15 levels, 12 of them required.

## 1. Today

- An acceptor reads a word on a bed; its language is described in words in the task and, optionally, as display text `languageNotation` (e.g. „{ w | w beginnt mit B }“), which the engine never reads ([`acceptors-and-languages.md`](acceptors-and-languages.md) §4).
- Path 3 builds NFAs and ε-NFAs (PD-079); the engine follows sets of states (`src/core/nfa.ts`) and decides whether two acceptors say the same for every word, with the shortest word where they differ (`src/core/acceptor-equivalence.ts`, used by „Gleich oder verschieden?“, PD-034). Every other acceptor level, the conversions included, is checked on the words listed in the level (its visible test beds).
- Regular expressions were excluded because they "need a parser and an evaluator, a small language of their own" and "have no counterpart in the garden world" (`acceptors-and-languages.md` §6). After path 3 the second reason no longer holds: the counterpart is the ε-automaton.

## 2. The didactic idea

### 2.1 A pattern is a short description of a language

The learners know languages as sets of words („Wörter und Sprachen“, path 2) and as automata. A pattern is a third way to say the same, and the shortest one: `(B L)*` instead of „Stücke „Bambus, Lücke“, beliebig viele, auch keins“. Each operator gets one level of its own before they are mixed.

- **One after the other:** `B L` fits exactly the word „Bambus, Lücke“.
- **„oder“:** `B | L L` fits „Bambus“ and „Lücke, Lücke“, nothing else.
- **„beliebig oft“:** `B*` fits the empty word, „Bambus“, „Bambus, Bambus“ … – **also no time at all**; this is the classic mistake and gets its own example.
- **Brackets:** `B L*` and `(B L)*` are different patterns; brackets say what „beliebig oft“ repeats.

### 2.2 Where the reading is: in several places of the pattern at once

When the panda reads a bed for a pattern, the app lights the **tiles that the last symbol may have been** – for `(B | L)* L B` after „Lücke“ both the `L` inside the bracket and the `L` before the last `B`. This is the set of states of path 3 again, now on the pattern („Das Muster ist an mehreren Stellen gleichzeitig“). At the end of the word: Ja if a lit tile may end the pattern (or nothing was read and the pattern fits the empty word).

Technically each tile is one state (the position automaton, Glushkov): no jumps, so the lighting is exact and calm – one mark per tile, never on brackets or operators.

### 2.3 From pattern to automaton with the blocks of path 3

Chapter 3 turns each part of a pattern into a block with **one start state and one end state**:

- a tile `B`: two states, one rule „bei Bambus“;
- one after the other `X Y`: a jump from the end of `X` to the start of `Y`;
- „oder“ `X | Y`: a new start with jumps to both starts, and jumps from both ends to a new end;
- „beliebig oft“ `X*`: **a new start** that is also the end, a jump into `X` and a jump from the end of `X` back to the new start.

The guide always uses a **new** state for „beliebig oft“ – reusing an existing start can make the automaton accept words the pattern does not fit (with `(B* L)*` built carelessly, „Bambus“ would be accepted). This block construction is Thompson's; the levels ask for the language, not for the construction (as PD-079 §11.1 decided for the conversions).

## 3. Path 4 „Panda-Detektiv“ (working name)

Alphabet „Lücke, Bambus“ as in path 3; at most eight tiles in required levels; every level names the language in words as well.

### 3.1 Chapter 1 „Muster lesen“ (reading patterns)

| Level | Pattern | Task |
|---|---|---|
| 1.1 „Bambus, dann Lücke“ | `B L` | „Passt das Wort?“ (does the word fit?) for four beds; the tiles light up while the panda reads; introduction to tiles |
| 1.2 „Das eine oder das andere“ | `B | L L` | „Passt das Wort?“; introduction to „oder“ |
| 1.3 „Beliebig oft“ | `L B*` | „Passt das Wort?“ with „Lücke“ alone among the beds; introduction to „beliebig oft – auch keinmal“ |
| 1.4 „Klammern“ | `(B L)*` and `B L*` | „Finde ein Wort“: for each pattern a word that fits and one that does not |
| 1.K „Gleich oder verschieden?“ | `(B | L)*` and `(B* L*)*` | the existing task type for two patterns: find a word where they differ, or say they always say the same (they do) |

### 3.2 Chapter 2 „Muster schreiben“ (writing patterns)

Each language is one the learners built as an automaton before; the task says so („Du kennst die Sprache schon …“).

| Level | Language | A pattern |
|---|---|---|
| 2.1 „Nur Bambus“ | only bamboo, also empty (path 2) | `B*` |
| 2.2 „Erst Lücken, dann Bambus“ | path 3, chapter 4 | `L* B*` |
| 2.3 „Endet mit Lücke, Bambus“ | path 3, chapter 2 | `(B | L)* L B` |
| 2.4 „Immer wieder Bambus, Lücke“ | path 3, chapter 4 | `(B L)*` |
| 2.K „Gerade viele Bambusse“ | path 2 | `L* (B L* B L*)*` |

Checking: the learner's pattern must fit **exactly the language of the level** – the app compares it with the reference pattern on every word (via both automata, `acceptorsEquivalent`). If they differ, it shows **the shortest word where they differ** as a bed: „Dein Muster passt auf „Bambus, Lücke, Bambus“ – das Wort gehört aber nicht zur Sprache.“ or „„Lücke“ gehört zur Sprache, aber dein Muster passt nicht.“ That is no hidden exam test: the learner sees the word, can run it, and the task names the language. The level also lists four to six example words with Ja/Nein, as acceptor levels do, so the learner can test on the way.

This is **new**: so far every level is checked on its listed words only. For patterns that is too weak – with two symbols, `B L | L L | B` simply lists the example words and would pass. An automaton that lists words is laborious to build; a pattern that does is one line. Hence the whole language, with the differing word shown (10.8).

### 3.3 Chapter 3 „Aus Mustern werden Automaten“ (patterns become automata)

The pattern stands read-only beside the task, as the given automaton does in path 3 („Gegebenes Muster“, given pattern). The learner builds an acceptor; jumps and several next states are allowed („Ohne Falle“).

| Level | Pattern | New |
|---|---|---|
| 3.1 „Ein Baustein pro Zeichen“ | `B L` | tiles as blocks, one after the other as a jump; with a step-by-step guide |
| 3.2 „Oder mit zwei Sprüngen“ | `B | L L` | a new start, two jumps – as in „Entweder – oder“ |
| 3.3 „Beliebig oft mit einem Sprung zurück“ | `(B L)*` | the new start that is also the end; with a guide |
| 3.4 „Alles zusammen“ | `(B | L)* L B` | the whole construction; afterwards the app compares the result with the learner's automaton from path 3, chapter 2 („Gleich mächtig“) |
| 3.K „Vom Automaten zum Muster“ | the automaton of „Gerade viele Bambusse“ | the other way round, informally: write a pattern for a given automaton |

A path end („Du bist ein Panda-Detektiv!“) closes the path as PD-078 describes; an introduction at the end, „Muster im Alltag“ (patterns in everyday life), shows under „Mehr dazu“ that search fields, editors and forms use such patterns – e.g. a postcode is „fünf Ziffern“, `[0-9]{5}`.

## 4. How it looks and works

### 4.1 The pattern

- **Tiles:** the symbols as the pictures of the word bar (the bamboo sprite, the empty gap), the operators as glyphs `|`, `*`, `(`, `)`. One after the other needs no glyph. Every glyph has a name for screen readers and as a tooltip: „oder“, „beliebig oft“, „Klammer auf“, „Klammer zu“.
- **Read aloud** in words: `(B L)*` is „Klammer auf, Bambus, Lücke, Klammer zu, beliebig oft“.
- **In text** (task, hints, introductions) a pattern is shown with the same tiles inline; the letter form `(B L)*` appears only under „Mehr dazu“.

### 4.2 The pattern editor

- A row of tiles with a cursor; below it a palette of large buttons: „Bambus“, „Lücke“, „oder“, „beliebig oft“, „(“, „)“, „Löschen“ (delete). The keyboard types `B`, `L`, `|`, `*`, `(`, `)`, arrows move the cursor, Backspace deletes. On phones the palette sits under the row, as wide as the screen.
- **Errors in words,** while typing, without blocking: „Nach „oder“ fehlt etwas.“, „Eine Klammer ist nicht geschlossen.“, „„beliebig oft“ braucht etwas davor.“ An incomplete pattern cannot be tested; the reason stands where the test button is.
- At most 40 tiles (`LIMITS`).

### 4.3 „Passt das Wort?“ in the garden

The bed and the panda as in every acceptor level; the pattern above the bed instead of the rule table. While the panda reads, the tiles of section 2.2 light up; „Kein Platz mehr im Muster – Nein.“ (no place left in the pattern) ends early, as „Kein Zustand mehr – Nein.“ does in path 3. Run, single step and step back work as in the debugger.

### 4.4 Sandbox and own levels

- The sandbox gets a third kind besides program and acceptor: **„Muster“**, with the editor, a bed to test, and a list „Diese Wörter passen“ (these words fit) up to length 6.
- **„Automat bauen“** (build an automaton) creates the ε-NFA of section 2.3 as a new acceptor project – the application, done by the machine. It is offered in the sandbox only, never in a level (it would solve chapter 3).
- „Level erstellen“ (create level) offers the three new tasks: „Passt das Wort?“, „Muster schreiben“, and an acceptor built from a given pattern.

## 5. Engine and architecture

### 5.1 What is new

- `src/core/pattern.ts`, free of UI (ADR-019): a parser with positions for error messages, the abstract syntax (symbol, sequence, or, star, brackets only for display), a printer, `fitsEmpty`, the position automaton for lighting and checking a word, and the block construction to an ε-NFA `Automaton`. Language comparison reuses `acceptorsEquivalent` on the built automata – no second equivalence algorithm.
- A pattern is a string in a fixed syntax with one letter per symbol (`L` = `none`, `B` = `pink`; a letter for `white` for beds with two kinds), so files stay readable and diffable; the UI never shows the letters outside „Mehr dazu“.
- Level format: an acceptor level gets optional `pattern` data – the reference pattern for „Muster schreiben“, the pattern of „Passt das Wort?“, or the given pattern beside a build task. The schema stays version 1 with optional fields, as PD-079 did; old files stay valid.

### 5.2 Records that change

- PD-012 and PD-079: regular expressions move out of the exclusions; a new PD for path 4 and the word „Muster“; PD-078 gets path 4; PD-080 gets the difficulty of path 4, and the notice (today „Pfad 3 ist die schwerste Strecke“) is worded for any „Meisterklasse“ path opened before the path in front of it is done.
- A new ADR for the pattern language: syntax, limits, the two automata (positions for reading, blocks for building), where the checks live.
- [`game-semantics.md`](../specification/game-semantics.md): a section on patterns (what „fits“ means, the empty word, the lighting).
- Glossary: „Muster“, „oder“, „beliebig oft“, „Klammer“; „regulärer Ausdruck“ under „Mehr dazu“.

## 6. Tests

- **Parser:** golden cases for valid patterns and for each error message with its position; print and parse give the same pattern.
- **Semantics:** every pattern of the golden cases and of every level against Python's `re.fullmatch` in `tools/validate_bundle.py` on all words up to length 10 – an independent reference. The position automaton and the block automaton must both agree with it.
- **Block construction:** the built ε-NFA has one start and one end per block; „beliebig oft“ never reuses a state (the example of section 2.3 as a regression case).
- **Checking:** shortest distinguishing word for wrong patterns; levels of chapter 2: the reference fits exactly the language of its predicate in `LANGUAGES`.
- **Unit, E2E and axe:** the editor by mouse, touch and keyboard, errors in words, the lighting, step back, the sandbox kind and „Automat bauen“, the given pattern beside a task, the fourth path card, every Playwright project.

## 7. Effort and risks

- **Effort:** smaller than path 3 – the automata, sets, equivalence and the given-object layout exist. Milestones: (1) `pattern.ts` with golden and Python cases; (2) the tiles, the editor and „Passt das Wort?“ with lighting; (3) the task types, level format and check messages; (4) chapter 1; (5) chapter 2; (6) chapter 3 with the given pattern; (7) sandbox kind, „Automat bauen“, level editor; (8) records, screenshots, baselines. A mock-up before (1), after the review of this concept.
- **Abstraction:** a fourth path at „Meisterklasse“ level. Reading patterns is gentler than path 3; writing them is where it gets hard. Mitigation: one operator per level, the empty word as an example of its own, languages the learners already know, the shortest differing word as feedback, „Gerade viele Bambusse“ only as Knobel.
- **Phones:** a pattern row plus palette plus bed. The pattern scrolls sideways; at most eight tiles in required levels keep it on one line at 390 px.
- **Scope creep:** character classes, counts `{5}`, `+`, `?`, anchors and the way back from any automaton to a pattern (state elimination) stay out (section 10).

## 8. Alternatives

- **Chapters 6 and 7 of path 3 instead of a path 4:** less to build (no new card, no new path end), but path 3 would grow to 7 chapters and over 30 levels, and its clear end („Du bist ein Panda-Meister!“) would come late. A pattern is also a new notation and a new kind of task – a fresh start suits it.
- **Reading and writing patterns in path 2:** possible without ε-automata, but it would separate the pattern from its automaton – the application the owner asked for.
- **Typing only (`(BL)*` in a text field):** fast for adults, hard on phones and for children; the letters would hide that a tile is a symbol on the bed.
- **Operators as words („oder“, „beliebig oft“) instead of glyphs:** easier on first sight, but patterns get long and the step to real notation is lost. The recommended glyphs carry the words as names and tooltips.
- **A block editor (tree of nested boxes):** clear structure, but heavy on phones and close to the excluded Blockly editor.
- **The pattern as a garden path (syntax diagram):** „oder“ as a fork, „beliebig oft“ as a loop back, the panda walking along – a picture of the block automaton without states. Attractive, but a layout of its own; better as a later addition once the path exists (section 10).

## 9. What does not change

Mealy programs, worlds, sensors, the one-panda rule, every existing level and completion, paths 1–3, the rule table and graph of acceptors, „Mit Falle“ / „Ohne Falle“.

## 10. To decide

| # | Question | Recommendation |
|---|---|---|
| 10.1 | Do regular expressions come at all? | yes, as the application of ε-automata (this concept) |
| 10.2 | Where? | a path 4, open from the start with „Am besten nach Pfad 3“, difficulty „Meisterklasse“ (alternative: chapters 6–7 of path 3, section 8) |
| 10.3 | Name of path 4 | „Panda-Detektiv“ (the panda recognizes patterns); other ideas: „Panda-Muster“, „Muster-Meister“ |
| 10.4 | The word in the app | „Muster“; „regulärer Ausdruck“ only under „Mehr dazu“ |
| 10.5 | Notation | picture tiles for symbols, glyphs `|`, `*`, `( )` with names in words; letters only under „Mehr dazu“ |
| 10.6 | Operators | one after the other, „oder“, „beliebig oft“, brackets – nothing more. `+` („mindestens einmal“) and `?` („vielleicht“) at most as a later Knobel level on shorthand |
| 10.7 | Chapters | three: reading, writing, patterns become automata (section 3) |
| 10.8 | Checking „Muster schreiben“ | the whole language, with the shortest differing word shown as a bed (new; every other level checks its listed words only, section 3.2) |
| 10.9 | The way back (automaton → pattern) | only informally, as Knobel 3.K; no state elimination |
| 10.10 | „Automat bauen“ | in the sandbox only, never in a level |
| 10.11 | The pattern as a garden path (syntax diagram) | later, not in the first version |
| 10.12 | Next step | a mock-up of the pattern editor, the lighting while reading and the fourth path card, after the review of this concept |
