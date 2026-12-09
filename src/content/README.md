# `src/content` – shipped content

Built-in levels of the learning path (`levels/builtin-levels.json`, PD-008). The learning path is in `learn-path.json` (a chapter may have a `recap`, „Das kannst du jetzt“, PD-090), the glossary in `glossary.json`. The introduction pages before levels with something new come from `lessons.json` (PD-016, ADR-046): title, introduction and sections with example programs and „Probier es aus“ (Try it out) tasks. `tests/golden/lessons.test.ts` checks them. Read-only; solvability is checked in CI with the unshipped reference automata from `fixtures/levels/` (PD-003). May import only types from `core/` (ADR-019).

## Translations (ADR-128)

`locales/en/<file>.json` holds the English text of every display text of these files, keyed by its path and stamped with a hash of the German text it was made from. After changing or adding a German text, run `pnpm i18n:content` (lists missing and stale entries), `pnpm i18n:content template <dir>` (writes them out), translate with the terms of `src/i18n/locales/en.json`, and `pnpm i18n:content apply <dir>`. `tests/i18n/english.test.ts` fails until every text is translated.

## Task types (PD-034)

Most levels ask the learner to build a program from an empty table. The first wave of the further task types (ADR-096 to ADR-101) adds:

| Level | Task type | Chapter | Path |
|---|---|---|---|
| `L54-was-passiert` „Was passiert?“ | predict: end cell, facing, outcome „Fehler“ (error) | 2 „Erste Programme“, after L01 (moved from after L16 so that no level before L48 shows two worlds) | main |
| `L55-hoert-er-auf` „Hört der Panda auf?“ | predict: end cells, outcome „hört nie auf“ (never stops, a proven cycle) | 2, after L54 | main |
| `L56-loch-in-der-reihe` „Das Loch in der Reihe“ | fix (`start.purpose: 'fix'`) | 3 „Bambus ernten und pflanzen“, after L17 | main |
| `L03-zwei-blueten` „Der Bambus am Felsen“ (revision 4) | fix: the bug shows only where a blossom lies right before the rock (rule 4 stops without picking it); the debugger finds it, „egal“ repairs it | 3, after L56 | main |
| `L57-ergaenze-bonsai` „Ergänze: Zurück zum Bambus“ (revision 4) | complete, the first state „Zum Bonsai“ (walk, then turn around) locked, the second has its two rules without actions | 4 „Bonsai im Kübel“, directly before L08 | main |
| `L09-spiegelbild` „Spiegelbild“ (revision 2) | continue from L07; only sensors, conditions and actions may change | 5 „Wege finden“ | main |
| `L58-die-verflixte-dritte` „Der verflixte dritte Bambus“ | fix; the bug shows only where the third blossom lies next to the second | 6 „Zählen und merken“, after L25 and its puzzle L26 | main |
| `L59-spur-lesen` „Spur lesen“ | predict: state after steps 3 and 6, facing | 6, after L28 | main |
| `L50-kehrtwende-einzeln` „Kehrtwende in Einzelschritten“ (revision 2) | continue from L16 with `maxActionsPerRule: 1` and `offerSplit: false` (split by hand) | 8 „Eine Aktion pro Regel“ | main |
| `L60-wie-viele-schritte` „Wie viele Schritte?“ | predict: end cell and step count of a one-action chain | 8, after L50 | main |
| `L61-von-hand` „Ja oder Nein? Von Hand“ | predict without a program: only „Gehört das Wort dazu?“ (`belongs`) | 9 „Wörter und Sprachen“, right before L34 | main |
| `L62-ungerade-viele` „Ungerade viele Bambusse“ | continue from L37; only the Ja-Zustände (yes states) may change | 9, after L37 | main |
| `L63-gleich-oder-verschieden` „Gleich oder verschieden?“ | distinguish L40's reference from „at least two“ | 9, after L40 | puzzle |

Content rules for these levels:

