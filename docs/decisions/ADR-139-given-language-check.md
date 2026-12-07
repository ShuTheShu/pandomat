# ADR-139: A conversion is checked on the whole language

**Status:** Accepted (2026-12-07; coding agent, on PD-084, decided under the project owner's delegation). Amends [ADR-135](ADR-135-nondeterministic-acceptors.md) and [ADR-136](ADR-136-patterns.md).  
**Applies to:** Pandomat v1

## Context
Path 3 converts automata („Gegebener Automat“, ADR-135: an NFA to a DFA, an automaton with jumps to one without) and path 4 builds the automaton for a pattern („Gegebenes Muster“, ADR-136). The task says „Baue einen Automaten …, der bei jedem Wort dasselbe sagt“, but completion only checked the listed example words. An automaton that is wrong on an unlisted word completed the level: in L74, a rule from „A“ with Lücke to „A+C“ says Ja to „Lücke“, and no listed word tries it. ADR-136 already checks a written pattern on the whole language (`PATTERN_LANGUAGE_DIFFERS`), and ADR-099/ADR-135 give an equivalence check with the shortest differing word.

## Decision
- **A requirement for conversions.** `levelRequirements` (`src/core/level.ts`) gets `givenLanguage`: for a build task with `acceptor.given` or `acceptor.givenPattern` and without `writePattern`, the learner's automaton is compared with the given one (`acceptorsEquivalent`), or with the position automaton of the given pattern (`patternAutomaton`). Both are read as sets of states of all runs: a level without nondeterminism is compared with `nondeterminism: 'nextStates'`, so a DFA, an NFA and an automaton with jumps compare alike, and a missing rule ends a run as in „Ohne Falle“.
- **One new diagnostic.** `GIVEN_LANGUAGE_DIFFERS` (a requirement like `PATTERN_LANGUAGE_DIFFERS`, ADR-101): `word` (the shortest differing word as letters), `fits` (whether the learner's automaton says Ja to it) and `pattern` (whether the given one is a pattern). It blocks completion, not runs. The summary words it („Dein Automat sagt Ja zu „Lücke“, der gegebene sagt Nein.“ / „Das Muster passt auf …, aber dein Automat sagt Nein.“) and offers „Dieses Wort ausprobieren“, which puts the word on the bed.
- **The given automaton is computed once per level** (a `WeakMap`, as the references are).
- **Python reference.** `tools/validate_bundle.py` checks every built-in conversion on its own: the reference automaton says the same as the given automaton or pattern on every word up to length 8 (the count is printed as „conversions checked on every word up to length 8“).

## Alternatives
- **More example words per level:** they make the check stronger but never complete, and long word lists are slow to test on a phone. The task promises „bei jedem Wort“.
- **A hidden test with extra words:** PD-034 rules out hidden exam tests; the shortest differing word is shown instead.
- **Comparing with the reference automaton:** the reference is one solution, not the definition; the given automaton or pattern is what the task names, and own levels may have none.

## Consequences
- Every built-in conversion and every own level with a given automaton or pattern now needs an automaton with the same language. All built-in references pass (CI).
- `src/core/diagnostics.ts`, the diagnostic catalog, `labels.ts` and `pattern-text.ts` (`givenDiffersText`) gain the code and its texts; `LevelSummary` offers „Dieses Wort ausprobieren“ for it.

## Evidence
- `tests/golden/reference-levels.test.ts`, „a conversion checks every word, not only the listed ones (PD-084)“: L74 with that wrong rule passes every listed word and is reported with the word `L`; L97 with an extra jump from the end back to the start is reported with `BLBL` for its given pattern; L69 (nothing to convert) has no requirement. The tests that every built-in reference completes its level now include this requirement.
- `src/ui/learn/path-texts.test.tsx`: the texts of the diagnostic.
- `python tools/validate_bundle.py`: 12 conversions checked on every word up to length 8.

## History
- 2026-12-07: written with PD-084 after the review of paths 3 and 4.
