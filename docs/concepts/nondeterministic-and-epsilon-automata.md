# Concept: Nondeterministic acceptors – several next states, jumps without reading, and converting them (NFA and ε-NFA)

**Status:** Ready for the owner's review; the mock-up follows after it. Every question of the owner is answered (section 10); two details are open (section 11). When decided, a new PD replaces the exclusion of NFAs and ε-transitions in PD-012 (and in the acceptor concept [`acceptors-and-languages.md`](acceptors-and-languages.md) §6): this **extends the v1 scope**.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** acceptors only (PD-012, [ADR-040](../decisions/ADR-040-acceptors-help-stages-and-blossom-kinds.md), PD-076, [ADR-133](../decisions/ADR-133-acceptor-views-and-level-rule.md)). Mealy programs stay deterministic. No change to existing levels, files or completions.

## 0. Summary

After „Wörter und Sprachen“ (words and languages) and „Bunte Beete“ (colourful beds) the learners can build deterministic acceptors (DFA). The next idea of automata theory is **nondeterminism**: a state may have **several next states for the same symbol**. For one word there are then several **runs** („Läufe“) of the automaton, and the automaton says Ja if **at least one run ends in a Ja-state**. This is the rule of acceptance, and the path makes it visible (section 2.1). To follow every run at once, the automaton is **in several states at once**: its current states are exactly the ends of all runs so far, so „one of them is a Ja-state“ and „one run ends in a Ja-state“ say the same. Later a rule may also switch state **without reading** (a jump, ε).

This fits the engine because **on a bed the panda's way does not depend on the state**: every acceptor rule moves exactly one cell forward (PD-012), and a jump does not move at all. So there is still one panda on one bed, exactly as today – only the automaton is in a **set of states** instead of one state. A step from one set of states to the next is **deterministic and atomic**, as AGENTS.md demands; the nondeterminism lives in the automaton, not in the simulation. There are no ghost pandas and no thought bubble: the current states are simply marked where the current state is marked today.

A new **path 3 „Panda-Meister“** (panda master), open from the start with „Am besten nach Pfad 2“ (best after path 2), has four chapters, each with one new thing:

| Chapter | New | Levels |
|---|---|---|
| 1 „Mehrere Folgezustände“ (several next states) | NFA | 4 + 1 „Knobel“ (puzzle) |
| 2 „Aus NFA wird DFA“ (an NFA becomes a DFA) | the conversion: each set of states becomes one state | 4 + 1 Knobel |
| 3 „Sprünge ohne Lesen“ (jumps without reading) | ε-NFA | 3 + 1 Knobel |
| 4 „Sprünge entfernen“ (removing the jumps) | ε-NFA → NFA; ε-NFA → DFA directly as Knobel | 4 + 1 Knobel |

19 levels, 15 of them required. „Gleich mächtig“ (equally powerful) is the thread: as in chapter 8 of path 2 (PD-032), every new kind of automaton turns out to say no more than a DFA – only shorter.

## 1. Today

- An acceptor (`kind: 'acceptor'`) is a restricted automaton of the engine: every state reads exactly „Bambus?“ (`blossomKind`), every rule has exactly the action `move`, `STOP` is not a target ([`game-semantics.md`](../specification/game-semantics.md) §5a).
- Two rules of one state for the same symbol are the validation error `OVERLAPPING_TRANSITIONS`; such a program does not start (§5, §6 step 3: "exactly one matching transition").
- The level rule „Mit Falle“ / „Ohne Falle“ (with or without a trap, `acceptorRules(trap)`) decides what a missing rule and an open end of the word mean.
- A run is a list of snapshots with **one** state each; the debugger, the rule table and the graph mark that state.
- „Gleich oder verschieden?“ (same or different?, [ADR-099](../decisions/ADR-099-acceptor-equivalence-check.md)) proves equivalence by a breadth-first search over pairs of states.
- The golden tests compare each reference acceptor with a hand-written predicate on all short words (`LANGUAGES` in `tests/golden/acceptor-levels.test.ts`); `tools/validate_bundle.py` re-runs every reference with an independent Python implementation.
- **Why NFAs were excluded** (concept §6): "nondeterminism contradicts the deterministic, atomic step … a debugger with a single path would no longer be possible; several pandas at once would be a project of its own"; ε "brings no learning benefit here". Section 4 answers the first point: the step stays deterministic on sets, there is one path of snapshots and one panda. Chapters 3 and 4 answer the second: jumps glue known automata together, and removing them is a method of its own.

