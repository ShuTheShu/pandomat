# `src/assets` – production graphics

Original sprites and icons; every file has a provenance entry in `assets-manifest.json` (ADR-014, `docs/legal/asset-licenses.md`). Reference images from `docs/design/references/` are not used as assets.

## Sprites (`sprites/`)

186 SVG files (soft flat cartoon, outline color `#3b2f2a`), without external references, scripts or embedded raster images. Each file has a tight `viewBox`, so that the width equals the visible width; the standard sizes per cell are in `src/render/sprites.ts` and are checked against the style guide in `src/render/layout.test.ts`.

| Files | Content |
|---|---|
| `panda-[<outfit>-]<north\|east\|south>[-stepA\|-stepB\|-bend\|-happy\|-sad].svg` (162) | The panda: 9 outfits (classic without a prefix, PD-042) × 3 views × 6 poses. **Generated** by `tools/generate-panda-sprites.mjs` from shared vector shapes (ADR-068, ADR-109); never edit them by hand, change the generator and run it. North is the back view without eyes, south the front view with both eyes, **west = mirrored east view** in the renderer. |
| `blossom.svg` | „Bambus“ (bamboo), the default kind "pink" (PD-041; the code keeps the name `blossom`) |
| `blossom-white.svg` | „Goldener Bambus“ (golden bamboo), the kind "white", same size (PD-012, PD-041) |
| `rock.svg` | Rock with moss, fits into one cell |
| `end-flag.svg` | Flag on the end-of-word cell of an acceptor bed (PD-072); scenery, not a game object |
| `bonsai.svg` | Bonsai in a terracotta pot |

All panda views of one outfit share the same `viewBox` (identical size when turning). Provenance per file: [`docs/legal/asset-licenses.md`](../../docs/legal/asset-licenses.md).

**After every change or new file:** run `python tools/update_asset_manifest.py` (updates SHA-256, size, viewBox) and commit the result; `tools/validate_bundle.py` checks the hashes.
