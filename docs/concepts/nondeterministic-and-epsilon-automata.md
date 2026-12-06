# Concept: Nondeterministic acceptors and jumps without reading (NFA and ε)

**Status:** Draft for the project owner (2026-12-06). Nothing is decided; the open questions are in section 10. This is an **extension of the v1 scope**: PD-012 and the acceptor concept ([`acceptors-and-languages.md`](acceptors-and-languages.md) §6) exclude NFAs and ε-transitions on purpose, so building it needs a deliberate product decision that replaces that exclusion.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** acceptors only (PD-012, [ADR-040](../decisions/ADR-040-acceptors-help-stages-and-blossom-kinds.md), PD-076, [ADR-133](../decisions/ADR-133-acceptor-views-and-level-rule.md)). Mealy programs stay deterministic. No change to existing levels, files or completions.

## 0. Summary

After chapters 9 and 10 („Wörter und Sprachen“ (words and languages), „Bunte Beete“ (colourful beds)) the learners can build deterministic acceptors (DFA). The next idea of automata theory is **nondeterminism**: a state may have **several rules for the same symbol**, and a rule may switch state **without reading** (ε). The automaton says Ja if **at least one** way through the word ends in a Ja-state.

The concept rests on one observation: **on a bed every run stands on the same cell.** Every acceptor rule moves exactly one cell forward (PD-012), and a jump without reading moves not at all. So all ways through a word are at the same place at the same time; they differ only in their state. The panda therefore does not have to be in two places. It walks the bed once and **thinks of several states at once** – a set of states in a thought bubble. A step from one set of states to the next is **deterministic and atomic**, as AGENTS.md demands. The nondeterminism lives in the automaton, not in the simulation.

Proposal in one sentence: a new chapter „Raten erlaubt“ (guessing allowed) at the end of path 2 „Panda-Profi“ with about seven levels – first guessing by hand, then the panda's thoughts, then building NFAs where they are much smaller than DFAs, then „Sprung ohne Lesen“ (jump without reading, ε) to glue known automata together, and finally „gleich mächtig“ (equally powerful) again: every NFA has a DFA that says the same.

## 1. Today

- An acceptor (`kind: 'acceptor'`) is a restricted automaton of the engine: every state reads exactly „Bambus?“ (`blossomKind`), every rule has exactly the action `move`, `STOP` is not a target ([`game-semantics.md`](../specification/game-semantics.md) §5a).
- Two rules of one state for the same symbol are the validation error `OVERLAPPING_TRANSITIONS`; such a program does not start (§5, §6 step 3: "exactly one matching transition").
- The level rule „Mit Falle“ / „Ohne Falle“ (with or without a trap, `acceptorRules(trap)`) decides what a missing rule and an open end of the word mean.
- A run is a list of snapshots with **one** state each; the debugger, the rule table and the graph highlight that state.
- „Gleich oder verschieden?“ (same or different?, [ADR-099](../decisions/ADR-099-acceptor-equivalence-check.md)) proves equivalence by a breadth-first search over pairs of states.
- The golden tests compare each reference acceptor with a hand-written predicate on all short words (`LANGUAGES` in `tests/golden/acceptor-levels.test.ts`); `tools/validate_bundle.py` re-runs every reference with an independent Python implementation.
- **Why NFAs were excluded** (concept §6): "nondeterminism contradicts the deterministic, atomic step … a debugger with a single path would no longer be possible; several pandas at once would be a project of its own"; ε "brings no learning benefit here". Sections 3 and 4 answer both points.

## 2. The didactic idea

| Idea | In the garden | Sentence for children |
|---|---|---|
| Several rules for one symbol | a fork in the table and the graph | „Bei Bambus darf der Panda wählen: A oder B.“ |
| Acceptance | one good way is enough | „Gibt es einen Weg zu Ja, sagt der Automat Ja.“ |
| Simulation | the thought bubble holds every state the panda could be in | „Der Panda probiert alle Wege gleichzeitig – im Kopf.“ |
| A way ends | a state without a rule for the symbol leaves the bubble | „Dieser Gedanke ist zu Ende.“ |
| ε | a rule without „Vorwärts“ | „Ein Sprung: Der Panda wechselt den Zustand, ohne zu lesen.“ |
| Why at all | NFAs are often much smaller and easier to think | „Raten spart Zustände.“ |
| Equally powerful | for every NFA there is a DFA with the same answers | „Gleich mächtig – wie bei einer Aktion pro Regel.“ |