## 2. The didactic idea

| Idea | In the app | Sentence for children |
|---|---|---|
| Several next states | two rules for one symbol | „Bei Bambus geht es weiter mit A und mit B.“ |
| A run | at every symbol one of the next states: one path through the graph | „Ein Lauf für „Bambus, Lücke“: A, B, C.“ |
| Several states at once | the ends of all runs so far, every one marked | „Die Läufe sind jetzt in A und in B. Der Automat ist in A und in B.“ |
| No rule for a symbol | that run is over; its state drops out | „B hat keine Regel für Lücke – dieser Lauf ist zu Ende, B fällt weg.“ |
| No state left | every run is over before the end; the answer is Nein | „Kein Zustand mehr – Nein.“ |
| Acceptance | **at least one** run reads the whole word and ends in a Ja-state; the other runs do not matter | „Endet mindestens ein Lauf in einem Ja-Zustand, sagt der Automat Ja.“ |
| Rejection | no run ends in a Ja-state | „Kein Lauf endet in einem Ja-Zustand – Nein.“ |
| Why at all | NFAs are often much smaller and easier to think | „Mit mehreren Folgezuständen brauchst du weniger Zustände.“ |
| NFA → DFA | each set of states becomes one DFA state | „Aus „A und B“ wird ein Zustand „A+B“.“ |
| A jump (ε) | a rule without „Vorwärts“ | „Ein Sprung: Der Automat wechselt den Zustand, ohne zu lesen.“ |
| ε-NFA → NFA | a state takes over the rules of the states it jumps to | „Springt A nach B, darf A alles, was B darf. Ist B ein Ja-Zustand, wird A einer.“ |
| Equally powerful | NFA, ε-NFA and DFA give the same answers | „Gleich mächtig – wie bei einer Aktion pro Regel.“ |

### 2.1 Runs and acceptance

The set of states says *what* the automaton answers; a run says *why*. So the app defines acceptance by runs and shows the set as the way to follow all of them at once:

- **The rule, in the introduction of chapter 1 and in „Mehr dazu“:** „Ein Wort gehört zur Sprache, wenn es mindestens einen Lauf gibt, der das ganze Wort liest und in einem Ja-Zustand endet.“ „Mehr dazu“ adds: „Informatiker sagen: Ein NEA akzeptiert ein Wort, wenn es einen akzeptierenden Lauf gibt (englisch: run).“
- **„Lauf“ keeps its meaning:** in the app „Lauf“ (run, glossary) has always been the run of the automaton – a deterministic program has exactly one run for a garden or a word, and the panda plays it („Wie endet der Lauf?“, „Lauf ansehen“). With several next states there are several runs, and the panda reads the word once while the app follows all of them. So NFA texts never call that one reading „der Lauf“: they say „die Läufe“, or „Der Automat liest das Wort“. No existing text changes. In this document too, a run is a run of the automaton; the panda's one pass over the word is the simulation.
- **„Mindestens einer“ in both directions:** one good run is enough, even when other runs end in a Nein-state or are over early – Ja is not a vote of the runs. For Nein every run must fail.
- **Runs before sets (introduction of chapter 1, ADR-046):** the word „Bambus, Lücke“ on the NFA of 1.1. The graph walks the two runs one after the other, each a highlighted path: A, A, A ends in a Nein-state, A, B, C ends in the Ja-state C. „Ein Lauf reicht – Ja.“ Then „Bambus, Lücke, Lücke“: the run through C is over, because C has no rule for Lücke; only the run that stays in A is left – „Kein Lauf endet in einem Ja-Zustand – Nein.“ Only then the set: „Alle Läufe auf einmal: Der Automat merkt sich, wo die Läufe gerade sind. Zustände: A, C.“
- **The run to Ja after every simulation:** when a simulation ends with Ja, the app shows **one** run to a Ja-state: its arrows light up in the graph and the state line names it, „Ja – ein Lauf endet im Ja-Zustand C: A → B → C.“ With Nein there is no such run: „Nein – kein Lauf endet in einem Ja-Zustand.“ The app shows one run, not all: their number can double with every symbol. The run shown is a fixed choice (section 5.2), so the same word always shows the same run.
- **In the conversions:** a DFA state „A+B“ means „die Läufe können in A oder in B sein“ (chapter 2), and the trap is „kein Lauf mehr“ (2.4). A jump is a step of a run that reads nothing: „A → Sprung → B“ (chapters 3 and 4).

