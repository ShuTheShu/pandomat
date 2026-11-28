# ADR-119: A sixth generated pose `sad`, the emote `sad` and the halt mood of the world pane

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-056)
**Applies to:** Pandomat v1
**Amends:** ADR-068 (poses and the jump for joy), ADR-077 (reactions above the panda), ADR-109 (number of sprites per outfit)

## Context
After every normal halt the panda jumped for joy (`celebrate`, ADR-068), also when the level's goal was missed. The owner asked for a sad panda in that case (PD-056). The renderer knows nothing about goals: it only shows a world and its animation (`docs/architecture/rendering.md`); the level's result is known in the level stage.

## Decision
- **Sprites.** `tools/generate-panda-sprites.mjs` gets the pose `sad`: head 3 units lower, arms down, `squash: 1`, and the eye style `sad`. The south view has its pupils lower, inner eyebrow ends raised, a frown and a tear on one cheek; the east view the same in profile; the north view (back) only the lower head and arms. The tear is drawn last, so no outfit covers it. The generator writes 27 new files `panda[-<outfit>]-<north|east|south>-sad.svg` for the nine outfits; the title gets „, ist traurig“ (is sad). The existing files are unchanged (the manifest only gains entries).
- **Ids.** `PANDA_POSES` in `src/render/sprites.ts` gains `sad`, so every outfit has 18 sprite ids. `posedFrame(world, tile, pose)` in `src/render/layout.ts` is the plain layout with the panda and its wrap copies in another pose.
- **Emote.** `PandaEmote` gains `sad`. While it is set, `WorldRenderer` draws the scene with `posedFrame(…, 'sad')` instead of `layoutWorld` (`scene`), also after an animation ends, and `drawEmote` draws a small grey rain cloud with one outline and two blue drops above the head. It is static, so it shows with reduced motion and in every facing direction.
- **Halt mood.** `SimulationWorldPane` gets `haltMood: 'happy' | 'sad' | 'wait'` (default `happy`). On `haltedNormally`, `happy` passes `celebrate` as before, `sad` passes the emote `sad` instead, `wait` passes neither. `LevelStage` passes `wait` while the result of the run is not shown yet, `happy` when the shown garden's result is `pass` and `sad` otherwise. Sandbox, introductions and other callers keep the default. Errors (`bump`) and the step limit (`sleep`) are unchanged.

## Alternatives
- **Only a rain cloud above the normal panda, no new pose:** no new files, but the plain face next to a rain cloud does not look sad; the owner asked for a sad panda.
- **An animated sad reaction** (head sinking): needs frames and would be lost with reduced motion; a still pose shows everywhere.
- **Let the renderer or the world pane find out whether the goal was met:** both would need the level and its success criteria; the stage already has the result, and the renderer stays free of rules.
- **Draw the sad face in PixiJS on top of the idle sprite:** every outfit, view and anchor would need its own overlay, which ADR-109 rejected for outfits for the same reason.

## Consequences
- 162 panda sprite files (nine outfits × 3 views × 6 poses), entered in `assets-manifest.json` and `docs/legal/asset-licenses.md` (CC BY 4.0, PD-039). The renderer loads 18 panda textures per outfit instead of 15.
- `tests/spec/sprites.test.ts` expects 18 panda ids with one shared viewBox.
- Pixel baselines `panda-sad-south` and `panda-sad-north` (`e2e/visual.spec.ts`, render lab `?emote=sad`) show the sad pose and the cloud; `src/render/layout.test.ts` checks `posedFrame`.

## Evidence
- `src/render/layout.test.ts`: „keeps a sad panda (goal missed, PD-056) in its sad pose, wrap copies included“.
- `tests/spec/sprites.test.ts`: 18 panda ids in one viewBox; `src/render/outfits.test.ts`: every outfit has every view and pose.

## History
- 2026-11-28: written with PD-056 (owner remark during the UX review; not part of a prototype branch).
