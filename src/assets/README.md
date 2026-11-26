# `src/assets` – production graphics

Original sprites and icons; every file has a provenance entry in `assets-manifest.json` (ADR-014, `docs/legal/asset-licenses.md`). Reference images from `docs/design/references/` are not used as assets.

## Sprites (`sprites/`)

Hand-written SVG files (soft flat cartoon, outline color `#3b2f2a`), without external references, scripts or embedded raster images. Each file has a tight `viewBox`, so that the width equals the visible width; the standard sizes per cell are in `src/render/sprites.ts` and are checked against the style guide in `src/render/layout.test.ts`.

| File | Content |
|---|---|
| `panda-north.svg` | Back view, without eyes, shoulder band and tail |
| `panda-east.svg` | Side view facing right; **west = mirrored east view** in the renderer |
| `panda-south.svg` | Front view with both eyes |
| `blossom.svg` | Cherry blossom with five petals (default kind "pink") |
| `blossom-white.svg` | White daisy with twelve narrow petals, same size as the cherry blossom (PD-012) |
| `rock.svg` | Rock with moss, fits into one cell |
| `bonsai.svg` | Bonsai in a terracotta pot |

All panda directions share the same `viewBox` (identical size when rotating).

**After every change or new file:** run `python tools/update_asset_manifest.py` (updates SHA-256, size, viewBox) and commit the result; `tools/validate_bundle.py` checks the hashes.