## 3. Path 3 „Panda-Meister“

Alphabet „Lücke, Bambus“ (gap, bamboo) everywhere; the two „Bunte Beete“ symbols are not needed, so the sets stay small. Sizes count the states without „Nein“. Every chapter starts with an introduction (ADR-046).

**Why chapter 4 is a chapter of its own:** the owner named removing the jumps as a step of its own, and it has enough content – reading which states a jump reaches, one guided removal, two removals alone, and the direct way to a DFA as Knobel. Inside chapter 3 it would make that chapter twice as long and mix building with converting, as chapter 2 is kept apart from chapter 1.

### 3.1 Chapter 1 „Mehrere Folgezustände“ (NFA)

| # | Level (working title) | Task type | Language | Why |
|---|---|---|---|---|
| 1.1 | „In welchen Zuständen?“ (in which states?) | „Was passiert?“ (predict, PD-034) | given NFA for „Das vorletzte Zeichen ist ein Bambus“ (3 states) | Reading first: after „Bambus, Lücke“ the automaton is in A and C. Ja or Nein at the end? The answer shows the run that leads to Ja. |
| 1.2 | „Das vorletzte Zeichen“ | build | as in 1.1 | NFA 3 states; the DFA needs 4 and is harder to find. |
| 1.3 | „Bambus, Lücke, Bambus“ | build | the word contains „Bambus, Lücke, Bambus“ | NFA 4 states in a row; the DFA needs tricky back arrows. |
| 1.4 | „Endet mit Lücke, Bambus“ | build | the word ends with „Lücke, Bambus“ | Practice; the end of a word is what NFAs are good at. |
| 1.K | „Das drittletzte Zeichen“ (Knobel) | build | the third symbol from the end is a bamboo | NFA 4 states – the DFA would need 8 (chapter 2 shows why). |

### 3.2 Chapter 2 „Aus NFA wird DFA“ (the conversion)

DFA levels (several next states not allowed) with the NFA shown read-only beside the task, level rule „Mit Falle“.

| # | Level | Task type | Language | Why |
|---|---|---|---|---|
| 2.1 | „Gleich oder verschieden?“ | distinguish (PD-034) | Mia's NFA and Ben's DFA for „Das vorletzte Zeichen“ | Do they give the same answers? Motivates: is there always a DFA? |
| 2.2 | „Aus Zustandsmengen werden Zustände“ (sets of states become states) | build, with a step-by-step guide (PD-013) | DFA for the NFA of 1.2 | The introduction shows the sets „A“ → „A+B“ …; the guide builds the four DFA states „A“, „A+B“, „A+C“, „A+B+C“. |
| 2.3 | „Selbst umwandeln“ (convert it yourself) | build | DFA for the NFA of 1.3 | The same alone. |
| 2.4 | „Die leere Menge“ (the empty set) | build | DFA for an NFA whose set can become empty | The empty set of states is exactly the trap (L38): „Kein Zustand mehr“ becomes the state „Falle“. |
| 2.K | „Acht Zustände“ (Knobel) | build | DFA for the NFA of 1.K | The blow-up in one level: 4 NFA states, 8 DFA states. |

### 3.3 Chapter 3 „Sprünge ohne Lesen“ (ε-NFA)

