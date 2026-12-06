# Normative semantics of the Pandomat engine (v1)

**Binding domain model.** This document defines the logic independently of UI, graphics, framework, speed, and platform. Goal: an unambiguous implementation and reproducible tests.

## 1. Coordinates and topology

`width >= 3`, `height >= 3`; `(0,0)` top left; `x` to the right, `y` downward; directions `north (0,-1)`, `east (1,0)`, `south (0,1)`, `west (-1,0)`; `turnRight` rotates clockwise.

`wrap(n,m) = ((n % m) + m) % m`; every result lies in the valid grid. Movement, direction sensors, and the two target checks when pushing a bonsai use the same wrap operation. Crossing an edge counts **as one step**.

## 2. World state

Every world state has the panda's position/direction, a set of rocks, a set of bonsai coordinates, a set of blossom coordinates (each blossom with a **kind**: `pink` = default cherry blossom, omitted in the format, or `white`, PD-012), and, separately, decorative metadata. There is **exactly one panda**, and no duplicate rocks/bonsais/blossoms per coordinate. A rock excludes panda, bonsai, and blossom on the same cell. Panda and bonsai may never occupy the same cell. A blossom may share a cell with the panda **or** a bonsai (not with a rock). Decorations never change collision logic.

## 3. Sensors

- `rockFront`: rock on the immediately adjacent cell in the facing direction.
- `rockLeft`: rock on the immediately adjacent cell to the left of the facing direction.
- `rockRight`: rock on the immediately adjacent cell to the right of the facing direction.
- `bonsaiFront`: bonsai on the immediately adjacent cell in the facing direction.
- `onBlossom`: a blossom (of any kind) under the panda on its current coordinate.
- `blossomKind` („Bambus?“ (Bamboo?), PD-012): the kind of blossom under the panda: `none`, `pink`, or `white`. It is the only sensor with three answers; conditions are one value or `any`, and coverage counts with the product of the value ranges.

The five other sensors answer yes/no.

`onBlossom` and `blossomKind` ask the same question (is there a blossom under the panda?), so a state never selects both (PD-033, ADR-092; structure error `EXCLUSIVE_SENSORS`). A state therefore selects at most five of the six sensors.

A bonsai does **not** count as a rock for `rockFront`. A blossom lying under a bonsai cannot be detected by an additional sensor before the bonsai has been moved. All sensors look at the same snapshot **before** actions. No sensor returns numbers or inventory contents.

## 4. Actions

`turnLeft` / `turnRight`: only a 90° change of direction; no change of position.

`move`:
1. Determine the adjacent cell in the facing direction with wrap.
2. If there is a rock → error `BLOCKED_BY_ROCK`.
3. If there is a bonsai → determine the next cell behind it with wrap; if there is a rock, bonsai, or panda → error `CANNOT_PUSH_BONSAI`; otherwise move the bonsai to this cell, then the panda to the bonsai's original cell.
4. Otherwise move exactly one step to the adjacent cell.
5. Blossoms are an independent layer on their coordinates; moving/pushing never picks them up, moves them, or destroys them.

`pickBlossom`: if there is a blossom on the panda's coordinate, remove exactly that blossom. Otherwise error `NO_BLOSSOM_HERE`. No inventory is created or increased.

`placeBlossom`: if there is no blossom on the panda's coordinate yet, place exactly one blossom of the default kind `pink`. `pickBlossom` picks up any kind; there is no inventory that remembers a kind. Otherwise error `BLOSSOM_ALREADY_PRESENT`. The action needs **no supply**; any number of different cells can hold blossoms.

**Special case:** A blossom may lie under a bonsai; when the bonsai is pushed, the blossom stays where it is. The panda can pick it up later once it is uncovered. The item is always visible at an unchanged size.

## 5. Automata

A Mealy automaton has unique state IDs, exactly one start state, exactly one built-in terminal stop state with the reserved ID `STOP` (PD-006), for each normal state a **subset** of the six sensors (never `onBlossom` together with `blossomKind`, §3), and transitions with a condition vector, an ordered **sequence of 0–20 actions** (PD-011, ADR-091), and a next state. Sensor conditions for the **selected** sensors are `true|false|any` (for `blossomKind`: `none|pink|white|any`); every transition names each selected sensor of its source state exactly once.

**One action per rule as a level rule.** A program level may set `maxActionsPerRule` (integer 1–20, usually 1). A rule with more actions is then the validation error `MULTIPLE_ACTIONS`, and the program does not start in that level until the rule is split into a chain of states („In Einzelschritte aufteilen“, split into single steps). The engine itself runs any sequence length; the sandbox and levels without the field allow up to 20 actions.

**Sensors a level withholds.** A program level may name the sensors it offers (`allowedSensors`, PD-037, ADR-105). A state that selects another sensor is then the validation error `SENSOR_NOT_AVAILABLE`, and the program does not start in that level. Sensing itself is unchanged: the engine reads every selected sensor as in §3.

