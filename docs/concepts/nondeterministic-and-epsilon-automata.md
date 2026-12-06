# Concept: Nondeterministic acceptors – several next states, the conversion into a DFA, and jumps without reading (NFA and ε)

**Status:** Draft for the project owner (2026-12-06). The first answers are worked in (section 10); the open questions are in section 11. This is an **extension of the v1 scope**: PD-012 and the acceptor concept ([`acceptors-and-languages.md`](acceptors-and-languages.md) §6) exclude NFAs and ε-transitions on purpose, so building it needs a PD that replaces that exclusion.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** acceptors only (PD-012, [ADR-040](../decisions/ADR-040-acceptors-help-stages-and-blossom-kinds.md), PD-076, [ADR-133](../decisions/ADR-133-acceptor-views-and-level-rule.md)). Mealy programs stay deterministic (decided, 10.1). No change to existing levels, files or completions.

## 0. Summary

After „Wörter und Sprachen“ (words and languages) and „Bunte Beete“ (colourful beds) the learners can build deterministic acceptors (DFA). The next idea of automata theory is **nondeterminism**: a state may have **several next states for the same symbol**. The automaton is then **in several states at once**, and it says Ja if **at least one** of its states at the end of the word is a Ja-state.

This fits the engine because **on a bed the panda's way does not depend on the state**: every acceptor rule moves exactly one cell forward (PD-012). So there is still one panda on one bed, exactly as today – only the automaton is in a **set of states** instead of one state. A step from one set of states to the next is **deterministic and atomic**, as AGENTS.md demands; the nondeterminism lives in the automaton, not in the simulation. No ghost pandas and no thought bubble are needed (decided, 10.2): the current states are simply marked where the current state is marked today.

Three chapters, each with one new thing (decided, 10.3–10.5):

1. **„Mehrere Folgezustände“** (several next states): NFAs without ε. Reading, then building NFAs where they are much smaller than DFAs.
2. **„Aus NFA wird DFA“** (an NFA becomes a DFA): the conversion. Each set of states becomes one state of a DFA – „gleich mächtig“ (equally powerful) again, as in chapter 8.
3. **„Sprünge ohne Lesen“** (jumps without reading): ε-edges, to glue known automata together.

Proposed order: 1 → 3 → 2 (question 11.3).

## 1. Today

- An acceptor (`kind: 'acceptor'`) is a restricted automaton of the engine: every state reads exactly „Bambus?“ (`blossomKind`), every rule has exactly the action `move`, `STOP` is not a target ([`game-semantics.md`](../specification/game-semantics.md) §5a).
- Two rules of one state for the same symbol are the validation error `OVERLAPPING_TRANSITIONS`; such a program does not start (§5, §6 step 3: "exactly one matching transition").
- The level rule „Mit Falle“ / „Ohne Falle“ (with or without a trap, `acceptorRules(trap)`) decides what a missing rule and an open end of the word mean.
- A run is a list of snapshots with **one** state each; the debugger, the rule table and the graph mark that state.
- „Gleich oder verschieden?“ (same or different?, [ADR-099](../decisions/ADR-099-acceptor-equivalence-check.md)) proves equivalence by a breadth-first search over pairs of states.
- The golden tests compare each reference acceptor with a hand-written predicate on all short words (`LANGUAGES` in `tests/golden/acceptor-levels.test.ts`); `tools/validate_bundle.py` re-runs every reference with an independent Python implementation.
- **Why NFAs were excluded** (concept §6): "nondeterminism contradicts the deterministic, atomic step … a debugger with a single path would no longer be possible; several pandas at once would be a project of its own"; ε "brings no learning benefit here". Section 4 answers the first point: the step stays deterministic on sets, there is one path of snapshots and one panda. Chapter 3 answers the second: ε glues automata together.

## 2. The didactic idea