| # | Level | Task type | Language | Why |
|---|---|---|---|---|
| 3.1 | „Erst Lücken, dann Bambus“ | build, introduces the jump | any gaps, then any bamboo | Two states, one jump between them: the smallest ε. |
| 3.2 | „Entweder – oder“ (either – or) | build with a start program | „Nur Bambus“ (L39) **or** „Gerade viele Bambusse“ (L37) | Both known automata are given; one start state with two jumps glues them together. The DFA would be the product automaton. |
| 3.3 | „Erst das eine, dann das andere“ (first one, then the other) | build with a start program | „Gerade viele Bambusse“, then only gaps | Jumps glue two automata one after the other. |
| 3.K | „Immer wieder von vorn“ (again and again, Knobel) | build | the word is „Bambus, Lücke“ repeated, also none at all | A jump back to the start repeats a whole automaton. |

### 3.4 Chapter 4 „Sprünge entfernen“ (ε-NFA → NFA)

NFA levels (several next states allowed, jumps not) with the ε-NFA shown read-only beside the task, level rule „Ohne Falle“.

| # | Level | Task type | Language | Why |
|---|---|---|---|---|
| 4.1 | „Wohin ohne Lesen?“ (where to without reading?) | „Was passiert?“ (predict) | given ε-NFA of 3.2 | Reading first: which states does the automaton reach from the start by jumps alone? |
| 4.2 | „Ohne Sprünge“ (without jumps) | build, with a step-by-step guide | NFA without jumps for the ε-NFA of 3.1 | The rule of the method: „Springt A nach B, darf A alles, was B darf.“ |
| 4.3 | „Entweder – oder ohne Sprünge“ | build | NFA for the ε-NFA of 3.2 | The start state takes over the first rules of both automata – several next states appear by themselves. |
| 4.4 | „Hintereinander ohne Sprünge“ (one after the other without jumps) | build | NFA for the ε-NFA of 3.3 | A Ja-state moves: a state that can jump to Ja becomes a Ja-state. |
| 4.K | „Direkt zum DFA“ (straight to a DFA, Knobel) | build, „Mit Falle“ | DFA for the ε-NFA of 3.1 or 3.2 | Both methods at once: each set of states, with everything its jumps reach, becomes one DFA state. |

## 4. How it looks and works

### 4.1 Garden and word bar

- **One panda** walks the bed exactly as today (game semantics §2 keeps "exactly one panda"). Nothing is drawn above it.
- A **state line** next to the word bar names all current states (the debugger names one state today): „Zustände: A, C“. With none left: „Kein Zustand mehr“.
- At the end of the word: „Ja – ein Lauf endet im Ja-Zustand C: A → B → C.“ or „Nein – kein Lauf endet in einem Ja-Zustand.“ With no state left: „Kein Zustand mehr – Nein. Alle Läufe sind vorher zu Ende.“

### 4.2 Rule table (all three views, PD-076)

- **Several rows with the same symbol** are allowed in levels with several next states; each row keeps **one** next state, and adding a row is already known. „Kurz“ (short) groups them: „bei Bambus → A und B“.
- **All current states are marked** in the table (their headings and the rows that fire in this step), as the one current state is marked today.
- **A missing rule needs no „Nein“:** that state drops out of the set. NFA and ε-NFA levels are always „Ohne Falle“, and „✕ Nein (sofort)“ is not offered, because one state dropping out is not the answer of the automaton. „Mit Falle“ stays for the DFAs of chapter 2 and of 4.K, where the empty set becomes the trap.
- **From chapter 3 on:** the symbol column gets the choice „— ohne Lesen“; in „Mit Sensoren“ (with sensors) it is the row „egal | egal | keine | → B“ (any, any, no action) – a rule without „Vorwärts“, as the learners know from Mealy programs. In „Kurz“: „Sprung → B“.

### 4.3 Graph

- Two arrows with the same label leave a state; **every current state is highlighted** during a run.
- When a simulation ends with Ja, the arrows of the run shown (section 2.1) light up; in the introduction of chapter 1 the graph walks the runs one after the other.
- A jump is a **dashed** arrow labelled „—“ („Mehr dazu“ (more about it): „Informatiker schreiben ε“).
- Chapters 2 and 4: the given automaton stands read-only beside the one being built (tabs on phones); a DFA state may be named after its set („A+B“).