Unselected sensors must not influence decisions on transitions. The selected sensors are configurable **per state**. The number of fully specific combinations is the product of the value ranges: 0 selected sensors → at most one consistent unconditional rule; five yes/no sensors → 32; four yes/no sensors and `blossomKind` → 48. Rules with `any` can represent several combinations but must not overlap with other applicable rules.

Overlap test for two rules of the same state: if, for every activated sensor, both values are equal **or** at least one rule contains `any`, the rules overlap. This is an **error in the program definition**.

Unreachable states are a **warning**, not an automatic restructuring.

### 5a. Acceptors (PD-012, ADR-040)

An acceptor (`kind: "acceptor"`) is a restricted automaton of the same engine: every normal state selects exactly `blossomKind`, every transition has exactly the action `move`, and `STOP` is not a target. States have `accepting` (`true` = yes state, `false`, or missing = still open). It runs on a **flower bed** `wordWorld(word)`: word in row 1 starting at `x = 0`, panda at `(0,1)` facing east, end-of-word cell at `x = n`, rock at `x = n + 1`, width `max(3, n + 2)`, height 3; flower beds are generated and not bound to the world size 20 (at most 40 symbols).

Procedure, depending on the level rule „Mit Falle“ / „Ohne Falle“ (`acceptorRules(trap)`, PD-076):

1. **Before and after every step** (not a step of its own): if the panda stands in front of the rock (`rockFront`), the word has ended. `accepting: true` → `haltedNormally`, verdict `accept`; `false` → verdict `reject`; missing → „Mit Falle“: runtime error `UNDECIDED_AT_END_OF_WORD`; „Ohne Falle“: verdict `reject`.
2. Otherwise an ordinary atomic step according to §6. If no transition matches: „Mit Falle“ `NO_MATCHING_TRANSITION`; „Ohne Falle“ `haltedNormally` with verdict `reject` and reason `noRule` (the rule says „Nein“; the rest of the word is not read).

A word of length `n` needs at most `n` steps; every run is guaranteed to end.

### 5b. Several next states and jumps (PD-079, ADR-135)

A level, project or sandbox may allow **nondeterminism** for acceptors (`acceptor.nondeterminism`): `nextStates` allows several rules for one symbol in one state (an NFA), `jumps` also allows **jumps** – a rule without an action that reads nothing (`actions: []`, `blossomKind: any`; an ε-transition). Both are always „Ohne Falle“ (`acceptorRules(trap, nondeterminism)`); Mealy programs stay deterministic, and without the level rule several rules for one symbol stay the error `OVERLAPPING_TRANSITIONS` and a jump is the error `JUMP_NOT_ALLOWED`.

**Runs.** A run for the first k symbols of a word is a sequence of states from the start state in which each next state follows by a rule for the symbol read, with jumps in between. The automaton says **Ja if at least one run reads the whole word and ends in a state with `accepting: true`**; for Nein every run must fail – end in another state, or be over because its state has no rule for the next symbol. „Lauf“ (run) keeps its meaning: a deterministic acceptor has exactly one run.

**All runs at once („Alle Läufe“, the default).** The simulation follows a **set of states**:

1. The **start set** is the start state plus every state its jumps reach (the jump closure: a fixpoint, so jump cycles end).
2. **Before and after every step:** if the panda stands in front of the rock, the word has ended: verdict `accept` if a state of the set has `accepting: true`, else `reject` (`haltedNormally`, reason `endOfWord`).
3. If the set is empty before the end of the word, the simulation ends with `reject` (reason `noStateLeft`); the rest of the word is not read.
4. Otherwise **one step**: every state of the set takes every rule for the symbol under the panda; the next set is their next states plus their jump closure. A state without such a rule drops out. The panda moves one cell – one `move` for the whole step, on one working copy of the world.

The set after k steps is exactly the set of the ends of all runs for the first k symbols, so the procedure decides the rule of acceptance. Sets are kept in the **order of the states in the program**, moves in the order of the set and of the rules in the program. For the run shown after Ja, every state of a set keeps one predecessor – the first rule that reached it in this order, else the first jump; following them back from the first Ja-state of the last set gives one run to Ja, always the same for the same word. The predecessors are display data only.

**Choose yourself („Selbst wählen“).** The simulation follows **one** run. A step takes the state and a **choice**: one of the rules for the symbol under the panda or one of the jumps, in program order; with exactly one candidate the choice is implicit. A jump is a step of its own that does not move the panda. With no candidate before the end of the word the run is over (`haltedNormally`, verdict `reject`, reason `runOver`); at the end of the word the run ends in its state (reason `endOfWord`) – with jumps left, ending there is itself a choice. Its verdict is the verdict of **this run**, not of the automaton. The choice is input, so the step stays deterministic and atomic; while a choice is pending the snapshot lists the candidates and a running simulation pauses. „Schritt zurück“ restores the snapshot before the last choice.

### 5c. Patterns (PD-081, ADR-136)