| Idea | In the app | Sentence for children |
|---|---|---|
| Several next states | two rules for one symbol, or a rule with two next states | „Bei Bambus geht es weiter mit A und mit B.“ |
| Several states at once | every current state is marked | „Der Automat ist jetzt in A und in B.“ |
| No rule for a symbol | that state drops out | „B hat keine Regel für Lücke – B fällt weg.“ |
| No state left | the run ends with Nein | „Kein Zustand mehr – Nein.“ |
| Acceptance | one Ja-state among the current states is enough | „Ist einer davon ein Ja-Zustand, sagt der Automat Ja.“ |
| Why at all | NFAs are often much smaller and easier to think | „Mit mehreren Folgezuständen brauchst du weniger Zustände.“ |
| Conversion | each set of states becomes one DFA state | „Aus „A und B“ wird ein Zustand „A+B“.“ |
| Equally powerful | every NFA has a DFA with the same answers | „Gleich mächtig – wie bei einer Aktion pro Regel.“ |
| ε | a rule without „Vorwärts“ | „Ein Sprung: Der Automat wechselt den Zustand, ohne zu lesen.“ |

The „gleich mächtig“ row ties back to chapter 8 (PD-032): there, one action per rule was as powerful as action sequences, only longer. Here, several next states are as powerful as one, only smaller. „Gleich mächtig“ becomes the thread from chapter 8 to the end.

## 3. The three chapters

Alphabet „Lücke, Bambus“ (gap, bamboo) unless noted; the two „Bunte Beete“ symbols are not needed, so the sets stay small. Sizes count the states without „Nein“.

### 3.1 Chapter A „Mehrere Folgezustände“ (NFA without ε)

No ε, no conversion.

| # | Level (working title) | Task type | Language | Why |
|---|---|---|---|---|
| A1 | „In welchen Zuständen?“ (in which states?) | „Was passiert?“ (predict, PD-034) | given NFA for „Das vorletzte Zeichen ist ein Bambus“ (3 states) | Reading first: after „Bambus, Lücke“ the automaton is in A and C. Ja or Nein at the end? |
| A2 | „Das vorletzte Zeichen“ | build | as in A1 | NFA 3 states; the DFA needs 4 and is harder to find. |
| A3 | „Bambus, Lücke, Bambus“ | build | the word contains „Bambus, Lücke, Bambus“ | NFA 4 states in a row; the DFA needs tricky back arrows. |
| A4 | „Endet mit Lücke, Bambus“ | build | the word ends with „Lücke, Bambus“ | Practice; the end of a word is what NFAs are good at. |
| AK | „Das drittletzte Zeichen“ (Knobel, puzzle) | build | the third symbol from the end is a bamboo | NFA 4 states – the DFA would need 8 (chapter B shows why). |

### 3.2 Chapter B „Aus NFA wird DFA“ (the conversion)

Uses only NFAs without ε. The DFA levels are ordinary acceptor levels („Mehrere Folgezustände“ not allowed), with the NFA shown read-only beside the task.

| # | Level | Task type | Language | Why |
|---|---|---|---|---|
| B1 | „Gleich oder verschieden?“ | distinguish (PD-034) | Mia's NFA and Ben's DFA for „Das vorletzte Zeichen“ | Do they give the same answers? Motivates: is there always a DFA? |
| B2 | „Aus Zustandsmengen werden Zustände“ (sets of states become states) | build, with a step-by-step guide (PD-013) | DFA for the NFA of A2 | The introduction shows the table „Zustände: A“ → „A+B“ …; the guide builds the four DFA states „A“, „A+B“, „A+C“, „A+B+C“. |
| B3 | „Selbst umwandeln“ (convert it yourself) | build | DFA for the NFA of A3 | The same alone. |
| B4 | „Die leere Menge“ (the empty set) | build, „Mit Falle“ | DFA for an NFA where a set can become empty | The empty set of states is exactly the trap (L38): „Kein Zustand mehr“ becomes the state „Falle“. |
| BK | „Acht Zustände“ (Knobel) | build | DFA for the NFA of AK | The blow-up in one level: 4 NFA states, 8 DFA states. |

### 3.3 Chapter C „Sprünge ohne Lesen“ (ε)