### 4.4 Debugger

- A step reads one symbol for all current states at once: „Bambus gelesen: A → A und B; C → keine Regel, C fällt weg. Zustände: A, B.“
- Jumps follow **within the same step**, as a second line: „Sprünge: B → D. Zustände: A, B, D.“ A word of length n still needs at most n steps (§5a), and a jump cycle cannot hang.
- The last line names the run to Ja, or says that there is none (section 2.1).
- „Schritt zurück“ (step back) restores the previous set exactly. There is still **one** list of snapshots – a snapshot holds a set of states.

## 5. Engine and architecture

### 5.1 What stays and what changes

| Rule | Today | With several next states and jumps |
|---|---|---|
| A simulated step is deterministic and atomic (AGENTS.md, [ADR-003](../decisions/ADR-003-deterministic-mealy.md), [ADR-007](../decisions/ADR-007-atomic-steps.md)) | one state → one state | one **set** of states → one set; still deterministic and atomic |
| Exactly one panda (game semantics §2) | yes | yes |
| Several rules for one symbol | error `OVERLAPPING_TRANSITIONS` | allowed in acceptors of levels with the level rule; still an error everywhere else, and always in Mealy programs |
| Acceptor rule action | exactly `move` | `move`; with jumps allowed also none (a jump) |
| Missing rule | „Mit Falle“: error; „Ohne Falle“: „Nein“ | the state drops out; the run says Nein when no state is left |
| End of the word | the one state decides | Ja if any current state has `accepting: true` |

### 5.2 Semantics (to become game semantics §5b)

1. The **start set** is the start state plus every state reachable from it by jumps (the jump closure).
2. **Before and after every step:** if the panda stands in front of the rock, the word has ended: verdict Ja if a current state has `accepting: true`, else Nein (`haltedNormally`, reason `endOfWord`).
3. If the set is empty before the end, the run ends with Nein (reason `noStateLeft`); the rest of the word is not read.
4. Otherwise **one step:** for each current state, take every rule for the symbol under the panda; the new set is the set of their next states plus their jump closure. The panda moves one cell – one `move` for the whole step, on one working copy of the world.

The jump closure is a fixpoint over at most `maxStates` states, so every run ends after at most n steps. Without jumps the closure is the set itself.

**Runs.** A run for the first k symbols of a word is a sequence of states from the start state where each next state follows by a rule for the symbol read, with jumps in between. The rule of acceptance is: Ja if a run reads the whole word and ends in a state with `accepting: true`. The set after k steps is exactly the set of the ends of all runs for the first k symbols (induction over k, with the jump closure), so the set semantics above decides exactly this rule; the tests check the two against each other (section 6).

**The run shown.** Each snapshot keeps, for every state of its set, **one** predecessor: the state it came from and the rule (or jump) used, the first in a fixed order (by state id). Following the predecessors back from the first Ja-state of the last set gives the run shown. The predecessors are display data only; the step itself does not change.

### 5.3 Data and format

- **Level rule:** an optional `acceptor.nondeterminism: 'nextStates' | 'jumps'` (name open): absent means a DFA as today, `nextStates` allows several next states (chapters 1 and 4), `jumps` also allows jumps (chapter 3). `acceptorRules` gains the field, so the rule keeps its single definition (AGENTS.md, ADR-133).
- **Given automaton:** chapters 2 and 4 show an automaton read-only beside the task (`acceptor.given`, name open). It never runs as the learner's program; a golden test proves it decides the level's language.
- **Jump:** an acceptor transition with `actions: []` and `blossomKind: any`. No new transition type; the hash of every existing file stays the same.
- **Snapshot:** `stateIds: string[]` (sorted) for these simulations, and one predecessor per state for the run shown (`via`, name open); DFA runs keep `stateId`, or become the special case of a set with one element (decided in the ADR).
- **Equivalence (ADR-099):** the pair search becomes a search over (set, set) – the conversion on the fly, never shown. An automaton with n states has at most 2^n sets; the automata of the path have a handful of states (6 states: 64 sets).
- **Learning path:** a third path in `learn-path.json` with a third path card on „Lernen“; the per-path numbering, the clear ending of a path and the start page of the two-path work apply unchanged.

