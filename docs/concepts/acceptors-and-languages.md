# Concept: acceptors, words and languages in Pandomat

**Status:** Accepted and implemented on 2026-11-26 (PD-012, ADR-040). Deviation in the implementation: the new fields are optional in schema version 1 instead of schema version 2 (rationale in ADR-040).
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** an extension **beyond the v1 scope**. ADR-003 allows only deterministic Mealy automata in v1. `docs/extension-points.md` requires a separate adapter for DFA views. Before any implementation, a new product decision (PD) and an ADR that supplements ADR-003 are therefore needed (section 8).

The basis is the project owner's decision of 2026-11-26, recorded as PD-011 and ADR-037: **every transition has at most one action** (0 or 1). Several actions need a chain of states. This concept assumes this rule.

The app is in German. UI texts are quoted in German as they appear (or were proposed) in the app, with an English translation in parentheses on first use.

---

## 0. Feedback from the project owner of 2026-11-26

Accepted: the concept and the recommendations on F1 to F9 (section 7.3). The project owner added:

1. **Longer words:** the limit of 18 symbols should be dropped or raised considerably in acceptor mode. Implementation: section 2.3.
2. **More symbols:** later a new sensor „Blüte?“ (Blossom?) with more than two answers can come, for example "none", "red", "white". This grows the alphabet without a new world object. Implementation: section 2.4.
3. **End of word explicit at first, implicit later:** at first you should consider in every state what happens if the word ends now. Later this may happen implicitly.
4. **Silent no allowed later:** if a rule is missing, this later means "no". That is very close to the classic DFA.
5. **Implicit action visible at first:** at first the UI shows the action „vorwärts“ (forward) on every edge. Later you no longer need it.
6. What is wanted is a concept for **how this is introduced and how to switch it easily.** Implementation of points 3 to 6: section 3.4 (help stages) and 3.5 (switching).

Compared with the first version, this changes: the word length (18 → 40), the alphabet (blossom kinds), the completeness rule (mandatory only in help stages 1 to 3) and the learning path (help stages in chapter 8, new chapter 9 „Bunte Beete“ (Colorful beds)).

---

## 1. Starting point and teaching goal

### 1.1 What the app teaches today

Pandomat teaches **transducers**. In every step a Mealy automaton reads a sensor assignment and emits an output at the transition, namely an action. In doing so it switches to a next state. Since the single-action rule, exactly the textbook picture applies: **one input symbol, at most one output symbol per transition**. Success means: the automaton reaches `STOP`, and the final world meets the success criteria.

An **acceptor** (DFA, deterministic finite automaton), by contrast, has **no output during the run**. It reads a word completely, symbol by symbol. After that, all that counts is whether it is in an accepting state: **yes** or **no**.

| | Mealy automaton (today) | Acceptor / DFA (new) |
|---|---|---|
| Input per step | assignment of the selected sensors | exactly one symbol of the word |
| Output | one action at the transition (0 or 1) | none; only the verdict at the end |
| End | transition to `STOP` | word read to the end (or, from help stage 4, no matching rule) |
| Result | final world, checked by criteria | `accept` or `reject` |
| Can it run forever? | yes (step limit needed) | no, it ends after at most `n` symbols |

### 1.2 What learners should understand

| Term | Child-friendly wording (draft glossary text) |
|---|---|
| Symbol, alphabet | One cell in the bed is a symbol: blossom or empty. Later there are also pink and white blossoms. All symbols together are the alphabet. |
| Word | A row of symbols, for example blossom, empty, blossom. |
| Empty word | A bed without a single cell. That is a word too. |
| Word read to the end | The panda is in front of the rock. Now its state decides. |
| End-of-word rule | It says what holds if the word ends in this state: yes or no. |
| Accepting state | A yes state. If reading ends here, the automaton says yes. |
| Accept / reject | Yes, the word belongs. Or: no, it does not belong. |
| Language | All words the automaton says yes to. There can be infinitely many. |
| Counterexample | A word on which your automaton decides wrongly. |
| Trap state | A state you can never get out of again. |
| Silent no | If a rule is missing, the answer is fixed: no. |

Technical terms stay and are explained (ADR-035). The readability rules from ADR-035 also apply to these texts: at most 20 words per sentence, at most 12 on average, always the informal "du" form.

### 1.3 Core teaching messages

1. An acceptor **answers only at the end**. An early yes state is useless if more symbols follow.
2. A state **remembers a property of the prefix read so far**, for example "so far an even number of blossoms". The chapter „Zählen und merken“ (Counting and remembering) prepares this (L25 to L28).
3. A language is a **set**. Example words show only a part of this set, and a counterexample refutes an automaton.
4. **First in full, then concise.** First you write everything down: the step forward, every end-of-word rule, every case. Then you leave out what is always the same. At the end there is the classic DFA (section 3.4).

---

## 2. What a word looks like in the panda world

### 2.1 Variants

| Variant | Idea | Advantages | Disadvantages |
|---|---|---|---|
| **A: bed with a rock at the end** | A row of cells, each one a symbol. The panda reads from left to right and only moves forward. After the word comes an empty end-of-word cell, then a rock. | uses only v1 objects; the rock breaks the torus ring; the empty word can be shown; the end of the word is visible | The world becomes wider than the 20 cells from PD-007; section 2.3 solves this |
| B: rock directly after the last symbol | The panda stands on the last symbol and already sees the rock (`rockFront`). | one column shorter | Reading the last symbol and the end of the word fall into one step (look-ahead instead of DFA); the empty word cannot be shown |
| C: word in the torus ring without a marker | The bed fills a whole row, the panda walks in a circle. | no additional object | The end of the word cannot be recognized; the run never ends. **Unsuitable.** |
| D: zigzag over several rows | longer words | more symbols | The panda would have to turn; the "forward only" principle is lost |
| E: third symbol "bonsai" | alphabet {blossom, empty, bonsai} | richer languages | A bonsai cannot stand under the panda. `move` pushes it away and thereby changes the word. **Rejected**, variant G instead. |
| F: abstract word without a world | text strip "B . B", no garden | technically the simplest | loses the panda metaphor and the link to the previous chapters |
| **G: blossom kinds** (proposal of the project owner) | Blossoms have a kind; the sensor „Blüte?“ answers "none", "pink" or "white" | more symbols without a new world object; the panda still reads only its own cell; also usable in Mealy levels | new sensor with three values (ADR-015), second blossom graphic |

### 2.2 Recommendation: variant A, world generated from the word

Example: the word **blossom, empty, blossom** (short notation in this documentation: `B.B`).

```
         x=0    x=1    x=2    x=3    x=4
  y=0   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    hedge (decoration only)
  y=1   [P B]  [   ]  [ B ]  [ E ]  [ # ]    P = panda, facing east
  y=2   ~~~~~  ~~~~~  ~~~~~  ~~~~~  ~~~~~    E = end-of-word cell, # = rock
         \_____ word ______/
```