| # | Level | Task type | Language | Why |
|---|---|---|---|---|
| C1 | „Erst Lücken, dann Bambus“ | build, introduces the jump | any gaps, then any bamboo | Two states, one jump between them: the smallest ε. |
| C2 | „Entweder – oder“ (either – or) | build with a start program | „Nur Bambus“ (L39) **or** „Gerade viele Bambusse“ (L37) | Both known automata are given; one start state with two jumps glues them together. The DFA would be the product automaton. |
| C3 | „Erst das eine, dann das andere“ (first one, then the other) | build with a start program | „Gerade viele Bambusse“, then only gaps | Jumps glue two automata one after the other. |
| CK | „Ohne Sprünge“ (Knobel) | build | the language of C1 or C2 without jumps | Every jump can be removed – the same idea as the conversion. Only if chapter B comes before (question 11.3). |

## 4. How it looks and works

### 4.1 Garden and word bar

- **One panda** walks the bed exactly as today (game semantics §2 keeps "exactly one panda"). Nothing is drawn above it.
- A **state line** next to the word bar names all current states (the debugger names one state today): „Zustände: A, C“. With none left: „Kein Zustand mehr“.
- At the end of the word: „Ja – A ist ein Ja-Zustand.“ or „Nein – keiner der Zustände ist ein Ja-Zustand.“

### 4.2 Rule table (all three views, PD-076)

- **Several next states for one symbol are allowed** in levels with the level rule „Mehrere Folgezustände“. Form open (question 11.4): several rows with the same symbol, or one row with several next states. „Kurz“ (short) shows both as „bei Bambus → A und B“.
- **All current states are marked** in the table (their headings and the rows that fire in this step), as the one current state is marked today.
- **A missing rule needs no „Nein“:** that state drops out of the set. „✕ Nein (sofort)“ is not offered, because one state dropping out is not the answer of the automaton (question 11.6).
- **Chapter C only:** the symbol column gets the choice „— ohne Lesen“; in „Mit Sensoren“ (with sensors) it is the row „egal | egal | keine | → B“ (any, any, no action) – a rule without „Vorwärts“, as the learners know from Mealy programs. In „Kurz“: „Sprung → B“.

### 4.3 Graph

- Two arrows with the same label leave a state; **every current state is highlighted** during a run.
- Chapter C: a jump is a **dashed** arrow labelled „—“ („Mehr dazu“ (more about it): „Informatiker schreiben ε“).
- Chapter B: the NFA stands read-only beside the DFA being built; a DFA state may be named after its set („A+B“).

### 4.4 Debugger

- A step reads one symbol for all current states at once: „Bambus gelesen: A → A und B; C → keine Regel, C fällt weg. Zustände: A, B.“
- Chapter C: jumps follow within the same step, as a second line: „Sprünge: B → D. Zustände: A, B, D.“ (question 11.5). A word of length n still needs at most n steps (§5a).
- „Schritt zurück“ (step back) restores the previous set exactly. There is still **one** list of snapshots – a snapshot holds a set of states.

## 5. Engine and architecture

### 5.1 What stays and what changes

| Rule | Today | With several next states |
|---|---|---|
| A simulated step is deterministic and atomic (AGENTS.md, [ADR-003](../decisions/ADR-003-deterministic-mealy.md), [ADR-007](../decisions/ADR-007-atomic-steps.md)) | one state → one state | one **set** of states → one set; still deterministic and atomic |
| Exactly one panda (game semantics §2) | yes | yes |
| Several rules for one symbol | error `OVERLAPPING_TRANSITIONS` | allowed in acceptors of levels with the level rule; still an error everywhere else, and always in Mealy programs |
| Acceptor rule action | exactly `move` | `move`; in chapter C also none (a jump) |
| Missing rule | „Mit Falle“: error; „Ohne Falle“: „Nein“ | the state drops out; the run says Nein when no state is left |
| End of the word | the one state decides | Ja if any current state has `accepting: true` |

### 5.2 Semantics (to become game semantics §5b)

1. The **start set** is the start state (with jumps: plus every state reachable by jumps, the jump closure).
2. **Before and after every step:** if the panda stands in front of the rock, the word has ended: verdict Ja if a current state has `accepting: true`, else Nein (`haltedNormally`, reason `endOfWord`).
3. If the set is empty before the end, the run ends with Nein (reason `noStateLeft`); the rest of the word is not read.
4. Otherwise **one step:** for each current state, take every rule for the symbol under the panda; the new set is the set of their next states (with jumps: plus their jump closure). The panda moves one cell – one `move` for the whole step, on one working copy of the world.