The last row ties back to chapter 8 (PD-032): there, one action per rule was as powerful as action sequences, only longer. Here, guessing is as powerful as not guessing, only smaller. This makes „gleich mächtig“ the thread of path 2.

### 2.1 Sequence of levels (proposal: chapter 11 „Raten erlaubt“)

Alphabet „Lücke, Bambus“ (gap, bamboo) unless noted. Sizes count the states without „Nein“.

| # | Level (working title) | Task type | Language | Why here |
|---|---|---|---|---|
| 1 | „Rate richtig“ (guess right) | new: guessing by hand | „Das vorletzte Zeichen ist ein Bambus“, given NFA (3 states) | At each fork the child picks the way with a button. Ja if a pick reaches Ja. Feels like guessing, needs no new run picture. |
| 2 | „Woran denkt der Panda?“ (what does the panda think of?) | „Was passiert?“ (predict, PD-034) | same NFA | The thought bubble: which states after „Bambus, Lücke“? The bubble is how the panda guesses without luck. |
| 3 | „Das vorletzte Zeichen“ | build | as in 1 | NFA 3 states, the DFA needs 4 and is harder to find. |
| 4 | „Bambus, Lücke, Bambus“ | build | the word contains „Bambus, Lücke, Bambus“ | NFA 4 states in a row; the DFA needs tricky back arrows. |
| 5 | „Erst Lücken, dann Bambus“ | build, introduces ε | any gaps, then any bamboo | Two states, one jump without reading between them: the smallest ε. |
| 6 | „Entweder – oder“ (either – or) | build with a start program | „Nur Bambus“ (L39) **or** „Gerade viele Bambusse“ (L37) | Both known automata are given; one start state with two jumps glues them together. The DFA would be the product automaton. |
| 7 | „Gleich oder verschieden?“ | distinguish (PD-034) | an NFA and a DFA of Mia and Ben | Find a word where they differ – or say „gleich“. Brings back „gleich mächtig“. |
| K | „Das drittletzte Zeichen“ (Knobel, puzzle) | build | third symbol from the end is bamboo | NFA 4 states, DFA 8: the blow-up in one level. |
| K | „Aus Gedanken werden Zustände“ (Knobel) | build a DFA for a given NFA | as in 3 | Each thought bubble becomes one state of the DFA – the subset construction by hand, never as an algorithm. |

The two „Bunte Beete“ symbols (grün, golden) are not needed; two symbols keep the bubbles small.

## 3. How it looks and works

### 3.1 Garden and word bar

- **One panda** walks the bed as today (game semantics §2 keeps "exactly one panda").
- Above it a **thought bubble** holds the current states as small labels („A“, „B“); the word bar stays as it is. With an empty bubble the panda shrugs.
- At the end of the word: a green check on every Ja-state in the bubble, and the verdict „Ja – ein Gedanke endet bei Ja.“ or „Nein – kein Gedanke endet bei Ja.“
- **Level 1 only (guessing by hand):** instead of the bubble, the panda stops at each fork and asks „Wohin?“ (where to?) with one button per state. A wrong guess ends with Nein, and „Nochmal raten“ (guess again) starts over. This shows why a machine thinks of all ways at once.

### 3.2 Rule table (all three views, PD-076)

- **Several rows with the same symbol are allowed** in levels with „Raten erlaubt“; each row keeps **one** next state. „Kurz“ (short) groups them: „bei Bambus → A oder B“.
- **Jump without reading:** in „Mit Zeichen“ (with symbols) the symbol column gets the choice „— ohne Lesen“; in „Mit Sensoren“ (with sensors) it is the row „egal | egal | keine | → B“ (any, any, no action) – a rule without „Vorwärts“, which the learners know from Mealy programs. In „Kurz“: „Sprung → B“.
- A state without a rule for a symbol needs no „Nein“: that thought simply ends. NFA levels are therefore always „Ohne Falle“ (question 10.7); „✕ Nein (sofort)“ is not offered, because one ending thought is not the answer of the automaton.

### 3.3 Graph

- Two arrows with the same label leave a state; nothing else changes.
- A jump is a **dashed** arrow labelled „—“ (in „Mehr dazu“ (more about it): „Informatiker schreiben ε“).
- During a run every state in the bubble is highlighted, not just one.

### 3.4 Debugger