- **Alphabet:** every level defines its alphabet. In chapter 8 it is {empty, blossom}, from chapter 9 on {empty, pink, white} (section 2.4). In all cases the symbol is read with the new sensor `blossomKind`. In the acceptor, the UI just calls it „Zeichen“ (Symbol).
- **Read head = panda.** It starts on the first symbol at `(0,1)` and faces east. In every reading step it performs exactly the action `move`.
- **End of word:** a word with `n` symbols occupies `x = 0 … n−1`. The end-of-word cell is `x = n`, the rock is at `x = n+1`. The panda is at the end of the word exactly when `rockFront` holds. The world width is `max(3, n+2)`, the height 3.
- **Torus:** the rock cuts the ring open; the panda never crosses an edge. An edge hint is therefore unnecessary for beds.
- **Empty word:** the panda starts directly on the end-of-word cell (`n = 0`, width 3) and has already finished reading.
- **Generated world:** a pure, deterministic core function `wordWorld(word)` builds the world. **Only the word** is stored, never a freely designed world. This rules out broken beds and any mismatch between word and world. A world editor is not needed for such levels. Decorations such as the hedge or an end-of-word flag are purely visual.

### 2.3 Longer words (up to 40 symbols)

The first version tied the word length to the world size from PD-007 (at most 20 cells, i.e. 18 symbols). For beds this tie is unnecessary:

- **Why the world limit does not apply here:** PD-007 protects freely designed worlds. They should stay manageable in the world editor, on phones and in files. A bed, however, is never edited and never stored as a world. It is always generated anew from the word.
- **New limit:** `wordLengthMax` = **40** symbols; the world is then up to 42 cells wide. For the engine this is trivial: at most 40 steps per word, finished instantly even with 63 example words.
- **Why a limit at all:** the word bar must stay readable (on phones in at most four lines), and import files need a fixed upper bound. 40 symbols are enough for counterexamples such as "Your automaton only counts to five".
- **Technology:** `wordWorld` is the only producer of such worlds. The world size check per PD-007 applies to stored worlds, not to generated beds. A test ensures that every generated world is at most `wordLengthMax + 2` wide.
- **Display:** from about 12 symbols on, the bed no longer fits completely into the world view on phones. The view then follows the panda (camera to the right); the zoom controls remain. The **word bar** above the world always shows the whole word, wrapped if needed, with the read head marked.
- **Testing your own word:** in learning mode you can enter your own word of up to 40 symbols and run the automaton on it. This does not count toward completion. This way you search for counterexamples yourself, including long ones.

### 2.4 More symbols: the sensor „Blüte?“

Proposal of the project owner: a sensor with more than two answers. This grows the alphabet without needing a new world object.

- **Blossom kinds:** a blossom has a kind. The existing cherry blossom (`blossom.svg`, pink) stays the **default kind "pink"**. New is the **"white" blossom**, a daisy with many narrow petals. Both kinds have the same size (AGENTS.md: same logical and rendered size). They differ in color **and** shape, so that they can be told apart without color vision (PD-010).
- **Why pink instead of red:** if the cherry blossom stays as it is, no existing worlds, graphics and visual baselines change. A third kind (for example "red", a poppy) is possible later without a format change, because the sensor is an enumeration (open question F10).
- **Sensor:** new sensor ID `blossomKind`, shown in the UI as **„Blüte?“**. Like `onBlossom`, it reads its own cell and answers "none" (`none`), "pink" (`pink`) or "white" (`white`). `onBlossom` stays and means "any blossom".
- **Conditions:** in a rule, „Blüte?“ has a value or „egal“ (any). The coverage of a state counts 3 instead of 2 possibilities for this sensor. The limit of 32 rules per state is enough, because „egal“ combines many cases.
- **Actions without inventory:** `pickBlossom` picks any kind. `placeBlossom` always plants the default kind "pink". There is no inventory; the panda does not "remember" a picked kind.
- **Criterion:** `blossomAt` gets an optional field `kind`. If it is missing, any kind counts. `noBlossomsRemaining` counts all kinds.
- **When the sensor appears:** in the sensor selection, „Blüte?“ appears only when white blossoms are in play: in a test world of the level, in the alphabet of an acceptor level, or in the sandbox world. A state that already uses the sensor always shows it. This keeps early levels as lean as today.
- **World format:** `blossoms: [{ "x": 3, "y": 1, "kind": "white" }]`. If `kind` is missing, it is the default kind. The canonical form omits the default, so all existing world and level hashes stay the same (ADR-020).
- **Introduction in the learning path:** the sensor first appears in a Mealy level ("Pick only the white blossoms"). This way you get to know it in a familiar setting before it becomes the third symbol in the acceptor (section 5.7).

---

## 3. How "accepting" is expressed

### 3.1 Variants

**Variant 1: Mealy bridge without an engine change.** The normal Mealy automaton reads the bed and outputs the verdict as world state, for example "yes = face north at the end". This fits the existing criterion `pandaFacing`. L28 „Gerade oder ungerade?“ (Even or odd?) already works this way. The variant can be built immediately as content. But it has no accepting state: the automaton **computes** an answer and outputs it; it **is** not the acceptor.

**Variant 2: two terminal states `ACCEPT` / `REJECT` ("yes stop" / "no stop").** This variant is close to today's `STOP` semantics. But it allows an early verdict ("first symbol is a blossom, so yes") without reading the word to the end. That is exactly what you should not learn with a DFA. If this is forbidden with a rule ("transition to yes/no only at the end of the word"), every state needs an additional end rule. That results in more edges and a worse overview.

**Variant 3: marked accepting states (classic DFA).** Every normal state has the attribute `accepting: true|false`. The run ends **automatically** as soon as the word has been read to the end. If the current state is accepting, the verdict is `accept`, otherwise `reject`. This corresponds 1:1 to the definition (Q, Σ, δ, q₀, F).

### 3.2 Recommendation

**Variant 3 for acceptor mode**, and **variant 1 as a single bridge level** at the start of the chapter.

The project owner's wish for an explicit end-of-word rule takes up the good part of variant 2 without its drawback: in help stages 1 and 2 (section 3.4), every state has an **end-of-word rule** "If the word ends now: yes / no". It is only a different representation of the same attribute `accepting`. It applies only at the end of the word, so an early verdict is impossible. Later the same information becomes the double circle.

So the learners see three steps: first the panda outputs the answer itself via its facing direction (bridge). Then every state says explicitly what holds at the end of the word. Finally the marking of the state alone decides.

### 3.3 Run semantics in acceptor mode (proposal, to be adopted normatively)

An acceptor is a **restricted automaton of the same engine**:

- Every normal state has exactly one selected sensor, `blossomKind`. The selection is fixed and is shown in the UI as „Zeichen“. This is a deliberate exception to "sensors selectable per state".
- Every transition has as its condition a symbol of the level alphabet or „egal“. It has **exactly one action `move`**, which fits the single-action rule. The editor sets it itself; it cannot be changed. Whether the UI shows it is governed by the help stage.
- `STOP` is not allowed. There are no output actions (`pickBlossom` etc.), because reading does not change the word.
- Every state has the attribute `accepting`: `true` (yes), `false` (no) or **missing** (not decided yet). What "missing" means is governed by the help stage.

Sequence of a run, the same in all help stages:

1. **Before every step** it is checked whether the word has been read to the end (`rockFront` in the current snapshot). This end check is **not a step**. If the word has ended, the run ends:
   - `accepting: true` → `haltedNormally`, reason `endOfWord`, verdict `accept`.
   - `accepting: false` → `haltedNormally`, reason `endOfWord`, verdict `reject`.
   - `accepting` missing → in help stages 1 and 2, `error` with `END_OF_WORD_UNDECIDED` and **without a verdict** („Das Wort ist zu Ende. Zustand ‚A‘ weiß nicht, ob dann Ja oder Nein gilt.“ (The word has ended. State 'A' does not know whether yes or no holds then.)). From help stage 3 on, `reject` applies.
2. Otherwise the panda reads the symbol and looks for the matching transition. **If none matches:**
   - in help stages 1 to 3 → `error` with `NO_MATCHING_TRANSITION`, as in Mealy mode. Learners know this message from chapters 1 to 7.
   - in help stage 4 (silent no) → `haltedNormally`, reason `noRule`, verdict `reject`. The rest of the word is not read anymore. The debugger says: „In ‚A‘ gibt es keine Regel für ‚weiß‘. Also: Nein.“ (In 'A' there is no rule for 'white'. So: no.)
3. Otherwise a normal atomic step follows per `game-semantics.md` §6: choose the transition, perform `move`, set the next state.

A word of length `n` therefore needs **at most `n` steps**. Every run is guaranteed to end. `maxSteps` is not stored; the engine uses `n` internally.

| Outcome | Acceptor mode |
|---|---|
| `haltedNormally` + `verdict: accept` / `reject`, reason `endOfWord` | regular outcome, the word has been read to the end |
| `haltedNormally` + `verdict: reject`, reason `noRule` | only in help stage 4: silent no |
| `error` / `END_OF_WORD_UNDECIDED` | only in help stages 1 and 2: end of word in an undecided state |
| `error` / `NO_MATCHING_TRANSITION` | only in help stages 1 to 3: missing rule |
| `error` / `BLOCKED_BY_ROCK` | impossible, because the end check comes before the step |
| `stepLimitExceeded` | impossible |
| `stoppedByUser` | possible, yields **no verdict** and never a success |

**Completing a level:** a level is completed when all example words are judged correctly. In help stages 1 to 3 the following also applies: no state has an open end-of-word rule or a symbol without a rule. Otherwise the app reports „Alle Wörter richtig. Noch offen: Was gilt in ‚B‘ bei ‚leer‘?“ (All words correct. Still open: what holds in 'B' for 'empty'?). Rationale: in these stages, thinking through every case is exactly the learning goal. The example words alone do not reach every case.

### 3.4 Help stages: from the detailed automaton to the classic DFA

Acceptor mode has **four help stages**. Each stage removes exactly one piece of scaffolding. The data model is the same in all stages; only the display and the strictness change.

| Help stage | Identifier | Forward step | End of word | Missing rule | Formal counterpart |
|---|---|---|---|---|---|
| **1 Everything visible** | `explicit` | visible on every edge, locked | end-of-word rule in every state, mandatory | error during the run, completion only without gaps | DFA with end marker ⊣: δ(q, ⊣) ∈ {yes, no} |
| **2 Reading means forward** | `readsForward` | hidden | end-of-word rule, mandatory | as in stage 1 | as in stage 1 |
| **3 Yes states** | `acceptingStates` | hidden | double circle; without a mark it means no | as in stage 1 | complete DFA with a set of final states F |
| **4 Classic DFA** | `classic` | hidden | double circle | **silent no** | partial DFA: missing transitions lead into an imagined trap |

The order follows the project owner's wish: first the always-identical action disappears. It carries no information. Then the end-of-word rule becomes a marking of the state. Finally you may leave out missing cases. The trap state must be known beforehand (stage 3, L38). Then you understand the silent no as a shortcut for a trap you no longer write down.

**Display per stage:**

| Place | Stage 1 | Stage 2 | Stage 3 | Stage 4 |
|---|---|---|---|---|
| **Graph, edge** | „Blüte → vorwärts“ (Blossom → forward) (action faded, with a lock, tooltip „Beim Lesen geht der Panda immer ein Feld weiter.“ (When reading, the panda always moves one cell on.)) | „Blüte“ | „Blüte“ | „Blüte“ |
| **Graph, end of word** | **End-of-word flag** on every state: a short arrow pointing outward with „Ende: Ja“ (End: Yes), „Ende: Nein“ (End: No) or dashed „Ende: ?“ (End: ?). Tapping toggles it. | as in stage 1 | **double circle** for yes states, no flags | double circle |
| **Table, cells** | „vorwärts, weiter mit B“ (forward, continue with B) | „weiter mit B“ | „weiter mit B“ | „weiter mit B“ or empty: „– (Nein)“ (– (No)) |
| **Table, column „bei Wortende“ (at end of word)** | choice „Ja“ (Yes), „Nein“ (No) or „?“ | as in stage 1 | the same column as a toggle „Ja-Zustand“ (Yes state) | as in stage 3 |
| **Debugger at the end** | The end-of-word rule used lights up like a used rule: „Wort zu Ende. In ‚gerade‘ gilt: Ja.“ (Word ended. In 'even': yes.) | as in stage 1 | „Wort zu Ende. ‚gerade‘ ist ein Ja-Zustand, also: Ja.“ (Word ended. 'even' is a yes state, so: yes.) | additionally for the silent no: „Keine Regel für ‚leer‘. Also: Nein.“ (No rule for 'empty'. So: no.) |
| **Help** (ADR-038) | explains symbol, forward, end-of-word rule | explains why „vorwärts“ is missing | explains the double circle | explains the silent no and the trap state saved |

The end-of-word flag deliberately replaces shared "yes" and "no" nodes with edges from every state. Such edges would cross and overload the graph (drawback of variant 2). The flag visibly belongs to **its** state. In stage 3 it becomes the double circle without the graph being rearranged.

**Transition between stages in the learning path:** if the help stage changes from one level to the next, the level shows a card „Neu in diesem Level“ (New in this level) when first opened. It shows the same small automaton before and after, for example a flag „Ende: Ja“ and next to it the double circle, with one sentence of explanation. The card is then available in the help.

### 3.5 Switching: for learners, for level authors, in the sandbox

"Switching easily" has three sides. For all of them: **one field is enough**, and the automaton is kept when switching.

**Level authors** set a field `acceptor.stage` (help stage) in the level. In the level editor this is a selection with the four stages and their short descriptions. Nothing more is needed. A pure core function `acceptorRules(stage)` derives all individual rules from it: `showReadMove`, `endOfWord: 'decide' | 'defaultReject'`, `missingRule: 'error' | 'reject'` and `completeToFinish`. So there is exactly one place where the stages are defined. Engine, checker, diagnostics and UI only ask this function. The stages of the built-in levels can be shifted by changing `stage` in `builtin-levels.json`, without code.

**Learners** can **switch on extra help**, but never go below the level's stage. The toggle „Mehr Hilfe anzeigen“ (Show more help) in the program area shows:

- the forward step on every edge,
- the end-of-word flags instead of the double circles (they are the same data and can be edited there as well),
- in stage 4 the silent no: missing rules appear dashed as „→ Nein“ (→ No).