The jump closure is a fixpoint over at most `maxStates` states, so jump cycles cannot hang and every run ends after at most n steps.

### 5.3 Data and format

- **Level rule:** an optional `acceptor.nondeterminism: 'nextStates' | 'jumps'` (name open): absent means a DFA as today, `nextStates` allows several next states (chapter A), `jumps` also allows jumps (chapter C). Chapter B levels have no such field: they are DFA levels with an extra read-only NFA (`acceptor.given`, name open). `acceptorRules` gains the field, so the rule keeps its single definition (AGENTS.md, ADR-133).
- **Jump:** an acceptor transition with `actions: []` and `blossomKind: any`. No new transition type; the hash of every existing file stays the same.
- **Snapshot:** `stateIds: string[]` (sorted) for these runs; DFA runs keep `stateId`, or become the special case of a set with one element (decided in the ADR).
- **Equivalence (ADR-099):** the pair search becomes a search over (set, set) – the conversion on the fly, never shown. An automaton with n states has at most 2^n sets; the automata of the path have a handful of states (6 states: 64 sets).

### 5.4 Records that change

- A new PD that replaces the exclusion in PD-012 (and in concept §6) and amends PD-034 (NFA beside a DFA task) and PD-076 (the new level rule).
- A new ADR for the set semantics and the format; amends ADR-040, ADR-099 and ADR-133. ADR-003 and ADR-007 stay valid: the step stays deterministic and atomic on sets.
- [`game-semantics.md`](../specification/game-semantics.md) §5, §5a, §6 step 3 and a new §5b; the diagnostics catalog (`OVERLAPPING_TRANSITIONS` names the level rule; a new halt reason `noStateLeft`); glossary („Mehrere Folgezustände“, „Zustandsmenge“, „Sprung ohne Lesen“); the learning path and its paths; user guide; release notes.

## 6. Tests

- **Engine golden cases** (`fixtures/golden/`): two next states for one symbol, a state dropping out, no state left before the end, Ja by one of several states, and – for chapter C – a jump, a jump cycle and the start closure; every case recomputed by the independent Python reference in `tools/validate_bundle.py` (a short set simulation).
- **Content:** each reference NFA against its predicate in `LANGUAGES` on all words up to length 10; the Python validator additionally converts it into a DFA and compares that with the predicate. Chapter B: the learner's DFA is checked like every acceptor; the given NFA must decide the same language (a golden test).
- **Equivalence:** NFA against DFA and NFA against NFA, including the shortest distinguishing word.
- **Unit and E2E:** several next states in the table, the marked set in table, graph and state line, step back, „— ohne Lesen“, the read-only NFA in chapter B, axe in every Playwright project.

## 7. Effort and risks

- **Effort:** about the size of the acceptor rollout. Milestones: (1) semantics, format, checker, golden and Python validator; (2) table, graph, state line and debugger with sets; (3) chapter A; (4) chapter B with the read-only NFA and a guide; (5) chapter C with jumps; (6) records, screenshots and pixel baselines. Each chapter can ship on its own.
- **Age:** „in mehreren Zuständen gleichzeitig“ is abstract for ten-year-olds. Mitigation: reading before building (A1), two symbols only, at most four states in required levels, the blow-up only in Knobel levels, a step-by-step guide for the first conversion.
- **The conversion is the hardest part** of the whole path; it should not block what comes after it (question 11.3).
- **Phones:** more rows per state. „Kurz“ groups them; the table stays the main editor. The read-only NFA beside the DFA in chapter B needs a layout of its own on phones (tabs).
- **Scope:** about 15 levels in three chapters; the release QA of the version that ships them must cover them.

## 8. Alternatives

- **Ghost pandas on copies of the bed, or a thought bubble:** not chosen (10.2). The marked set of states says the same without new pictures.
- **A guessing panda that picks a way and goes back on a wrong guess (backtracking):** shows searching, but runs get long, depend on the order of the rules, and do not fit „in mehreren Zuständen gleichzeitig“.
- **Only the conversion as a lesson, no NFA editor:** small effort, but the learners never build an NFA themselves.
- **One chapter for everything:** not chosen (10.4, 10.5); three new things at once.
- **Regular expressions:** still excluded (concept §6). ε-automata are the bridge to them, should they come later.

