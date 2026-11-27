# Automaton model for learners and developers

A **Mealy automaton** selects exactly one transition from the current state and the sensor values. This transition contains an ordered sequence of actions and a next state. Here the output belongs to the **transition**, not to the state.

## Example

State `S0` activates only `onBlossom`:

| Condition | Actions | Next state |
|---|---|---|
| `onBlossom=true` | `pickBlossom` | `S0` |
| `onBlossom=false` | `move` | `S0` |

The two rules do not overlap, but on a torus world without additional stop logic this example may run forever; the task must therefore include end conditions or step limits. Do **not** use it as a complete reference solution.

## Sensors per state

There are six sensors; a state activates 0–5 of them, because `onBlossom` and `blossomKind` („Bambus?“) ask the same question and are never selected together (PD-033, error `EXCLUSIVE_SENSORS`). The five yes/no sensors give `2^k` assignments for `k` sensors (1 to 32); `blossomKind` has three values (`none`, `pink`, `white`), so it multiplies by 3. `any` covers several combinations without giving up deterministic uniqueness. The editor must detect overlaps; an incomplete transition table can be edited, but produces `NO_MATCHING_TRANSITION` when a case that is actually not covered occurs.

## Action sequences

A rule holds 0–20 actions (PD-011, ADR-091). They run in order on the world as it changes, but the sensors were read once before the first action, and the whole sequence is **one** step: if one action fails, none of them counts. A program level can set `maxActionsPerRule` (usually 1). Then a longer rule is the error `MULTIPLE_ACTIONS`, and „In Einzelschritte aufteilen“ (split into single steps) turns it into a chain of helper states without sensors, one action per rule. Both forms solve the same tasks; the chain only needs more steps and states.

## Stop and status

`Stop` is a reserved terminal state. It ends the run normally. The separate manual stop does not count as level success; neither do errors and the step limit. All actions within one transition are one logical step.
