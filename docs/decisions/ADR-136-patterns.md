# ADR-136: Patterns as a small language of the core, run on the acceptor engine

**Status:** Accepted (2026-12-06; coding agent, on the project owner's decision PD-081). Amends [ADR-040](ADR-040-acceptors-help-stages-and-blossom-kinds.md) and [ADR-135](ADR-135-nondeterministic-acceptors.md).  
**Applies to:** Pandomat v1

## Context
PD-081 adds patterns („Muster“, regular expressions) for acceptors: learners read them (the tiles light up while the panda reads), write them (checked on the whole language) and build the automaton for a given pattern with jumps. ADR-135 already gives the engine sets of states, jumps and an equivalence check for nondeterministic acceptors. The engine rules stay: a step is deterministic and atomic, the debugger works on immutable snapshots, `core` is free of UI (ADR-019), and the level rule has one definition (`acceptorRules`, ADR-133).

## Decision
- **One module, `src/core/pattern.ts`.** A pattern is stored as a string of letters (`L` = `none`, `B` = `pink`, `W` = `white`) and the operators `| * ( )`; spaces are ignored and never written back (`patternTokens`, `patternText`). At most `PATTERN_TOKENS_MAX` = 40 tokens. `parsePattern(tokens, alphabet?)` is a recursive-descent parser for `or := seq ('|' seq)*`, `seq := star+`, `star := atom '*'*`, `atom := symbol | '(' or ')'`; it returns a tree (`symbol` with its token index, `seq`, `or`, `star`; brackets leave no node) or the **first error from the left** with the token it is about: `empty`, `missingBeforeOr`, `missingAfterOr`, `starWithoutOperand`, `emptyBrackets`, `unclosed`, `unopened`, `symbolNotInAlphabet`, `tooLong`. The UI words each code; the core never holds text.
- **Two automata of a pattern, both ordinary acceptors.**
  - The **position automaton** (Glushkov), `patternAutomaton(node, startName)`: the start state `start` plus one state per symbol tile, id `tile-<token index>`, named by its place „1“, „2“ … from the left. A rule for symbol *a* leads from a state to the tile of *a* that may follow it; a tile that may end the pattern, and the start if the pattern fits the empty word, is a Ja-state. It has no jumps, so it runs with `nondeterminism: 'nextStates'` on the set semantics of ADR-135, and the set of states *is* the set of lit tiles (`litTiles`). Reading a pattern and checking a written one use it.
  - The **block automaton** (Thompson), `blockAutomaton(node)`: one start and one end per block, glued with jumps; „beliebig oft“ always gets a **new** state that is start and end, so blocks never share a loop state. It is what chapter 3 builds by hand and what „Automat bauen“ builds in the sandbox, run with `nondeterminism: 'jumps'`.
- **No evaluator of its own.** Whether a word fits a pattern is `nfaVerdict` on the position automaton; whether two patterns, or a pattern and an automaton, say the same is `acceptorsEquivalent` with the shortest differing word (ADR-099, ADR-135). There is no backtracking matcher to disagree with the engine.
- **Level and project format (schema version 1, optional fields).**
  - `$defs/pattern` in `common-v1` (1–40 characters of `LBW|*()`).
  - „Passt das Wort?“ for a pattern is the predict task with `pattern`; its `program` must be the position automaton of the pattern (`isPositionAutomatonOf`: equal up to state names), so the run, the snapshots and the questions stay those of an acceptor predict level.
  - „Muster schreiben“ is a build task with `acceptor.writePattern` (the reference). It needs `nondeterminism: 'nextStates'` and no start program; the learner's program is a pattern, stored in `ProgramDocument.pattern` and `ProjectDocument.pattern`, and its automaton is always derived (`automatonOfPattern`), never edited. Completion requires the listed words **and** language equivalence with the reference; the check names the shortest differing word.
  - A build task may show `acceptor.givenPattern` read-only beside it (chapter 3).
  - „Gleich oder verschieden?“ may carry `patterns` (two patterns); its two programs must be their position automata.
  - Validation (`TASK_SPEC_MISMATCH`, parts `pattern`, `patterns`, `writePattern`, `givenPattern`, `<part>.words`, `writePattern.rules`): every pattern parses over the level's alphabet, and every listed word expects what the pattern says.
- **The UI reads patterns, never the letters.** `src/ui/pattern/` shows tiles (`PatternTiles`, the word-bar pictures and the operator glyphs, names in words for screen readers) and the editor (`PatternEditor`, a row with a cursor that takes the keyboard plus a palette). The editor commits through the program editor store (`setPattern`), so undo, redo, saving and „Neu beginnen“ work as for every program.
- **Golden cases and an independent reference.** `fixtures/golden/pattern-cases.json` lists valid patterns with words that fit and do not fit, and errors with their position. `tools/validate_bundle.py` checks every case and every pattern of every level against Python's `re.fullmatch` on all words up to length 8; the unit tests check both automata against JavaScript's `RegExp` on all words up to length 7.

## Alternatives
- **A backtracking matcher for „fits“:** a second semantics beside the engine, and it cannot light the tiles.
- **Only the block automaton:** it lights states with no place in the pattern (block starts and ends) and needs jumps for every operator; the lit set would jump around between tiles and nothing.
- **Storing the learner's automaton for a written pattern:** two sources of truth; the pattern is short, the automaton is derived in microseconds.
- **Checking a written pattern on the listed words only:** a pattern that lists the words would pass (PD-081).
- **A tree editor for patterns:** heavy on phones and close to the excluded Blockly editor (concept §8).

## Consequences
- `core` gains `pattern.ts`; `level.ts` validates the pattern fields; `program-editor.ts` gains `setPattern` and `automatonOfPattern`; projects carry `pattern`.
- Level, project and common schemas gain optional fields; existing files and their hashes stay unchanged.
- The checker of a „Muster schreiben“ level compares languages, so a level's listed words are a help, not the whole test.

## Evidence
- `src/core/pattern.test.ts`: parser errors, both automata against `RegExp` on every word up to length 7 over three symbols, the new state of „beliebig oft“ (`(B* L)*` does not fit „Bambus“), lit tiles, equivalence with the shortest word.
- `src/core/level.test.ts` („pattern levels (PD-081)“), `tests/golden/pattern-cases.test.ts`, `python tools/validate_bundle.py`.

## History
- 2026-12-06: written with the first implementation of PD-081, after the concept [`patterns-and-regular-expressions.md`](../concepts/patterns-and-regular-expressions.md).