The toggle changes only the display, never the result of a run. It is a device setting like the animation speed. It does not belong to the project and changes no hash. Hiding help below the level's stage is not intended. Otherwise you could skip the end-of-word rules in stage 1, which are the whole point there (open question F11).

**Sandbox** (from rollout phase 2, F7): the help stage is a selection in the program area and is stored in the project. When switching, the automaton is kept:

| Switch | What happens |
|---|---|
| 1 ↔ 2 | display only |
| 2 → 3 | Decided end-of-word rules become markings. Open ones („?“) count as no from now on. |
| 3 → 2 | Markings become end-of-word rules. States without a marking show „Nein“, because in stages 3 and 4 the editor stores `accepting: false` explicitly. |
| 3 → 4 | Nothing changes. Missing rules are allowed from now on. |
| 4 → 3 | Missing rules report `ACCEPTOR_INCOMPLETE`. A button **„Fangzustand ergänzen“ (Add trap state)** creates a state „Falle“ (Trap): not a yes state, one rule „egal → Falle“ (any → Trap). All missing cases lead there. The language stays the same, and the step can be undone. |

The button „Fangzustand ergänzen“ is also available in levels of stages 1 to 3 as soon as rules are missing. It follows the pattern of „In Einzelschritte aufteilen“ (Split into single steps) (PD-011): visible, one click, undoable, never automatic.

**Storage of the attribute `accepting`:** in stages 1 and 2 the editor creates new states **without** `accepting` („?“), because there you are supposed to decide. In stages 3 and 4 it creates them with `accepting: false`. For acceptors the canonical form keeps `accepting: false`, because it means "decided: no". Mealy automata do not have the field (`ACCEPTING_ON_MEALY`).

---

## 4. Accepting a language

### 4.1 Level as language, test worlds as example words

An acceptor level describes a language, for example: "All beds with an even number of blossoms." Its test cases are **example words with an expected verdict**:

```
Language: "even number of blossoms"     verdict expected  your automaton
  (empty word)                           yes               yes   ok
  B                                      no                no    ok
  B.B                                    yes               no    WRONG  <- counterexample
  ..                                     yes               yes   ok
```

- In the UI the test cases are called **„Beispielwörter“ (Example words)**. Positive examples belong to the language, negative ones do not. Every level needs both kinds.
- Every word is a separate run on its own snapshot, with the same automaton (PD-002). Every word can be debugged individually.
- Message at the end: „Dieses Wort gehört zur Sprache. Dein Automat sagt: Nein.“ (This word belongs to the language. Your automaton says: no.) The verdict is always shown as text, never only as a color.
- PD-007 allows at most 10 test worlds. That is not enough for languages. Proposal for acceptor levels: **up to 63 example words**. With two symbols these are exactly all words up to length 5 (1 + 2 + 4 + 8 + 16 + 32). With three symbols there are 40 words up to length 3. The list is compact; tabs as for test worlds do not fit.

### 4.2 Additional words up to length n

One wish is to generate all words up to a length `n` automatically. Where would the expected verdict come from?

- **From a hidden reference solution?** No. Reference solutions do not belong in the level pack (PD-003), and hidden grading tests are a non-goal of v1.
- **From a language description that the engine evaluates** (pattern, regular expression)? That would be a separate small language with a parser. See the exclusions in section 6.
- **Recommendation:** generation happens only **in the level editor**. „Wörter bis Länge n ergänzen“ (Add words up to length n) creates all missing words (n ≤ 5 with two symbols, n ≤ 3 with three symbols). The author sets their verdict by hand, or the editor takes it from an acceptor of her own in her project. What is stored is an **explicit, visible list**. Nothing is generated at runtime.

### 4.3 Viewing the language of your own automaton

In addition there is an exploration tool, **„Was dein Automat sagt“ (What your automaton says)**. It runs the learners' automaton over all short words: up to length 4 with two symbols (31 words), up to length 3 with three symbols (40 words). Every word needs at most 4 steps; the result is there instantly. It appears in two columns: „sagt Ja“ (says yes) and „sagt Nein“ (says no). The tool needs no expected verdicts. This makes "language = set of accepted words" visible, and learners find counterexamples themselves. Longer words are checked with „Eigenes Wort testen“ (Test your own word) (section 2.3).

### 4.4 Why finitely many words do not prove the language

As with PD-003: **passed example words only show that the automaton decides correctly on these words.** The language itself is usually infinite. An automaton can judge all 63 words up to length 5 correctly and fail on a word of length 6, for example if it checks "at most five blossoms" instead of "an even number of blossoms". The UI therefore never says "language proven", but „Alle Beispielwörter richtig beurteilt“ (All example words judged correctly). A glossary hint invites you to look for a counterexample.

*Technical note for teachers and a possible later extension:* for complete DFAs, equivalence is decidable. If two DFAs have `r` and `s` states and judge all words up to length `r + s − 2` the same way, they recognize the same language. With a limit on the number of states, an example list could therefore actually be conclusive. This remains optional (section 6).

### 4.5 Describing the language

- `metadata.description` describes the language in child-friendly language as before. Location tests (ADR-034) are dropped; instead a test checks the example words (section 5.9).
- Optionally there is `metadata.languageNotation`, a **pure display text** for older learners, for example `{ w | w beginnt mit B }` ({ w | w starts with B }) or `B…`. It is **never evaluated**.

---

## 5. Required changes per layer

### 5.1 Domain model and engine (`core`, `simulation`; module boundaries per ADR-019 unchanged)

```ts
// src/core/types.ts (sketch)
export const SENSORS = ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'onBlossom', 'blossomKind'] as const
export const BLOSSOM_KINDS = ['pink', 'white'] as const          // 'pink' = default kind
export type BlossomKind = (typeof BLOSSOM_KINDS)[number]
export type SensorValue = boolean | 'none' | BlossomKind
export const SENSOR_DOMAINS: Readonly<Record<SensorId, readonly SensorValue[]>> // blossomKind: none, pink, white
export type ConditionValue = SensorValue | 'any'

export interface BlossomCell extends Cell { readonly kind?: BlossomKind }  // missing = 'pink'
// World.blossoms: readonly BlossomCell[]

export type AutomatonKind = 'mealy' | 'acceptor'
export interface Automaton {
  readonly kind?: AutomatonKind        // missing = 'mealy'
  readonly startStateId: string
  readonly states: readonly AutomatonState[]
  readonly transitions: readonly Transition[]
}
export interface AutomatonState {
  readonly id: string
  readonly name: string
  readonly selectedSensors: readonly SensorId[]   // acceptor: exactly ['blossomKind']
  readonly accepting?: boolean                    // acceptor only; missing = not decided yet
}

export type WordSymbol = 'none' | BlossomKind
export type Word = readonly WordSymbol[]
export type Verdict = 'accept' | 'reject'
export type LevelMode = 'program' | 'direct' | 'acceptor'
export type AcceptorStage = 'explicit' | 'readsForward' | 'acceptingStates' | 'classic'
export interface AcceptorRules {
  readonly showReadMove: boolean
  readonly endOfWord: 'decide' | 'defaultReject'
  readonly missingRule: 'error' | 'reject'
  readonly completeToFinish: boolean
}
export function acceptorRules(stage: AcceptorStage): AcceptorRules   // the only definition of the stages
```

