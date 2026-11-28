# ADR-077: Game feel without rewards – reactions, paw trail and confetti, no sounds

**Status:** Accepted (2026-11-26; requirements of the project owner, implementation details by the coding agent – implements PD-021); amended by ADR-119 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
M6.5 brief: **no rewards** (PD-021, formerly PD-009: no points, stars, timing, leaderboards), **no sounds yet**; also wanted: child-friendly feedback, a paw trail, one line of story per level and a clearer celebration on completion.

## Decision
- **Feedback on the result** with a child-friendly title and the concrete cause (texts in `ui-and-interactions.md`): „Autsch!“ (Ouch!) for an error, „Puh, das dauert zu lange!“ (Phew, this takes too long!) at the step limit, „Fast!“ (Almost!) when a goal is missed.
- **Reactions above the panda:** a star with "!" on an error (also in direct control), a "Zz" bubble at the step limit. *Amended by ADR-119:* a grey rain cloud with two drops above the sad panda when a level's goal was missed. Drawn statically, so they are visible with reduced motion too.
- **Paw trail:** the cells the panda left in the current run or in direct control show a paw print in the walking direction; older ones fade. At most 300 prints. Computed from the start world and the executed actions (`src/simulation/trail.ts`), without re-simulating.
- **Blossom confetti** on level completion, once; omitted with reduced motion.
- No points, stars, times, leaderboards or collectible items. No sounds.

## Alternatives
- **Growing garden, puzzle questions as a bonus, sounds:** rejected or postponed by the project owner.

## Consequences
The completion dialog (ADR-085) and the golden introductions (ADR-089) celebrate without scoring.

## Evidence
`src/simulation/trail.test.ts` (trail), `src/render/layout.test.ts` (paw prints).

## History
- Split from ADR-035 on 2026-11-26.
- 2026-11-28: amended by ADR-119 (PD-056): a third reaction, a grey rain cloud above the sad panda when a level's goal was missed after a normal halt.