A **pattern** („Muster“) describes a language of an acceptor. It is built from symbol tiles and four operators: one after the other (`X Y`), „oder“ (`X | Y`), „beliebig oft“ (`X*`: any number of copies of `X` one after the other, **including none**) and brackets, which only group. `*` binds tighter than one after the other, which binds tighter than `|`; `X**` is `X*`. A pattern is stored as letters (`L` „Lücke“, `B` „Bambus“, `W` white bamboo) and operators, at most 40 tokens. A pattern that does not parse („Nach „oder“ fehlt etwas.“, an unclosed bracket, a symbol outside the alphabet …) has no language and cannot run.

**A word fits a pattern** if it is in the pattern's language in the usual sense of regular expressions. The app decides this with the **position automaton** of the pattern: the start state („Anfang“) and one state per symbol tile, named by its place „1“, „2“ … from the left. A rule for a symbol leads from a state to every tile of that symbol that may come next; a tile that may end the pattern is a Ja-state, and the start is a Ja-state if the pattern fits the empty word. It has several next states but no jumps and runs with the set semantics of §5b: **the lit tiles** after k symbols are exactly the tiles the k-th symbol may have been, the empty set ends the word early with Nein („Kein Platz mehr im Muster“, reason `noStateLeft`), and at the end of the word the verdict is Ja if a lit tile is a Ja-state (or nothing was read and the pattern fits the empty word).

**A written pattern is correct** for a level if it fits exactly the words of the level's language: the listed words with their Ja/Nein **and** every other word, decided by comparing its position automaton with the one of the level's reference pattern (`acceptorsEquivalent`). If they differ, the shortest differing word (the first in length-then-alphabet order) is the feedback.

**Building the automaton** of a pattern from blocks (path 4, chapter 3; „Automat bauen“ in the sandbox) gives each block one start and one end state: a tile reads its symbol from start to end; one after the other is a jump from the end of the first to the start of the second; „oder“ is a new start with a jump to each start and a jump from each end to a new end; „beliebig oft“ is a **new** state that is start and end, with a jump into the block and a jump from its end back. The result accepts exactly the words that fit; a level checks the language of the learner's automaton, not this construction.

## 6. Atomic execution of a transition

1. Check that the status is `running` or a step was explicitly requested, and that the current state is normal.
2. Read all selected sensors once from the world snapshot.
3. Determine exactly one matching transition. None → runtime error `NO_MATCHING_TRANSITION`. More than one is already a validation error `OVERLAPPING_TRANSITIONS` before the start (PD-006); such a program is not started. `AMBIGUOUS_TRANSITION` exists only as a defensive code of the engine API for unvalidated input.
4. Create **one working copy** of the world. Apply the transition's actions (0–20, PD-011) in order to the working copy, each on the result of the previous one. Actions can change the world state; sensors are **not measured again within the same transition**.
5. If an action fails, discard the working copy **completely**; the current state/world stay as before the step, run status `error`, and the error refers to the action/transition and the step index.
6. If everything succeeds, set the next state; record a complete snapshot (including the step counter and relevant engine status data). A transition counts as **one** logical step, even with several actions.
7. When stop is reached, status `haltedNormally` and no further action; if under the step limit, the level checker can check the success criteria.

A `paused` run can be resumed; `stoppedByUser` is not the same as `haltedNormally` and satisfies no `haltedNormally` criterion. If stop has not been reached after `maxSteps` steps, the run ends before the next step with `stepLimitExceeded`, never a success; stop exactly in step `maxSteps` is a normal end (PD-005). A reset takes the defined initial snapshot, not the most recently edited world. Complete status model and all codes: [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md).

## 7. History and determinism

Every snapshot contains at least the world, state ID, step index, execution status, and the associated transition/sensor metadata. A step backward restores the previous snapshot **exactly** and discards the future path, if any, as soon as a new step is executed. A run remembers its end snapshot: jumping back to the last recorded step of a finished run restores how it ended (`haltedNormally`, `error` or `stepLimitExceeded`, with diagnostic or verdict) instead of a paused state, so no step is ever executed from `STOP` or beyond `maxSteps`. v1 has no random world mechanics. The engine can also be tested without canvas or animation.

## 8. World editor validation

The editor must prevent invalid overlaps: panda/rock; panda/bonsai; rock/blossom; rock/bonsai. Allowed: panda/blossom, bonsai/blossom. Changes to size, topology, or position must be validated and optionally confirmed with a preview of the affected objects.

## 9. Golden test requirements

`fixtures/golden/engine-cases.json` provides cases for edges, all directions, sensors, plant pot/bonsai collision, blossom underneath, error rollback, and several actions. `fixtures/golden/nfa-cases.json` provides the cases of §5b: validation with and without the level rule, the sets of every step, the number of runs and the run shown, chosen runs with jumps and jump cycles, and equivalence over sets. `fixtures/golden/automaton-cases.json` provides cases for automaton validation (overlap, coverage, reachability, 0/1/5 sensors, exclusive blossom sensors, action sequences with and without the one-action level rule) and complete runs (halt, missing transition, step limit, rollback, torus). These **acceptance fixtures** are run against the TypeScript engine (`tests/golden/engine-cases.test.ts`, `tests/golden/automaton-cases.test.ts`, `tests/golden/nfa-cases.test.ts`) and recomputed by the independent Python reference in `tools/validate_bundle.py`; the fixtures are never adapted to the code.