- **Sensor with three values:** sensor values are `boolean` today. New is `SENSOR_DOMAINS`. All places that compute with `2^k` assignments today (coverage, overlap, table) then compute with the product of the value ranges. `blossomKind` comes **last** in the canonical sensor order. Existing automata thus keep their hashes.
- `src/core/word.ts` (new): `wordWorld(word): World` and `readWord(world): Word | undefined`. The second function serves display and tests.
- `src/core/automaton.ts`: validates depending on `kind` and, for acceptors, with the context `{ alphabet, stage }` from the level or the sandbox project (section 5.2). `transitionsOverlap`, `sensorAssignments` and reachability are reused.
- `src/simulation/run.ts` and `headless.ts`: end check before every step and handling of missing rules per `acceptorRules` (3.3). The run result additionally contains `haltReason: 'stopState' | 'endOfWord' | 'noRule'` and `verdict?`.
- `src/simulation/step.ts`: the step itself does not change. An acceptor step is an ordinary step with one `move` action. The only new thing is the sensor `blossomKind` in sensor evaluation.
- `src/simulation/history.ts`: snapshots carry the read position (index in the word), so that the debugger can step backward exactly (ADR-028).
- `src/core/automaton-commands.ts`: new `addTrapState(a, ids, alphabet)` for „Fangzustand ergänzen“ (3.5), following the pattern of `splitActions`.
- **Canonical form and hashes (ADR-020):** the canonical form omits default values (`kind: 'mealy'`, blossom kind `pink`). Then all existing automaton, world and level hashes stay the same, and existing test results stay valid. For acceptors, `accepting: false` is kept (3.5).

### 5.2 Diagnostics (new codes, only added, never renamed)

| Code | Severity | Phase / place | Meaning |
|---|---|---|---|
| `ACCEPTOR_SENSOR_NOT_ALLOWED` | error | automaton, phase 1 | A state selects sensors other than exactly `blossomKind` |
| `ACCEPTOR_ACTION_NOT_ALLOWED` | error | automaton, phase 1 | The action of a transition is not exactly `move` |
| `ACCEPTOR_STOP_NOT_ALLOWED` | error | automaton, phase 1 | Transition to `STOP` in an acceptor |
| `ACCEPTING_ON_MEALY` | error | automaton, phase 1 | `accepting` on a state of a Mealy automaton |
| `SYMBOL_NOT_IN_ALPHABET` | warning | automaton with context | A rule names a symbol that does not occur in the level's alphabet; it never applies |
| `ACCEPTOR_INCOMPLETE` | warning | automaton, phase 2, stages 1–3 only | The rule for a symbol in a state is missing (`stateId`, `symbol`); offers „Fangzustand ergänzen“ |
| `END_OF_WORD_UNDECIDED` | warning | automaton, phase 2, stages 1–2 only | A state has no end-of-word rule yet (`stateId`); also a runtime error if a word ends there |
| `NO_ACCEPTING_STATE` | warning | automaton, phase 2 | No accepting state is reachable; the automaton always says no |
| `AUTOMATON_KIND_MISMATCH` | error | level check | The kind of automaton does not match the level's `mode` |
| `DUPLICATE_WORD` | error | level | The same example word appears twice in the list |
| `NO_POSITIVE_EXAMPLE` / `NO_NEGATIVE_EXAMPLE` | warning | level | The language is covered from one side only |

- `ACCEPTOR_INCOMPLETE` and `END_OF_WORD_UNDECIDED` are **warnings**, not errors. This is a change from the first version. It lets you try a half-finished automaton on individual words, as with `INCOMPLETE_COVERAGE` in Mealy mode. They still prevent completion in stages 1 to 3 (3.3).
- In acceptor mode, `STOP_UNREACHABLE` and `INCOMPLETE_COVERAGE` are dropped. Severities stay fixed per code. The help stage only decides **whether** a code is reported.
- Word length (≤ 40) and word count (≤ 63) report `LIMIT_EXCEEDED` with `wordLengthMax` and `wordsMax` respectively.
- Every new code gets `diagnostic.<CODE>.title/detail` (existing i18n test). Graph and table show the diagnostics on the same elements (PD-006). `END_OF_WORD_UNDECIDED` is shown at the end-of-word flag or in the column „bei Wortende“.

### 5.3 Level schema, success and result

Proposal for an acceptor level:

```json
{
  "format": "pandomat-level", "schemaVersion": 2,
  "id": "L37-gerade-bluetenzahl", "revision": 1, "mode": "acceptor",
  "metadata": { "title": "Gerade viele Blüten", "difficulty": 3,
                "description": "Sag Ja, wenn im Beet gerade viele Blüten liegen.",
                "languageNotation": "{ w | Anzahl B in w ist gerade }" },
  "acceptor": { "alphabet": ["none", "pink"], "stage": "acceptingStates" },
  "words": [
    { "id": "w0", "word": [], "expected": "accept" },
    { "id": "w1", "word": ["pink"], "expected": "reject" },
    { "id": "w2", "word": ["pink", "none", "pink"], "expected": "accept" }
  ],
  "hints": ["..."]
}
```

- With `mode: "acceptor"`, `acceptor` and `words[]` replace the field `testCases[]`. A `oneOf` in the schema governs this. Criteria such as `pandaAt` make no sense for beds. A separate field `expected` is clearer than a criterion `{type: "verdict"}` next to the then pointless mandatory criterion `haltedNormally`.
- `acceptor.alphabet` always contains `none` and at least one blossom kind. With `["none", "pink"]` the symbols are called „leer“ (empty) and „Blüte“ (blossom) in the UI, with three symbols „leer“, „rosa“ (pink) and „weiß“ (white).
- `acceptor.stage` is the help stage (3.4). Changing the stage changes completion rules and therefore creates a new revision (ADR-037).
- The first word in the list is the **main word**. It is shown on opening (corresponds to `role: main`). All words are required (`completed` per PD-004 only when all have passed and, in stages 1 to 3, no case is open).
- Result per word (supplement to `diagnostics-and-run-status.md` §8): `pass` if verdict = expected verdict, otherwise `fail` with `verdictMismatch: { expected, actual }`. A run without a verdict (`error`) is `fail` with the error code. `cancelled` stays as before.
- The project (`project-v1`) carries the automaton with `kind` and, in the sandbox, alphabet and help stage. The automaton schema (`automaton-v1.schema.json`) gets `kind` and `accepting`, the world schema `blossoms[].kind`.

### 5.4 Schema version and migration (ADR-012, ADR-021)

- ADR-035 still added new optional fields to v1, because v1 was unreleased. Since then there is the release candidate `1.0.0-rc.1`. A new `mode` value and a new shape of test cases would make older installations fail with an unclear `SCHEMA_VIOLATION`.
- **Recommendation:** level, automaton, project, pack and backup get schema version 2. The migration `migrate<Format>V1ToV2` is an identity plus a new version number for all existing data, with before/after fixtures in `fixtures/migrations/`. Older app versions then clearly reject v2 with `UNSUPPORTED_SCHEMA_VERSION`.
- **Blossom kinds in v2 right away:** even if chapter 9 comes later, `blossoms[].kind`, the sensor `blossomKind` and `acceptor.alphabet` already belong in schema version 2. Otherwise chapter 9 would need another format version with its own migration.
- The project owner accepted the recommendation "after 1.0, as M9" (F8). A v1 extension is therefore not needed.