- **Before the first level of each type** there is an introduction: L54 (predict), L56 (fix), L57 (complete), L09 (continue, a new section in its existing introduction), L63 (distinguish). L55 introduces „Endlosschleife“ (infinite loop); L61 has a short page of its own.
- **Answers are never stored** for predict levels; `expectedAnswer` computes them from the given program. Question runs have at most 30 steps, except „Wie endet der Lauf?“ (How does the run end?).
- **Fix and complete start programs fail** at least one required world. A fix level's bug lies in one cell: in L56 the rule at the rock lacks „Bambus pflanzen“ (plant bamboo); in L03 the rule that picks blossoms up requires „Felsen vorne: nein“ instead of „egal“, so no rule fits on the blossom before the rock; in L58 the rule on the second blossom moves two fields and jumps over a third blossom right next to it.
- **Continue levels start with the predecessor's reference** (`start.automaton`), and their references keep the state and rule ids of that program, so the locks compare by id.
- **Guides:** L56, L57 and the rewritten guide of L50 start from the level's start program; `tests/golden/level-guides.test.ts` follows them from there. The tutorial L49 is followed by L57 (with a guide on request), then by L08.
- **L60 has one program,** because a predict level shows exactly one: it asks for end cell and step count of the one-action chain of „Kehrtwende“ (U-turn). The task text names the step count of the sequence program („Das war ein Schritt“), so the learner compares „gleiche Wirkung, mehr Schritte“ (same effect, more steps) without a second program.
- **Difficulty** (ADR-074 scale): predict levels rate the given program one lower, because reading is easier than writing (at least 1); complete and continue levels rate the reference one lower, because its structure is given; fix levels and the distinguish level rate the full program. This also moved L09 and L50 from 3 to 2.
- **Coverage rules of PD-008** count only build levels.
- **The distinguish answer** is stored next to the reference automata as `{levelId, revision, answer}` (`fixtures/levels/README.md`).

## Content rules from tester feedback (2026-11-26)

Each new concept is needed by the task that introduces it, explained before, and practised after. Checked in `tests/golden/content-feedback.test.ts`.

