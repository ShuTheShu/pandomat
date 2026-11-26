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

The learner can activate 0–5 of the five sensors. With `k` sensors there are `2^k` possible Boolean assignments (from 1 to 32). `any` covers several combinations without giving up deterministic uniqueness. The editor must detect overlaps; an incomplete transition table can be edited, but produces `NO_MATCHING_TRANSITION` when a case that is actually not covered occurs.

## Stop and status

`Stop` is a reserved terminal state. It ends the run normally. The separate manual stop does not count as level success; neither do errors and the step limit. All actions within one transition are one logical step.