### 5.5 Level checker (`src/simulation/level-checker.ts`)

- `checkLevel` branches on `levelMode`. New is `checkWord(automaton, entry, rules)`: it generates the world with `wordWorld`, runs the automaton per `acceptorRules(stage)` and compares the verdict. If the verdict is wrong, it returns `fail` with `verdictMismatch`.
- Before the run, the checker checks the kind of automaton (`AUTOMATON_KIND_MISMATCH`). After all words, in stages 1 to 3 it checks the completion rule (3.3).
- New is `languageSample(automaton, alphabet, maxLength, rules)` for the view „Was dein Automat sagt“ (4.3), also pure and headless.

### 5.6 UI

| Area | Change |
|---|---|
| **Transition table** (main editor on phones, ADR-010) | Classic DFA table: one row per state, columns „Start“, one column per symbol of the alphabet („bei Blüte →“ (on blossom →), „bei leer →“ (on empty →), or „bei rosa“, „bei weiß“, „bei leer“) with a selection of the next state, column „bei Wortende“. Contents of the cells and the end-of-word column per help stage as in 3.4. No sensor picker. „egal“ appears as a merged cell. |
| **Graph** (React Flow, ADR-009) | Per help stage, end-of-word flags or double circle, forward on the edge visible or not (3.4). Start arrow as before, no stop node. Parallel edges to the same target are merged into one edge with „rosa, weiß“. The automatic layout (ADR-039) does not rearrange the flags. Table and graph edit **one shared model**. |
| **Debugger** | Word bar above the world: the part already read dimmed, the current symbol marked (read head), the rest normal, wrapped for long words. Path of states `gerade –B→ ungerade –.→ ungerade` (even, odd). Message at the end per help stage (3.4). With the silent no, the unread rest stays visible. Single step and backward step as before. |
| **World** | For beds wider than the view, the camera follows the panda (2.3). Two blossom kinds of the same size (2.4). |
| **Learning mode** | List of example words instead of test world tabs, with expected verdict, result and „Debuggen“ (Debug). When the chosen word is judged right, the other words are checked at once (PD-051). Tools „Was dein Automat sagt“ and „Eigenes Wort testen“. Toggle „Mehr Hilfe anzeigen“ (3.5). Card „Neu in diesem Level“ when the stage changes. |
| **Level editor** | **Word editor instead of world editor:** one button per symbol of the alphabet, plus „Zeichen löschen“ (Delete symbol), a yes/no toggle, „Wörter bis Länge n ergänzen“. Selection of alphabet and help stage. The preview shows the generated world. Mode selection extended by „Sprache erkennen (Akzeptor)“ (Recognize a language (acceptor)). Changing the mode after work has begun creates a new revision. |
| **World editor** (Mealy) | The tool „Blüte“ gets a kind selection „rosa“ / „weiß“. |
| **Sandbox** | Rollout phase 2: selection of the kind of automaton. In acceptor mode, a word input replaces the world editor. Selection of alphabet and help stage (3.5). |
| **Feedback** (ADR-035) | „Fast!“ (Almost!) with the counterexample or the case still open. On full success, the usual completion with confetti. No points or stars (PD-009). |

Switching between Mealy and acceptor in an existing project is **not** intended. The kind is fixed on creation; conversion would be unnecessary complexity. Switching the **help stage**, by contrast, is possible at any time (3.5).

### 5.7 Learning path: chapter 8 „Wörter und Sprachen“ and chapter 9 „Bunte Beete“

Chapter 8 follows „Labyrinthe“ (Mazes) on the main path (F1 accepted). Chapter intro: „Der Panda liest ein Beet und sagt am Ende Ja oder Nein.“ (The panda reads a bed and says yes or no at the end.) Within the chapter the help stage only rises.

| No. | Level ID (proposal) | Language | Mode / help stage | Reference DFA | New terms |
|---|---|---|---|---|---|
| 1 | `L33-ja-oder-nein` | contains a blossom (verdict via facing direction) | Mealy (bridge) | 2 states + `STOP` | word, symbol |
| 2 | `L34-das-erste-zeichen` | starts with a blossom | stage 1 | 3 (start, yes trap, no trap) | acceptor, end-of-word rule |
| 3 | `L35-irgendwo-eine-bluete` | contains at least one blossom | stage 1 | 2 | language |
| 4 | `L36-das-letzte-zeichen` | ends with a blossom | stage 2 | 2 | reading means forward; answer only at the end |
| 5 | `L37-gerade-bluetenzahl` | even number of blossoms (empty word: yes) | stage 3 | 2 | accepting state (double circle), empty word |
| 6 | `L38-keine-zwei-luecken` | no two empty cells next to each other | stage 3 | 3 (one of them a trap state) | trap state |
| 7 | `L39-nur-blueten` | only blossoms, no gap | stage 4 | 1 (instead of 2 with a trap state) | silent no |
| 8 (puzzle) | `L40-genau-zwei-blueten` | exactly two blossoms | stage 4 | 3 | counterexample |
| 9 (puzzle) | `L41-abwechselnd` | blossom and empty always alternate | stage 4 | 3 | – |

L39 directly shows the benefit of the silent no: in stage 3 this language would need a trap state for "empty". With the silent no, a single yes state with the rule "blossom → stay here" is enough. The card „Neu in diesem Level“ shows both solutions side by side.

Chapter 9 „Bunte Beete“ introduces the sensor „Blüte?“ (2.4). It can come later as a separate step (7.1).

| No. | Level ID (proposal) | Task / language | Mode / help stage | Reference | New terms |
|---|---|---|---|---|---|
| 1 | `L42-nur-die-weissen` | In a row, pick only the white blossoms, then stop | Mealy | 1 state + `STOP` | sensor „Blüte?“, blossom kind |
| 2 | `L43-eine-weisse-dabei` | contains a white blossom | stage 3 | 2 | third symbol; the table has three columns |
| 3 | `L44-nach-weiss-kein-rosa` | after a white blossom no pink one follows | stage 4 | 2 | – |
| 4 | `L45-keine-gleichen-nachbarn` | two equal blossoms never lie directly next to each other | stage 4 | 3 | – |
| 5 (puzzle) | `L46-zwei-mal-gerade` | an even number of pink **and** an even number of white blossoms | stage 4 | 4 | remembering two things at once |

L43 deliberately goes back to stage 3. With the new symbol, you should write every case down completely once and see the third column. The rule "the stage only rises" therefore applies **per chapter**.

Example L37 (stage 3), graph and table (state names „gerade“ (even) and „ungerade“ (odd); symbols „Blüte“ (blossom) and „leer“ (empty)):

```
          leer                    leer
         +----+                  +----+
         v    |      Blüte       v    |
  --> (( gerade )) ----------> ( ungerade )
                  <----------
                     Blüte
```

| State | Start | on „Blüte“ | on „leer“ | Yes state |
|---|---|---|---|---|
| gerade | yes | continue with ungerade | continue with gerade | yes |
| ungerade | | continue with gerade | continue with ungerade | no |

