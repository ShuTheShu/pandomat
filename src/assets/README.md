# `src/assets` – Produktionsgrafiken

Eigene Sprites und Icons; jede Datei mit Provenienzeintrag in `assets-manifest.json` (ADR-014, `docs/legal/asset-licenses.md`). Referenzbilder aus `docs/design/references/` werden nicht als Assets verwendet.

## Sprites (`sprites/`)

Handgeschriebene SVG-Dateien (Soft Flat Cartoon, Konturfarbe `#3b2f2a`), ohne externe Verweise, Skripte oder eingebettete Rasterbilder. Jede Datei hat eine enge `viewBox`, sodass die Breite der sichtbaren Breite entspricht; die Normgrößen je Zelle stehen in `src/render/sprites.ts` und werden in `src/render/layout.test.ts` gegen den Styleguide geprüft.

| Datei | Inhalt |
|---|---|
| `panda-north.svg` | Rückenansicht, ohne Augen, Schulterband und Schwanz |
| `panda-east.svg` | Seitenansicht nach rechts; **Westen = gespiegelte Ostansicht** im Renderer |
| `panda-south.svg` | Vorderansicht mit beiden Augen |
| `blossom.svg` | Kirschblüte mit fünf Blütenblättern (Standardsorte „rosa“) |
| `blossom-white.svg` | Weiße Margerite mit zwölf schmalen Blättern, gleiche Größe wie die Kirschblüte (PD-012) |
| `rock.svg` | Felsen mit Moos, passt in eine Zelle |
| `bonsai.svg` | Bonsai im Terrakotta-Kübel |

Alle Panda-Richtungen teilen dieselbe `viewBox` (identische Größe bei Drehung).

**Nach jeder Änderung oder neuen Datei:** `python tools/update_asset_manifest.py` ausführen (aktualisiert SHA-256, Größe, viewBox) und das Ergebnis mitcommitten; `tools/validate_bundle.py` prüft die Hashes.
