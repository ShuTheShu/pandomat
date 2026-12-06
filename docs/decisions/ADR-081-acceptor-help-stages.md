# ADR-081: Four acceptor help stages, defined only in `acceptorRules(stage)`

**Status:** Superseded by [ADR-133](ADR-133-acceptor-views-and-level-rule.md) (2026-12-06). Originally accepted 2026-11-26 (concept accepted by the project owner, implementation details by the coding agent – implements PD-022).  
**Applies to:** Pandomat v1

## Context
The owner's additions to the acceptor concept: at first an explicit end-of-word rule in every state, later implicit; later a silent no; at first the implicit action "forward" visible; a concept for switching easily (ADR-040).

## Decision
`acceptorRules(stage)` in `core/acceptor.ts` is the **only definition** of the four stages:

| Stage | `showReadMove` | `endOfWord` | `missingRule` | `completeToFinish` |
|---|---|---|---|---|
| `explicit` | yes | `decide` | `error` | yes |
| `readsForward` | no | `decide` | `error` | yes |
| `acceptingStates` | no | `defaultReject` | `error` | yes |
| `classic` | no | `defaultReject` | `reject` | no |

- Engine, checker, diagnostics and UI ask only this function, never the stage itself. Built-in levels are moved between stages by changing `acceptor.stage` in `builtin-levels.json`.
- Diagnostics:
  - `END_OF_WORD_UNDECIDED` and `ACCEPTOR_INCOMPLETE` are **warnings**, so a half-finished automaton can already be tried on single words;
  - at run time an open end of word (`UNDECIDED_AT_END_OF_WORD`) or a missing rule (`NO_MATCHING_TRANSITION`) ends the run with an error. In stage 4, a missing rule instead ends with `reject`, reason `noRule`;
  - in stages 1 to 3 open cases prevent completion (`openCasesOf`).
- „Mehr Hilfe anzeigen“ (Show more help) was recorded as a device setting and is a per-profile learning setting since ADR-042 (PD-014). It changes only the presentation (`acceptorView`), never a result.
- „Fangzustand ergänzen“ (Add trap state, `addTrapState`) leads all missing cases into a state „Falle“ (Trap). A property test shows: the language stays the same as with the silent no.
- In the sandbox the stage can be switched at any time; the automaton is kept (ADR-083).

## Alternatives
- **Query the stage as a number in the code:** rejected. Scattered checks would make the stages hard to move.

## Consequences
- New module `state/acceptor-help.ts`.
- Within a chapter of the learning path the stage never decreases; when it changes, the level introduces the new stage (ADR-046).

## Evidence
- `src/simulation/acceptor.test.ts`: stages, property test trap state = silent no.
- `tests/golden/acceptor-levels.test.ts`: the stage only increases within a chapter.

## History
- Split from ADR-040 on 2026-11-26.
- 2026-12-06: superseded by ADR-133 (PD-076): two level rules instead of four stages; the stored `stage` is read through `trapOfStage`.