### 5.4 Records that change

- A new PD that replaces the exclusion in PD-012 (and in concept §6), adds path 3 to the paths decision, and amends PD-034 (a given automaton beside a build task) and PD-076 (the new level rule).
- A new ADR for the set semantics, the jump closure and the format; amends ADR-040, ADR-099 and ADR-133. ADR-003 and ADR-007 stay valid: the step stays deterministic and atomic on sets.
- [`game-semantics.md`](../specification/game-semantics.md) §5, §5a, §6 step 3 and a new §5b; the diagnostics catalog (`OVERLAPPING_TRANSITIONS` names the level rule; a jump outside chapter 3 is an error; a new halt reason `noStateLeft`); glossary; the learning path; user guide; release notes.

## 6. Tests

- **Engine golden cases** (`fixtures/golden/`): two next states for one symbol, a state dropping out, no state left before the end, Ja by one of several states, a jump, a jump cycle, the start closure; every case recomputed by the independent Python reference in `tools/validate_bundle.py` (a short set simulation).
- **Content:** each reference NFA and ε-NFA against its predicate in `LANGUAGES` on all words up to length 10; the Python validator additionally converts it into a DFA and compares that with the predicate. Chapters 2 and 4: the given automaton decides the level's language; the reference of the learner's task has no several next states (chapter 2) or no jumps (chapter 4).
- **Runs:** on every simulation with Ja of the golden cases and of every reference up to length 8, the run shown is a real run – every arrow exists, it reads the whole word, it ends in a Ja-state. The Python validator decides acceptance a second time by listing all runs for short words and compares that with the set simulation.
- **Equivalence:** NFA and ε-NFA against DFA and against each other, including the shortest distinguishing word.
- **Unit and E2E:** several rows for one symbol, the marked set in table, graph and state line, step back, „— ohne Lesen“, the given automaton beside the task, the third path card, axe in every Playwright project.

## 7. Effort and risks

- **Effort:** about the size of the acceptor rollout. Milestones: (1) semantics, format, checker, golden and Python validator; (2) table, graph, state line and debugger with sets and jumps; (3) path 3 and chapter 1; (4) chapter 2 with the given automaton and a guide; (5) chapter 3; (6) chapter 4; (7) records, screenshots and pixel baselines. Each chapter can ship on its own.
- **Age:** „in mehreren Zuständen gleichzeitig“ and the two conversions are abstract for ten-year-olds. Mitigation: reading before building (1.1, 4.1), two symbols only, at most four states in required levels, a step-by-step guide at the first conversion of each kind (2.2, 4.2), the blow-up and the direct way to a DFA only as Knobel levels.
- **Phones:** more rows per state, and a second automaton beside the task in chapters 2 and 4. „Kurz“ groups the rows; the given automaton is a tab of its own.
- **Release QA:** the version that ships path 3 must test it like the other paths.

## 8. Alternatives

- **Ghost pandas on copies of the bed, or a thought bubble:** not chosen (10.2). The marked set of states says the same without new pictures.
- **A guessing panda that picks a way and goes back on a wrong guess (backtracking):** runs get long, depend on the order of the rules, and do not fit „in mehreren Zuständen gleichzeitig“.
- **Only the conversion as a lesson, no NFA editor:** small effort, but the learners never build an NFA themselves.
- **Everything in one chapter, or in path 2:** not chosen (10.3, 10.6); four new things need four chapters, and they fill a path.
- **Removing the jumps inside chapter 3:** not chosen (section 3); it would mix building with converting.
- **Regular expressions:** still excluded (concept §6). ε-automata are the bridge to them, should they come later.

## 9. What does not change

Mealy programs, worlds, sensors, the one-panda rule, every existing level and completion, paths 1 and 2 with the DFA levels of „Wörter und Sprachen“ and „Bunte Beete“, and the level rule „Mit Falle“ / „Ohne Falle“ for DFAs.

## 10. Decided

All answers by the project owner on 2026-12-06.