- A step reads one symbol for **all** thoughts at once: „Bambus gelesen: A → A und B. Gedanke C ist zu Ende (keine Regel für Bambus).“
- Jumps follow within the same step, as a second line: „Sprünge: B → D.“ A word of length n still needs at most n steps (§5a); a jump cycle adds nothing new to the bubble and so ends by itself.
- „Schritt zurück“ (step back) restores the previous bubble exactly. There is still **one** list of snapshots – a snapshot simply holds a set of states.

## 4. Engine and architecture

### 4.1 What stays and what changes

| Rule | Today | With „Raten erlaubt“ |
|---|---|---|
| A simulated step is deterministic and atomic (AGENTS.md, [ADR-003](../decisions/ADR-003-deterministic-mealy.md), [ADR-007](../decisions/ADR-007-atomic-steps.md)) | one state → one state | one **set** of states → one set; still deterministic and atomic |
| Exactly one panda (game semantics §2) | yes | yes |
| Overlapping rules | error `OVERLAPPING_TRANSITIONS` | allowed in acceptors of levels with „Raten erlaubt“; still an error everywhere else |
| Acceptor rule action | exactly `move` | `move`, or none (a jump) – only with „Raten erlaubt“ |
| Missing rule | „Mit Falle“: error; „Ohne Falle“: „Nein“ | the thought ends; the run says Nein only when the bubble is empty |
| End of the word | the one state decides | Ja if any state in the bubble is a Ja-state |
| Mealy programs | deterministic | unchanged: actions change the world, several thoughts would need several gardens (excluded) |

### 4.2 Semantics (to become game semantics §5b)

1. The **start bubble** is the start state plus every state reachable by jumps (the jump closure).
2. **Before and after every step:** if the panda stands in front of the rock, the word has ended: verdict Ja if a state of the bubble has `accepting: true`, else Nein (`haltedNormally`, reason `endOfWord`).
3. If the bubble is empty before the end, the run ends with Nein (reason `noThought`); the rest of the word is not read.
4. Otherwise **one step:** for each state of the bubble, take every rule for the symbol under the panda; the new bubble is the set of their next states plus their jump closure. The panda moves one cell (one `move` for the whole step, on one working copy of the world).

The closure is a fixpoint over at most `maxStates` states, so every run ends after at most n steps.

### 4.3 Data and format

- **Level rule:** `acceptor.guessing: true` (name open), optional in the existing format; absent means a DFA as today. `acceptorRules` gains one field (for example `nondeterminism: 'error' | 'allowed'`), so the rule keeps its single definition (AGENTS.md, ADR-133).
- **Jump:** an acceptor transition with `actions: []` and `blossomKind: any`. No new transition type; the hash of every existing file stays the same.
- **Snapshot:** `stateIds: string[]` (sorted) for acceptor runs with „Raten erlaubt“; DFA runs keep `stateId`, or become the special case of a set with one element (question for the ADR).
- **Equivalence (ADR-099):** the pair search becomes a search over (state set, state set) – the subset construction on the fly, never shown. An automaton with n states has at most 2^n sets; the automata of the path have a handful of states (6 states: 64 sets).

### 4.4 Records that change

- A new PD that replaces the exclusion in PD-012 (and in concept §6) and amends PD-034 (guessing by hand) and PD-076 (NFA levels are „Ohne Falle“).
- A new ADR for the set semantics and the format; amends ADR-040, ADR-099 and ADR-133. ADR-003 and ADR-007 stay valid: the step stays deterministic and atomic on sets.
- [`game-semantics.md`](../specification/game-semantics.md) §5, §5a, §6 step 3 and a new §5b; the diagnostics catalog (`OVERLAPPING_TRANSITIONS` names the level rule; a new halt reason `noThought`); glossary („Raten erlaubt“, „Gedanke“, „Sprung ohne Lesen“); user guide; release notes.

## 5. Tests

- **Engine golden cases** (`fixtures/golden/`): two rules for one symbol, a jump, a jump cycle, an empty bubble before the end, Ja by one of several states, start closure, and every case recomputed by the independent Python reference in `tools/validate_bundle.py` (a short set simulation).
- **Content:** each reference NFA against its predicate in `LANGUAGES` on all words up to length 10; the Python validator additionally builds the subset DFA and compares it with the predicate.
- **Equivalence:** NFA against DFA and NFA against NFA, including the shortest distinguishing word.
- **Unit and E2E:** table rows with the same symbol, „— ohne Lesen“, the bubble in garden, table and graph, step back, guessing by hand, axe in every Playwright project.

