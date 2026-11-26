# Reference automata of the built-in levels

The built-in levels are shipped content in `src/content/levels/builtin-levels.json` (since M5); their order and chapters are in `src/content/learn-path.json`. This folder keeps what is **not shipped**: `seed-reference-automata.json` (format `panda-garden-seed-reference-automata`) holds one reference automaton per built-in level and revision, currently 53 (5 direct-control, 36 program and 12 acceptor levels in 10 chapters).

- Program levels: the same automaton must pass every required test world with a normal stop. References use action sequences; the levels of chapter 8 „Eine Aktion pro Regel“ (`maxActionsPerRule: 1`) use chains of states with one action per rule (PD-011, PD-032).
- Direct-control levels: an automaton without sensors whose chain of states carries out the steered actions (ADR-072). (Custom direct-control levels instead adopt the steered sequence through `actionSequenceAutomaton`, up to 20 actions per rule.)
- Acceptor levels: an acceptor that judges every example word correctly (PD-012).
- Levels with a start program (PD-034, ADR-096): the reference respects the level's locks and `maxStates`. The start program of a „Finde den Fehler“ (fix) or „Ergänze das Programm“ (complete) level must not pass every required world; the example program of a „Baue weiter“ (continue) level must pass its `fromLevel`.
- „Was passiert?“ (predict) levels have no entry: their answers are computed, and every question must have one (ADR-098).
- „Gleich oder verschieden?“ (distinguish) levels have an entry `{levelId, revision, answer}` instead of an automaton: `answer` is `{kind: 'word', word: [...]}` with the shortest distinguishing word (the first in alphabet order) or `{kind: 'same'}` (ADR-099). A stored word must give two different verdicts.

`tests/golden/reference-levels.test.ts` runs every reference with the real engine and the level checker, together with negative tests (REF-01/REF-02); `tools/validate_bundle.py` re-runs them with its independent Python implementation. Changing the success rules of a level requires a new revision and a matching reference here. Never mark a reference solution that does not run as passed.