| # | Question | Answer |
|---|---|---|
| 10.1 | NFA for what? | for acceptors only; Mealy programs stay deterministic |
| 10.2 | How to show nondeterminism | the automaton is in several states at once; no ghost pandas, no thought bubble |
| 10.3 | Order | NFA (several next states), then NFA → DFA, then ε-NFA, then ε-NFA → NFA; ε-NFA → DFA directly as a Knobel level |
| 10.4 | Conversions | each a chapter of its own (chapter 4 as its own chapter: section 3) |
| 10.5 | When | the next piece of work once the owner has reviewed this concept and the mock-up; „1.0“ is only a name |
| 10.6 | Where | a path 3 „Panda-Meister“, open from the start with „Am besten nach Pfad 2“ |
| 10.7 | Table form | several rows with the same symbol, each with one next state; „Kurz“ groups them as „→ A und B“ |
| 10.8 | Jumps in the debugger | within the reading step, as a second line |
| 10.9 | „Mit Falle“ / „Ohne Falle“ | NFA and ε-NFA levels always „Ohne Falle“; „Mit Falle“ for the DFAs of the conversions |
| 10.10 | Conversion chapters | required, with a step-by-step guide at the first conversion of each kind; the blow-up and the direct way to a DFA as Knobel levels |
| 10.11 | Words | „mehrere Folgezustände“, „in mehreren Zuständen gleichzeitig“, „Zustände: A, C“, „Kein Zustand mehr – Nein.“, „Zustandsmenge“ and DFA states named „A+B“, „Sprung ohne Lesen“; „NEA“, „DEA“ and „ε“ only in „Mehr dazu“ |
| 10.12 | Sandbox and own levels | several next states and jumps are offered there too, like „Mit Falle“ / „Ohne Falle“ |
| 10.13 | Before building | a mock-up after the review of this concept |
| 10.14 | Acceptance | an NFA accepts a word if at least one run („Lauf“) ends in a Ja-state; the app must make this clear (section 2.1). „Lauf“ keeps its meaning, no existing text changes |

Owner's words: „wir führen NFA nur für Akzeptoren ein, dann braucht man keine Geister-Pandas oder Gedankenblasen. Man kann aber in mehreren Zuständen gleichzeitig sein. Das umwandeln in einen DFA ist ein eigenes Kapitel. Erstmal nur mehrere Folgezustände, Epsilon-Kanten in ein eigenes Kapitel.“ – and then: „ach, 1.0 ist doch nur ein Name. NFA, dann Umwandlung von NFA in DFA, dann epsilon-NFA, dann Umwandlung von epsilon NFA in NFA, Umwandlung von Epsilon-NFA in DFA als Knobelaufgabe. Der Rest passt so, passe das Konzept an.“ – and after the review: „Das Konzept sieht für mich gut aus. Es sollte irgendwie klar werden, dass ein NFA ein Wort akzeptiert, wenn es mindestens einen Run gibt, der in einem akzeptierenden Zustand endet.“ – „„Wie endet der Lauf“ meint ja den selben Lauf-Begriff wie der neue Lauf-Begriff für den NFA, oder nicht?“

## 11. Open details

1. **What a conversion level checks:** in chapters 2 and 4 the app can only check that the learner's automaton decides the right language and has the right kind (a DFA; an NFA without jumps). It cannot see whether the method was used – a correct DFA found another way passes too. Should a level also limit the number of states (e.g. at most the number of sets the method gives)? *Recommended: no extra check* – any correct automaton of the right kind passes, as in every other level; the guide and the introduction teach the method, and a hidden check of the method would be a "hidden exam test" (a v1 non-goal).
2. **How the rule of 10.14 shows (section 2.1):** the runs one after the other in the introduction of chapter 1, and one run to Ja lit up at the end of every simulation with Ja. *Recommended: both* – the introduction tells the rule once, the run after each simulation shows it every time, and the mock-up will show both. Smaller: only the introduction and „Mehr dazu“, without the run after each simulation (no predecessors in the snapshot); then the rule is told once but never seen again. Not recommended: listing every run in the debugger – their number doubles with each symbol.