The same automaton in stage 1, for comparison:

```
             leer → vorwärts                    leer → vorwärts
               +----+                              +----+
               v    |     Blüte → vorwärts         v    |
  -->   ( gerade ) ------------------------->  ( ungerade )
           |       <-------------------------      |
           v          Blüte → vorwärts             v
       Ende: Ja                                Ende: Nein
```

- Every level gets a reference automaton (PD-003), a panda line and at least two graded hints (ADR-035).
- The coverage rules from PD-008 (all actions and sensors, torus edge crossing) continue to apply **only to Mealy levels**. Acceptor references do not count for them. The sensor `blossomKind` must be used by at least one Mealy reference (L42).
- For the new chapters only `learn-path.json` changes; the learning path map is computed (ADR-035).

### 5.8 Glossary (in-app) and developer glossary

- `src/content/glossary.json` (in-app glossary): new entries `wort`, `zeichen`, `alphabet`, `sprache`, `akzeptor`, `wortende-regel`, `akzeptierender-zustand`, `wortende`, `leeres-wort`, `fangzustand`, `stilles-nein`, `gegenbeispiel`, `bluetensorte`.
- `docs/development/glossary.md` (developer glossary): word `word`, symbol `symbol` (`none`/`pink`/`white`), alphabet `alphabet`, language `language`, acceptor `acceptor` (`kind: 'acceptor'`), accepting state / yes state `accepting`, end-of-word rule (representation of `accepting` in stages 1–2), verdict `verdict` (`accept`/`reject`), example word `words[]`, main word, end of word `endOfWord`, silent no `noRule`, help stage `stage` / `acceptorRules`, trap state `trapState` (documentation and the command `addTrapState` only, no field), blossom kind `BlossomKind`, sensor „Blüte?“ `blossomKind`.
- **Distinguishing terms:** "stop" remains exclusively the Mealy stop state. In acceptor mode it is called "word read to the end", not "stop". "Help stage" (3.4) is something different from "rollout phase" (order of implementation, 7.1).

### 5.9 Tests

- **Golden:** new `fixtures/golden/acceptor-cases.json`. It contains:
  - `wordWorld` for the empty word, length 1 and length 40,
  - runs with a verdict in all four help stages,
  - the boundary "end check is not a step",
  - `END_OF_WORD_UNDECIDED` and `NO_MATCHING_TRANSITION` in stages 1 to 3 and the silent no in stage 4,
  - a backward step across the end of the word,
  - all new diagnostic codes. Error codes are compared as a sorted set.
- **Sensor „Blüte?“:** golden cases in `automaton-cases.json` and `engine-cases.json` for all three values, coverage with three values, `pickBlossom` of each kind, `placeBlossom` plants pink, `blossomAt` with and without `kind`.
- **Reference levels:** `tests/golden/reference-levels.test.ts` runs every acceptor reference automaton against all example words, with the help stage of its level and without a warning.
- **Quality test against sham levels:** the trivial automata "always yes" and "always no" must **fail** every built-in acceptor level. In addition, a test checks that every level really separates the language of its description. It compares the reference with a hand-written predicate in the test over all words up to length 6 (with three symbols up to length 4).
- **Help stages:**
  - `acceptorRules` is the only source; a test checks the table from 3.4.
  - Property test: for random incomplete acceptors, the automaton in stage 4 judges all words up to length 6 the same way as after „Fangzustand ergänzen“ in stage 3.
  - Switching stages per 3.5 loses no information (there and back).
  - Content test: within a chapter, the help stage never decreases.
- **Unit:** validation per `kind` and help stage, hash stability for existing Mealy automata and worlds without a blossom kind (5.1), migrations v1→v2 with fixtures, world at most `wordLengthMax + 2` wide.
- **E2E:** solve an acceptor level completely in the table and in the graph, one each in stage 1 and stage 4; toggle end-of-word flags; „Mehr Hilfe anzeigen“; „Fangzustand ergänzen“; debug a counterexample; a word with 40 symbols on the phone viewport 360 × 800; axe for all new views.
- **Visual:** baselines for the second blossom kind, the word bar and the graph in stage 1 and stage 3.
- **Learning content:** readability, terms and hints as in `tests/golden/learn-path.test.ts`.

### 5.10 Accessibility (PD-010) and i18n (ADR-023)

- The word bar has a text alternative: „Wort: Blüte, leer, Blüte. Gelesen: 2 von 3 Zeichen. Zustand: ungerade.“ (Word: blossom, empty, blossom. Read: 2 of 3 symbols. State: odd.) Changes during single-stepping are announced by an `aria-live` region.
- A yes state is recognizable **not only** by the double circle. It has text in its accessible name („gerade, Ja-Zustand“ (even, yes state)) and a symbol with sufficient contrast. The end-of-word flag is a toggle named „Wortende in ‚gerade‘: Ja“ (End of word in 'even': yes).
- The two blossom kinds differ in shape and color. Their name is in the text alternative of the world.
- Verdict and result are always shown as text; color is only additional. Word editor, yes toggle, flags and „Mehr Hilfe anzeigen“ are fully keyboard-operable, touch targets at least 44 × 44 px.
- All texts go through i18n keys, for example `symbol.none`, `symbol.blossom`, `symbol.pink`, `symbol.white`, `sensor.blossomKind`, `verdict.accept`, `verdict.reject`, `acceptor.stage.<stage>`, `acceptor.endOfWord`, `acceptor.moreHelp`, `automaton.kind.acceptor`, `word.empty` („leeres Wort“ (empty word)). Code identifiers stay English. The short notation `B.B` exists only in the documentation. The UI shows symbols and words.

---

## 6. Optional extensions and deliberate exclusions

**Optional, later, each a separate decision:**

| Extension | Benefit | Note |
|---|---|---|
| Level type "find a counterexample" | Learners get a faulty automaton and lay out a word on which it decides wrongly. | needs a verdict without a reference, e.g. via an explicit list; „Eigenes Wort testen“ is the precursor |
| Conclusive check with a state limit (4.4) | "language really recognized" instead of "examples correct" | only with a state limit in the level; risk of a hidden check |
| Equivalence check against the reference, in CI only | checks whether the example list separates the language sufficiently | concerns only the quality of the content, not the learners |
| Third blossom kind (e.g. "red") | alphabet with four symbols | possible without a format change (2.4) |
| Blossom kinds in Mealy mode beyond L42 | for example "sort the blossoms" | `placeBlossom` plants only pink; more would need new actions |
| Acceptor mode in the sandbox | free experimentation | rollout phase 2 (F7) |

**Excluded, with rationale:**