## 9. What does not change

Mealy programs, worlds, sensors, the one-panda rule, every existing level and completion, the DFA levels of „Wörter und Sprachen“ and „Bunte Beete“, and the level rule „Mit Falle“ / „Ohne Falle“ for DFAs.

## 10. Decided so far

| # | Question | Answer (2026-12-06, project owner) |
|---|---|---|
| 10.1 | NFA for what? | for acceptors only; Mealy programs stay deterministic |
| 10.2 | How to show nondeterminism | the automaton is in several states at once; no ghost pandas, no thought bubble |
| 10.3 | What comes first | several next states only (NFA without ε) |
| 10.4 | Converting an NFA into a DFA | a chapter of its own |
| 10.5 | ε-edges | a chapter of their own |

Owner's words: „wir führen NFA nur für Akzeptoren ein, dann braucht man keine Geister-Pandas oder Gedankenblasen. Man kann aber in mehreren Zuständen gleichzeitig sein. Das umwandeln in einen DFA ist ein eigenes Kapitel. Erstmal nur mehrere Folgezustände, Epsilon-Kanten in ein eigenes Kapitel.“

## 11. Open questions

1. **When:** now, inside v1 before the release, or as the first extension after v1.0 (v1.1)? *Recommended: after v1.0, as its own milestone* – it changes the engine semantics, the checker and the validator; each chapter can then ship on its own.
2. **Where:** chapters 11–13 at the end of path 2 „Panda-Profi“ (path 2 would grow from 3 to 6 chapters), or a **path 3** of its own (name open, e.g. „Panda-Meister“), open from the start with „Am besten nach Pfad 2“? *Recommended: a path 3* – three chapters with about 15 levels are the size of path 2, and they are about automata themselves, not about the panda's words.
3. **Order of the conversion and ε:** A → B → C (conversion right after the NFA, while it is fresh; then ε can also be removed, Knobel CK) or A → C → B (ε is one small new thing and builds on A at once; the conversion, the hardest part, comes last and closes with „gleich mächtig“, so whoever stops early misses only the hardest chapter)? *Recommended: A → C → B*; the conversion then stays with NFAs without ε, and „Ohne Sprünge“ moves into chapter B as a Knobel level.
4. **Table form:** several rows with the same symbol (each with one next state), or one row with several next states (a multiple choice)? *Recommended: several rows* – the model keeps one next state per rule, and adding a row is already known; „Kurz“ groups them as „→ A und B“.
5. **Jumps in the debugger:** within the reading step as a second line, or as steps of their own? *Recommended: within the step* – a word of n symbols keeps n steps, and a jump cycle cannot hang.
6. **Missing rules and open ends in NFA levels:** always as „Ohne Falle“ (a state without a rule drops out; an open end of the word counts as Nein), or „Mit Falle“ as well? *Recommended: always „Ohne Falle“*; „Mit Falle“ belongs to the DFAs of chapter B, where the empty set becomes the trap (B4).
7. **Is the conversion chapter required or Knobel?** *Recommended: required in its path, with a step-by-step guide for the first conversion; the blow-up („Acht Zustände“) as a Knobel level.* If the levels stay in path 2 (question 2), rather optional.
8. **Words:** „mehrere Folgezustände“, „in mehreren Zuständen gleichzeitig“, „Zustände: A, C“, „Kein Zustand mehr – Nein.“, „Zustandsmenge“ and DFA states named „A+B“, „Sprung ohne Lesen“; „NEA“, „DEA“ and „ε“ only in „Mehr dazu“? *Recommended: yes.*
9. **Sandbox and own levels:** offer „Mehrere Folgezustände“ (and jumps) there at once, like „Mit Falle“ / „Ohne Falle“? *Recommended: yes.*
10. **Mock-up next?** The marked set of states in table, graph, state line and debugger, the read-only NFA beside a DFA, and the dashed jump – before any implementation, as for the two paths? *Recommended: yes.*
