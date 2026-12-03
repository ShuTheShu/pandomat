# Assets – provenance and license status

**Reference graphics:** AI-generated images from this project conversation. They were created for the visual concept and are listed in `assets-manifest.json` (file hash/file name/purpose/source) and `docs/design/references/ASSET_PROVENANCE.md`. Do not adopt them as individual sprite image files: proportions, labels and depictions of functions may be wrong.

**Release by the project owner (2026-11-25):** the project owner generated the reference images in `docs/design/references` personally and released them for use. For the panda (M6), only the design language was taken from them (large round head, small body, slanted eye patches with a highlight, rosy cheeks); the sprites are newly drawn vector shapes without any adopted image data, because the reference images contain contradictions in size and direction (see `ASSET_PROVENANCE.md`).

**Production graphics:** to be created independently by the coding agent and documented per asset with source/author/creation date/usage rights in an updated asset list. For external icons/fonts, first check the license of the specific package/font; do not add any unlicensed font file to the project.

### Recorded production graphics (as of 2026-11-25, M3)

| File | Origin | Author | Created | Rights |
|---|---|---|---|---|
| `src/assets/sprites/panda-<north|east|south>[-stepA|-stepB|-bend|-happy].svg` (15 files, M6) | generated with `tools/generate-panda-sprites.mjs` from shared vector shapes (replaces the three M3 pandas) | coding agent (Claude) on behalf of the project | 2026-11-25 | own work, CC BY 4.0 (PD-039); design language based on the project owner's reference images (see below) |
| `src/assets/sprites/blossom.svg`, `rock.svg`, `bonsai.svg` | hand-written SVG in this repository | coding agent (Claude) on behalf of the project | 2026-11-25 | own work, CC BY 4.0 (PD-039) |
| `src/assets/sprites/panda-ninja-*.svg`, `panda-karate-*.svg`, `panda-girl-*.svg`, `panda-ballerina-*.svg`, `panda-farmer-*.svg`, `panda-knight-*.svg`, `panda-football-*.svg`, `panda-longhair-*.svg` (120 files, PD-042) | generated with `tools/generate-panda-sprites.mjs`: the classic panda with clothes on top | coding agent (Claude) on behalf of the project | 2026-11-27 | own work, CC BY 4.0 (PD-039) |
| `src/assets/sprites/blossom.svg`, `blossom-white.svg` redrawn as green and golden bamboo (PD-041); the girl outfit reuses the old cherry-blossom shape as hair decoration | hand-written SVG in this repository | coding agent (Claude) on behalf of the project | 2026-11-27 | own work, CC BY 4.0 (PD-039) |
| `src/assets/sprites/panda[-<outfit>]-<north|east|south>-sad.svg` (27 files: the sad pose for the classic panda and the eight outfits, PD-056, ADR-119) | generated with `tools/generate-panda-sprites.mjs` from the same shared vector shapes | coding agent (Claude) on behalf of the project | 2026-11-28 | own work, CC BY 4.0 (PD-039) |
| `src/assets/sprites/rock-flat.svg`, `rock-pair.svg`, `rock-tall.svg`, `bonsai-pine.svg`, `bonsai-maple.svg`, `decor-pebbles.svg`, `decor-tuft.svg`, `decor-leaf.svg`, `decor-petals.svg`, `decor-flowers.svg`, `ground-sand-grain.svg` (11 files: rock and bonsai shapes, small decoration and the sand grain, PD-067, ADR-129) | hand-written SVG in this repository; the grain tile written by a small script from deterministic points | coding agent (Claude) on behalf of the project | 2026-12-03 | own work, CC BY 4.0 (PD-039) |
| `public/icons/favicon.svg`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (M6) | rendered with `tools/render-icons.mjs` from `panda-south.svg` | coding agent (Claude) on behalf of the project | 2026-11-25 | own work, app icon: reserved (`LicenseRef-Brand`, PD-039) |

The sprites are not cut out of or traced from the reference images, but freely designed as vector shapes following the style guide; they contain no third-party image data, fonts or external references. Hashes and dimensions are in `assets-manifest.json` (role `production`), maintained via `python tools/update_asset_manifest.py`. UI font: system fonts, no embedded fonts.

**Project license (PD-039, [`project-license.md`](project-license.md)):** the game graphics in `src/assets/` and the reference images in `docs/design/` are licensed under CC BY 4.0. The app icons in `public/icons/` are reserved as the project's logo (`LICENSES/LicenseRef-Brand.txt`): unmodified builds may carry them, modified versions need their own icon. The per-file assignment is in `REUSE.toml`; a new graphic outside these folders needs an entry there.