## 6. Effort and risks

- **Effort:** about the size of the acceptor rollout. Milestones: (1) semantics, format, checker, golden and Python validator; (2) table, graph, debugger and thought bubble; (3) the chapter with lessons, references and guides; (4) records, screenshots and pixel baselines.
- **Age:** „mehrere Gedanken gleichzeitig“ is abstract for ten-year-olds. Mitigation: guessing by hand first, two symbols only, at most four states in required levels, the blow-up only as a Knobel level.
- **Debugger load:** several highlighted states and lines per step. Mitigation: the bubble is the one picture; the table only marks rows.
- **Phones:** more rows per state. „Kurz“ groups them; the table stays the main editor.
- **Scope:** path 2 grows by a chapter; the v1.0 release QA would have to cover it.

## 7. Alternatives

- **Several ghost pandas, each on its own copy of the bed:** very clear, but n gardens on one screen, and on phones not at all; it also breaks "exactly one panda". The thought bubble shows the same with one garden.
- **One panda that guesses and goes back on a wrong guess (backtracking):** shows searching, but runs get long and depend on the order of the rules; „Nein“ would only come after trying everything. Kept only as guessing by hand in level 1.
- **Only the subset construction as a lesson, no NFA editor:** small effort, but the children never build an NFA themselves.
- **Regular expressions instead:** still excluded (concept §6): a language of its own without a counterpart in the garden. ε-automata are, however, the bridge to them, should they come later.
- **A path 3 of its own:** fits if more theory follows (regular expressions, minimization); for one chapter it splits too finely (question 10.2).

## 8. What does not change

Mealy programs, worlds, sensors, the one-panda rule, every existing level and completion, the DFA levels of chapters 9 and 10, and the level rule „Mit Falle“ / „Ohne Falle“ for DFAs.

## 9. Next step

After the answers: a mock-up (thought bubble in the garden, the table with two rows for Bambus and „— ohne Lesen“, the dashed jump in the graph, the debugger lines, guessing by hand), then the PD and the ADR.

## 10. Open questions

1. **When:** now, inside v1 before the release (more for the release QA to test), or as the first extension after v1.0 (v1.1)? *Recommended: after v1.0, as its own milestone* – it changes the engine semantics, the checker and the validator.
2. **Where:** a new chapter 11 at the end of path 2 „Panda-Profi“, a path 3 of its own, or an optional chapter of Knobel levels only? *Recommended: chapter 11 „Raten erlaubt“ at the end of path 2*; a path 3 only if more theory follows.
3. **The picture:** thought bubble over one panda, ghost pandas on copies of the bed, or a guessing panda that goes back? *Recommended: thought bubble*, with guessing by hand only in the first level.
4. **Words:** „Raten erlaubt“ / „Der Panda darf raten“ for nondeterminism, „Gedanke“ (thought) for one way, „Sprung ohne Lesen“ for ε; „NEA“ and „ε“ only in „Mehr dazu“? *Recommended: yes.*
5. **Table:** several rows with the same symbol (each with one next state), or one row with several next states? *Recommended: several rows*, grouped in „Kurz“ as „→ A oder B“; the model keeps one target per rule.
6. **Jumps in the debugger:** inside the reading step as a second line, or as steps of their own? *Recommended: inside the step* – a word of n symbols keeps n steps, and a jump cycle cannot hang.
7. **Missing rules and open ends:** NFA levels always „Ohne Falle“ (a thought without a rule ends; an open end of the word counts as Nein), or „Mit Falle“ as well? *Recommended: always „Ohne Falle“* – an ending thought is normal in an NFA.
8. **Order:** nondeterminism first (levels 1–4), then jumps (5–6)? Or ε first, because it is one new thing only? *Recommended: nondeterminism first*, jumps after.
9. **NFA → DFA:** no level, an optional Knobel level (each bubble becomes a state), or a required one? *Recommended: optional*, plus the required „Gleich oder verschieden?“ with an NFA and a DFA.
10. **Sandbox and own levels:** offer „Raten erlaubt“ there at once (like „Mit Falle“ / „Ohne Falle“)? *Recommended: yes.*
11. **Mealy programs:** confirm that they stay deterministic (several thoughts would need several gardens)? *Recommended: yes, keep them excluded.*
12. **Mock-up next?** A mock-up of the thought bubble, the table, the graph and the debugger before any implementation, as for the two paths? *Recommended: yes.*
