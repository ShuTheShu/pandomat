# Design references – priorities

This directory contains **visual inspiration images**, not implementable sprite sheets, not precise UI specifications and not a substitute for the formal game logic. The references were generated in the earlier project conversation. Historical versions are under `references/archive/` and must dictate neither functionality nor proportions.

## Current references (in decreasing order of authority)

1. `01-current-bonsai-styleguide.png` – current bonsai in a pot and basic atmosphere.
2. `02-20x20-board-reference.png` – readability of a 20×20 world and pan/zoom requirements.
3. `03-desktop-mealy-editor-reference.png` – desired composition of **Mealy graph + table + world + debugger**.
4. `04-desktop-tablet-mobile-reference.png` – responsive variants (details are illustrative mockups).
5. `05-objects-and-terrain-reference.png` – mood of terrain and objects.
6. `contact-sheet.png` – thumbnail overview of the five current sheets.

## What must never be derived directly from images

- The **south-facing panda has eyes** and is recognizable like the other three directions.
- A single blossom has the **same size** in every render/animation state. It is clearly smaller than the panda; the images partly contain wrong proportions.
- Picking up and putting down are different actions with an understandable visual difference. The panda stands **logically** on the blossom cell, not next to it.
- A blossom can be under the panda or a **bonsai in a pot** and is **never blocking**. It stays in the world state, also when the bonsai is pushed. It is shown by offset/overlay without changing its size.
- A rock should fit into one grid cell.
- Images with Blockly blocks from older versions: historical studies only; v1 uses Mealy automata.
- Images must not replace the torus with an implied physical garden wall; make the edge crossing explicit in the UI.
- Decorations outside the board never affect the game physics.

The **binding size and visibility rules** are in `visual-guidelines.md`. Images are **not used 1:1 as assets by cropping**. Production graphics must be created as separate, consistent sprite/vector files; each file gets an entry in the asset manifest.