- **One world until „Testgarten“** (#14): every level before L48 „Anleitung: Bis zum Felsen“ has exactly one test world (L04, L05, L47, L15 and L16 lost their second, direction-only world in revision 2). L48 introduces test worlds and the first sensor together, because the different rock distances are what make the sensor necessary; counting steps passes no sensorless program there. A program level with one world shows no „Alle Gärten testen“.
- **„egal“ and the debugger are needed where they are introduced** (#24): L03 became a „Finde den Fehler“ level. Its given program passes the main world and stops with „Keine passende Regel“ (no matching rule) in „Bambus am Felsen“; the debugger shows the panda on the blossom with the rock ahead, and setting one condition to „egal“ repairs it. The introduction lets the learner set „egal“ in its example („Probier es aus“), and the introduction of L48 already says that „egal“ in the condition list comes later.
- **A second state only where it is needed** (#22): the guide L49 „Anleitung: Der zweite Bambus“ (revision 2) stops on the second of two blossoms. „Auf Bambus“ says „ja“ on both, so one state cannot step over the first and stop on the second; the task text, the guide and the introduction say so. L25 „Der dritte Bambus“ later counts to three with the same idea.
- **No twin levels** (#25): L57 „Ergänze: Zurück zum Bambus“ (revision 3) is a problem of its own: the panda starts on a blossom, walks to the bonsai, turns around and stops on its blossom again; „Auf Bambus“ says „ja“ at the start and at the end, so the given second state is needed. L08 „Bambus zum Bonsai bringen“ stays the carrying task with the edge; its new world „Bambus am Bonsai“ (revision 2) has the blossom right before the bonsai, so a program that only walks to the bonsai and puts a blossom down fails (two blossoms on one field is a run error) instead of passing unnoticed.
- **Turning comes back** (#26): between „Kehrtwende“ (L16) and „Um den Felsen herum“ (L21), L19 (turn around after picking the blossom) and L57 (turn around at the bonsai) need the U-turn again.
- **A sensor that would make a task trivial is withheld** (#20, PD-037): L20 offers „Felsen vorne“ and „Bonsai vorne“ only (`allowedSensors`), and its task says so.

## Path 3 „Panda-Meister“ (PD-079)

The levels follow the concept [`nondeterministic-and-epsilon-automata.md`](../../docs/concepts/nondeterministic-and-epsilon-automata.md) §3. Alphabet „Lücke, Bambus“ everywhere; the given automata name their states A, B, C …, so the sets of the conversions read „A+B“.

- **1.1 „Finde einen Lauf zum Ja“ has one word and a step-by-step guide** (PD-082): the concept's two words without a guide left the owner unsure what to do. The guide only reads along, so it ends without a demo; L65 practises without one.
- **1.2 sets `acceptor.tryRuns`:** trying the runs is how to answer there (ADR-135).
- **1.3 to 1.5 are „Mitlaufen“ levels instead of questions** (PD-085): the owner felt the question levels needed pen and paper. 1.3 „Alle Läufe auf einmal“ shows the runs of „Bambus, Bambus, Lücke“ above the row to fill in, so the learner merges them; 1.4 „In welchen Zuständen?“ follows two words without the runs (the second loses C); 1.5 „Wie viele Läufe?“ shows the runs again, for three bamboos where they double. 1.3 has no guide any more: the table itself says what to do.
- **3.2 is split in two** (PD-083): `L102-die-zustandstabelle` „Die Zustandstabelle“ (since PD-099 „Die Tabelle allein“, and since PD-091 in „Mehrere Läufe“) comes first and fills in the state table of the NFA for „Das vorletzte Zeichen ist ein Bambus“ (four rows: A, A+B, A+C, A+B+C); then L74 builds the DFA from the finished table beside the task, and its guide follows the rows. The owner found L74 hard alone: how many states, how to name them, which say Ja. The concept's numbers stay; the new level has no number of its own there.
- **3.3 „Selbst umwandeln“ converts the automaton of 2.3, not of 2.2** as the concept's table says. The method turns the automaton of 2.2 („Bambus, Lücke, Bambus“ somewhere) into six states, and the concept keeps required levels at four states at most (§7, age); the automaton of 2.3 gives three.
- **3.4 „Die leere Menge“** uses „Das Wort beginnt und endet mit Bambus“: from A a gap leaves no run, so the empty set becomes the trap.
- **3.1 is „Ohne Falle“** although chapter 3 is „Mit Falle“: Mia's automaton has several next states, and a level with several next states is always „Ohne Falle“. It has no example words, so the level rule changes for the learner at L74 (3.2), which introduces it; „Die Zustandstabelle“ before it builds nothing.
- **4.1 „Erst Lücken, dann Bambus“ has a step-by-step guide** that ends with the first jump, and **4.2 „Entweder – oder“** gives its steps behind „Was muss ich jetzt tun?“, as after every building tutorial. A correct automaton without jumps passes too (concept §11.1).
- **4.2 and 4.3 are „Ergänze das Programm“** with the known automata locked (`lockedStates`), so only the glue is left: the new start in 4.2, the state „gerade“ in 4.3.
- **4.3 „Erst das eine, dann das andere“ glues „Gerade viele Bambusse“ and „Nur Bambus“,** not „… then only gaps“ as the concept's table says: gaps after an even number of bamboos still leave an even number, so that language is just „Gerade viele Bambusse“ and the jump would change nothing. In the start program „gerade“ says Nein: the Ja moves to „nur Bambus“, which chapter 5 needs („Ein Ja-Zustand wandert“).
- **5.1 „Wohin ohne Lesen?“ is „Mitlaufen“ with the automaton of the puzzle 4.K** („Immer wieder von vorn“: C jumps back to A), not a prediction about the ε-NFA of 4.2 (PD-092, PD-098). A jump back to the start is the case the chapter needs. The puzzle is optional, so the task names the language („lauter Stücke „Bambus, Lücke““) instead of the puzzle (PD-099).
- **A level without a number in the concept, „Die Sprungtabelle“ (`L115-die-sprungtabelle`), comes before 5.2** (PD-098): the jump table of the automaton of 4.1, one row per state, with a guide for row A. 5.2 then shows that table beside the task (`givenTable: 'jumps'`), so the method „Springt A nach B, bekommt A die Regeln von B“ is read off a table the learner derived.
- **5.2 „Ohne Sprünge“ has a step-by-step guide, 5.3 its steps behind „Was muss ich jetzt tun?“.** The guide of 5.3 asks for state names („nur Bambus“, „gerade“ …); the English overlay translates those names as it translates the given automaton's.
- **5.K „Direkt zu einer Regel je Zeichen“ converts the automaton of 4.2,** not of 4.1: the sets of 4.1 give only three states, those of 4.2 five, which makes it the puzzle that ties chapters 3 and 5 together. Its level id keeps the working title `L86-direkt-zum-dea`.

## Path 4 „Panda-Detektiv“ (PD-081)

The levels follow the concept [`patterns-and-regular-expressions.md`](../../docs/concepts/patterns-and-regular-expressions.md) §3. Alphabet „Lücke, Bambus“ everywhere; every pattern level is „Ohne Falle“ with several next states, so the first one (1.1) carries the news of the level rule after the „Mit Falle“ puzzle of path 3.

- **Generated, not hand-written automata:** the `program` of a „Passt das Wort?“ level and the two `programs` of a „Gleich oder verschieden?“ level are the position automata of their patterns (`patternAutomaton`, validated by `isPositionAutomatonOf`); the references of chapter 3 are the block automata (`blockAutomaton`). The references of „Muster schreiben“ are the position automata of **another** pattern for the same language (`B*B*` for `B*`, `(L*BL*B)*L*` for `L*(BL*BL*)*` …), so CI shows that a different pattern passes too.
- **1.4 „Klammern“ is „Gleich oder verschieden?“,** not „Finde ein Wort“ as the concept's table says: that task type does not exist, and a word where two patterns differ asks the same. The patterns are `L(B L)*` and `L B L*`, not `(B L)*` and `B L*`: the comparison shows both verdicts for the empty word before the learner has built anything, so the bare patterns would be solved without a single symbol (review 2026-12-07). The shortest difference is now „Lücke“ – „beliebig oft“ includes no time at all, the classic mistake; `L B L L` and `L B L B L` differ as well.
- **2.3 and 2.4 are swapped** (PD-084): „Immer wieder Bambus, Lücke“ (`(B L)*`) comes before „Endet mit Lücke, Bambus“ (`(B | L)* L B`) – brackets with „beliebig oft“ first, then „oder“ inside brackets. The level ids keep their numbers.
- **„Muster im Alltag“ is a „Mehr dazu“ paragraph of „Muster schreiben“** (2.1), not an introduction at the end of the path as the concept says: the last levels have no introduction, and the point fits where learners start writing patterns.
- **3.4 „Alles zusammen“ names the automaton of path 3, chapter 2 in its task** instead of comparing it with the learner's saved program there (concept §3.3): a comparison across levels would need the saved program of another level.
- **3.K „Vom Automaten zum Muster“ uses „Nach jedem Bambus kommt sofort eine Lücke“** (`(L | B L)*`), not „Gerade viele Bambusse“ as the concept says: that language is already 2.K, and two levels with the same language are twins (tester feedback #25). The automaton stands beside the task (`acceptor.given`), the learner writes the pattern.
- **3.1 has a step-by-step guide** (a block per symbol, the jump between them), **3.2 and 3.3 their steps behind „Was muss ich jetzt tun?“.** The guides build the blocks as the introduction describes; any automaton with the right language passes.

## Puzzles with an idea, not a big automaton (PD-100)

Thirteen optional levels in paths 1 to 3, four of them in „Bunte Beete“ (five until PD-101), each right after the main level it builds on. They introduce nothing (no `concepts`, no introduction) and leave every existing level as it was. `tests/golden/puzzle-levels.test.ts` shows for each that the obvious try fails.

- **`L116-bonsais-einparken`** is the only direct-control puzzle (difficulty 0). The right bonsai can only be pushed down; it reaches its bamboo through the doors in the outer rock columns, across the edge. A breadth-first search in the test proves 26 actions as the shortest way and no way without the edge.
- **`L117-unter-welchem-bonsai`** has no rocks: pushing a bonsai on would pile it onto the next one (`CANNOT_PUSH_BONSAI`), so the panda pushes once, looks and walks round. The number of bonsais and the one with the bamboo differ in every world.
- **`L118-die-falsche-luecke`** puts a rock behind every bonsai of the row, so the program of L07 fails at the first bonsai instead of walking through a wrong gap unnoticed.
- **`L119-bonsai-weltreise`** checks `bonsaiAt` and `blossomAt` on the start cell of the bonsai: the bamboo under it must survive the trip. The marker the panda plants stays; the task does not ask to remove it.
- **`L125-die-goldene-spur`** keeps its id but is „Die Bambusspur“ since revision 2 (PD-101): a trail of green bamboo in chapter 7, right after L29, with „Auf Bambus“. Harvesting wipes out the trail behind the panda, so each probe – straight on, left, right – is a state. The trail never touches itself, so a probe never finds a later part of it and any order of probes works; the test proves both orders.
- **`L120-hin-und-her-mit-zwei-zustaenden`** copies the worlds of L52 and adds `maxStates: 2`, the first built-in level with a state limit.
- **`L123-vorn-und-hinten-abschneiden`** gives the chain „Bambus, Lücke, Bambus“ with `locks.editable: ['jumps']` and no locked state, so jumps may start anywhere; its words reject the jumps of `L124-es-darf-etwas-fehlen`, and the other way round.

## Calculating with bamboo, and nineteen more puzzles (PD-102)

A new chapter „Rechnen mit Bambus“ (id `rechnen`) between „Zählen und merken“ and „Labyrinthe“, with two main levels and five puzzles, and fourteen more puzzles in paths 1 to 3. One main level, `L142-gold-nach-oben-gruen-nach-unten`, follows L42 in „Bunte Beete“. The puzzles introduce nothing; `tests/golden/puzzle-levels.test.ts` shows for each that the obvious try fails.

- **„Kein Bambus auf Feld“ (`noBlossomAt`, ADR-149)** makes copying exact: the copying levels require bamboo on some squares of the target row and none on all the others. Otherwise planting everywhere would pass.
- **Rows that count:** in `L137`–`L140` and `L144` the lower row starts (or ends) at a rock, so the panda finds where to plant. The top bamboos of `L138`–`L140` start right of the panda without gaps; the references depend on that, and the descriptions say so.
- **`L142` checks at most 20 criteria per world** (the schema limit): it checks the rows above and below, not the row itself.
- **`L144-punkte-auszahlen`** keeps the bamboo on top far enough left that the paid-out row never reaches it: the panda goes back up next to the leftmost paid bamboo, which must not skip the green one it has just planted.
- **`L145` and `L146`** are mazes without cycles, with the start in a dead end, so the right paw on the wall comes back to the start. In `L146` the bonsai in that dead end is the marker, since green bamboo grows in the maze.
- **`L150-ja-und-nein-tauschen`** comes right after L73, whose automata it flips, and before the tutorial L74, which must be followed by its level with help on request (ADR-041).
- **`L149-was-kann-noch-fehlen`** describes the guessing automaton of `L148` instead of naming that puzzle (PD-099).