- **NFA:** nondeterminism contradicts the deterministic, atomic step (ADR-003, ADR-007). A debugger with a single path and unambiguous snapshots would no longer be possible. A display as "several pandas at once" would be a project of its own.
- **Regular expressions:** they would need a parser and an evaluator, i.e. a small language of their own. They have no counterpart in the garden world. `languageNotation` stays pure display text. *Amended by PD-081 (2026-12-06): regular expressions come as „Muster“ (patterns) for acceptors in path 4, a small language of the core ([ADR-136](../decisions/ADR-136-patterns.md)); `languageNotation` stays display text.*
- **Minimization, product automaton, complement as algorithms:** upper secondary and university content. Too much for the target audience aged 10 and up. At most as a hint „Kannst du zwei Zustände zusammenlegen?“ (Can you merge two states?).
- **Pushdown automata, Turing machines:** they need memory, or writing and reading in both directions. The Mealy mode with `pickBlossom`/`placeBlossom` could emulate a tape on the finite torus. But that would be a different learning goal and deliberately stays out.
- **Moore automata, ε-transitions:** they bring no learning benefit here.
- **Bonsai as a symbol (variant E):** `move` would change the word; the blossom kinds solve the same problem cleanly.
- **Inventory for blossom kinds:** AGENTS.md excludes an inventory. The panda cannot remember a picked kind, except in a state.

---

## 7. Effort, risks and open questions

### 7.1 Rough effort estimate (working days of a coding agent including review)

| Package | Content | Effort |
|---|---|---|
| P0 Decision | write the PD and ADR; supplement `game-semantics.md`, `diagnostics-and-run-status.md`, `level-and-project-model.md`, PD-003/005/006/007 | 1 |
| P1 Core and simulation | types, sensor with three values, blossom kinds, `wordWorld`, validation per kind and stage, `acceptorRules`, end check, silent no, verdict, history, checker, `addTrapState`, golden fixtures | 5–6 |
| P2 Formats | schemas v2 with blossom kinds, migrations and fixtures, hash stability, import/export, backup | 2 |
| P3 Program UI | DFA table, double circle and end-of-word flags, display per help stage, „Mehr Hilfe anzeigen“, „Fangzustand ergänzen“, word bar with wrapping, camera for long beds, word list, „Was dein Automat sagt“, „Eigenes Wort testen“ | 6–8 |
| P4 Level editor and world | word editor, alphabet and help stage, adding up to length n, mode selection; blossom kind in the world editor, second blossom graphic | 3–4 |
| P5 Content | chapter 8 (9 levels) and chapter 9 (5 levels), references, hints, „Neu in diesem Level“ cards, glossary, readability | 4–5 |
| P6 QA and docs | E2E, axe, visual baselines, manual keyboard check, user manual, `progress.md` | 3 |
| **Total** | | **approx. 24–29** |

Placement: a separate milestone **M9 "Acceptors and languages"** after web version 1.0, independent of M8 (Android). Cut vertically into two rollout phases:

1. **M9a (chapter 8):** first P1 and P2 with one level headless, then table and graph in stage 1 with two playable levels, then stages 2 to 4 and the rest of chapter 8. Format v2 already contains the blossom kinds (5.4).
2. **M9b (chapter 9 and sandbox):** second blossom graphic, sensor „Blüte?“ in the UI, chapter 9, acceptor mode in the sandbox.

### 7.2 Risks

- **Overload:** abstract set concepts for children aged 10 and up. Countermeasure: bridge level, help stages with slow removal of scaffolding, many small examples, „Was dein Automat sagt“, „Mehr Hilfe anzeigen“.
- **Confusing the modes:** "stop" and "yes state", actions and symbols. Countermeasure: separate terms (5.8), a clearly different-looking table, no switching within a project.
- **Stages as special cases in the code:** checks such as "if stage 2 or 3" in many places would make the stages hard to shift. Countermeasure: all places ask `acceptorRules(stage)` only for individual rules, never the stage itself; a lint test searches for comparisons with stage identifiers outside `acceptorRules`.
- **Silent no hides errors:** a forgotten case silently becomes "no" in stage 4. Countermeasure: stage 4 only after the trap state; „Mehr Hilfe anzeigen“ makes missing rules visible; counterexamples reveal the case.
- **Scope creep** toward NFA, regular expressions, minimization and further blossom actions. Countermeasure: record the exclusions explicitly in the PD/ADR.
- **Format break after 1.0:** schema v2 and migrations also cost testing effort for the Mealy data. Countermeasure: identity migration, canonical default values, hash stability test, blossom kinds in v2 right away.
- **False sense of success:** "all example words correct" is read as "language recognized". Countermeasure: wording per 4.4, quality test against sham levels, „Eigenes Wort testen“.
- **Specification drift:** PD-003, PD-005 and PD-006 currently speak only of `STOP`. Without adjustment the normative texts contradict each other.

### 7.3 Open questions to the project owner

Answered on 2026-11-26:

| No. | Question | Answer |
|---|---|---|
| F1 | Place of chapter 8 | main path after „Labyrinthe“, with puzzle levels (recommendation accepted) |
| F2 | Variant 3 (accepting states) instead of yes/no stop? | yes; shown as an end-of-word rule in help stages 1 and 2 (3.2) |
| F3 | Enforce completeness? | at first yes (help stages 1 to 3), silent no allowed later (help stage 4) |
| F4 | Allow the empty word, display „leeres Wort“ | yes (recommendation accepted) |
| F5 | Is the alphabet {blossom, empty} enough? | at first yes; later the sensor „Blüte?“ with more answers (2.4) |
| F6 | "accepting state" with the short form „Ja-Zustand“ (yes state) | yes (recommendation accepted) |
| F7 | Acceptor mode in the sandbox | only in rollout phase 2 (recommendation accepted) |
| F8 | Timing | after 1.0, as M9 (recommendation accepted) |
| F9 | Up to 63 example words per level | yes, for acceptor levels only (recommendation accepted) |
| – | Word length | relax the limit of 18; proposal 40 (2.3, F13) |

New:

| No. | Question | Recommendation |
|---|---|---|
| F10 | Second blossom kind: "pink + white" (the cherry blossom stays) or "red + white" (all blossom images change)? | pink + white; red possible later as a third kind |
| F11 | May learners hide help below the level's stage? | no, only switch extra help on |
| F12 | Completion in stages 1 to 3 only when no case is open, even if all words are correct? | yes |
| F13 | Word length at most 40? | yes |
| F14 | Introduce the sensor „Blüte?“ first in a Mealy level (L42)? | yes |
| F15 | Order of the help stages: first hide forward, then yes states, then silent no? | yes, as in 3.4 |

---

## 8. Decisions needed before implementation

1. **New PD** (next free number, probably PD-012) "Acceptors and languages": scope, world representation and word length (2.2, 2.3), blossom kinds and the sensor „Blüte?“ (2.4), verdict (3.3), help stages and switching (3.4, 3.5), example words and limits (4.1), exclusions (6). Supplements PD-003 (success = correct verdict after reading the word, in stages 1 to 3 without an open case), PD-005 (the end check is not a step, `maxSteps` derived), PD-006 (no `STOP` in the acceptor) and PD-007 (word length, word count, generated beds outside the world limit).
2. **New ADR** "Acceptor as a restricted automaton of the same engine, with help stages". It supplements ADR-003, ADR-004 (fixed sensor in the acceptor) and concretizes the extension point from ADR-015 and `docs/extension-points.md` for sensors with more than two values. It describes format version 2 per ADR-012 and ADR-021.
3. Only then code, in vertical steps with tests, Conventional Commits and updates to `docs/development/progress.md` (AGENTS.md).
