# Binding visual style guide – Pandomat v1

## Main style

Soft flat cartoon with warm storybook details (about 80/20). Light raked sand, moss, muted green, cherry blossom pink, ceramic terracotta and warm cream surfaces; subtle shadows, clear outlines, calm surfaces. No major break into 3D, isometric or pixel art in v1.

## Sizes and anchors per logical cell

With a logical cell edge length `T` (e.g. 64 px internally, scalable):

| Object | Suggested visual max width | Anchor / rule |
|---|---:|---|
| Panda | 0.65–0.78 × T | In the cell center, body fully readable |
| **Blossom** (in the app „Bambus“, bamboo, since PD-041) | **0.44–0.50 × T** (0.34–0.42 before PD-041) | **Unchanging pixel size relative to T in every phase** |
| Rock | 0.60–0.72 × T | Exactly one cell per rock, no overflow; every shape on the rock ground line |
| Bonsai in a pot | 0.72–0.88 × T | Trunk + ceramic pot, at most one cell as a collision object; every shape on the bonsai ground line |
| Small decoration | 0.18–0.42 × T | In themed patches, turned, under every object; scenery only |

The scales are **normative design targets**; on small displays the agent may change the global zoom, but must not scale the blossom differently only during an action or in an overlay. At this scale the blossom sprite must be identical in all four relevant contexts: alone, under the panda, under the bonsai and when picked up or put down.

## Garden: ground, shapes and decoration (PD-067, PD-068, PD-069)

- **Ground:** sand with a fine grain; every cell has one of four close sand tones. No raked sand, stone slabs or planks: the garden is a place where things grow.
- **Rocks** have six shapes, all grey and roundish (rock with moss, flat boulder, two stones, tall rock with a moss cushion, cairn, rock with a fern); **bonsais** six (terracotta pot, pine in a blue bowl, autumn maple in a light pot, cherry in blossom in a dark bowl, azalea in a yellow bowl, ginkgo in a square pot). Shapes of one kind stand on one ground line – the place where the original shape touches the ground – so their bottom edges are aligned. A pushed bonsai keeps its shape and side. The **bamboo** has one shape and size and may only face the other way.
- How many shapes a level uses and how much decoration lies on the ground is chosen in „Garten“ in the settings (PD-068); one level shares its shapes across all its test gardens.
- **Small decoration:** pebbles, grass tuft, moss cushion, seedling, cherry-blossom petals, small flowers, ginkgo leaf, cherry blossom; pale, without a heavy outline, between 0.18 and 0.42 of a cell. No orange or brown leaves: they distract (PD-069). Pieces grow in patches of one theme each – gravel, moss, meadow, under a cherry tree, ginkgo – denser in the middle, neighbouring patches of different themes, with a few loose pebbles or tufts between them. Lying pieces (pebbles, petals, blossoms, ginkgo leaves, flowers) point in any direction; growing ones (grass, seedlings, moss) stay upright, lean slightly and may face the other way. All of different sizes, also across cell borders, so they never read as marks of cells. They never look like a game object and never move.
- No decoration around the garden and no idle animations in the garden.

## Panda in 4 facing directions

- North: back view without facial eyes; unambiguous orientation.
- East: face to the right, defined body proportions.
- South: face and **both eyes visible**; unmistakable compared with north.
- West: consistently mirrored east view (without stylistic jumps).
- Always the same size when rotating; no deformation and no unexpected change of direction.
- **Poses** (ADR-068, ADR-119): rest, two walking steps, bending, joy and, since PD-056, **sad** – head a little lower, eyes looking down with sad eyebrows, a frown and a tear (south and east views; the north view shows the lowered head from behind). All poses share the box of the rest pose, in every outfit. Above the sad panda a small grey rain cloud with two drops makes the mood readable from behind too; it is drawn by the renderer, not part of the sprite.
- **Outfits** (PD-042, ADR-109): „Ninja“, „Karate“ and „Panda-Mädchen“ (blossom at the ear, eyelashes) dress the same panda. Clothes lie on top of the body and head (clipped to their outlines, plus a few short bands such as the headband ends); the box, anchor, poses and size stay those of the classic panda, and the south view keeps the face with both eyes. No weapons.

## Blossom / picking up / putting down

Since PD-041 the blossom is drawn as **bamboo**: a small clump of stalks with leaves, green (`pink` in code and files) or golden (`white`). The two kinds differ in colour and lightness. Everything below applies to the bamboo unchanged; „blossom“ stays the technical name.

- A blossom is always **the same sprite with the same logical size**. No shrinking animation, no tiny copy on the ground, no enlarged blossom at the panda.
- When the panda stands on a blossom, the blossom may appear as a slightly offset foreground overlay with unchanged size; **the domain coordinate stays identical**.
- Picking up: the blossom moves to the panda at the same size and then fades out (sprite removed from the core world). Putting down: the blossom appears at the body and moves at the same size to the cell anchor, and stays there in the core state.
- Bonsai + blossom: the blossom sprite may be visible as an unscaled overlay at the rim of the pot; the underlying logical object stays on the same coordinate. When the bonsai is pushed, the blossom stays on its original cell.
- Order and visibility must be ensured by a visual regression test.

## World, edge and zoom

- At 20×20 cells a minimal overall view of the world must be possible, but the **detail view with zoom/pan** is used for interaction.
- The grid is readable in the active editor; decorative textures are never more important than occupancy.
- Explain the torus edge crossing visually with a teleport/wrap hint or a smooth edge cross-fade; stone edge decoration must not suggest a solid wall.
- The surrounding world of cherry trees, ponds, bridges and lanterns is pure scenery; in the grid itself only v1 objects.

## UI

- Immediately recognizable actions, status and error texts, also without color.
- Touch-friendly controls, visible focus states and a reduced-motion mode.
- Light only: the app declares `color-scheme: light`, so a device in dark mode changes neither the pages nor the state diagram (ADR-103).
- Desktop: world + Mealy automaton + table + debugger. Smartphone: table first; graph separate.
- Vector graphics for UI icons where possible, self-drawn sprites for game objects. Use third-party fonts only after documenting their license.
- **Typography** (PD-044, ADR-111): the name „Pandomat“ is drawn in two colours – „Pando“ in dark moss (`--color-moss-dark`), „mat“ in terracotta (`--color-terracotta`) – in the display font „Fredoka“ (`--font-display`), always at least 1.4rem bold (terracotta on sand reaches only the large-text contrast). The display font is also used for the slogan and the chapter titles of the path map; everything else uses the system font.
- **Scenery and motion** (PD-044): scenery beside the learning path (bushes, flowers, bamboo, stone lanterns, pebbles, ponds, cherry trees) is muted, slightly transparent, never larger than a station, never animated and never looks like a station or a v1 object. Idle animations are limited to the panda bobbing and, on the start page, the bamboo swaying; both stop with „Bewegung reduzieren“.
- **Page kinds** (PD-047): an introduction is a white book page with a 6px blue margin (`#1f4f9c`) on light blue lined paper (`#eaf1fa`); its head, section numbers and term boxes are blue. Levels keep sand and moss. The task card has a 3px moss frame and a light green heading band with a flag in the display font. Small animations inside an introduction (the actions written into the rule of „Dein erstes Programm“) only reveal or move, never fade, and stop with „Bewegung reduzieren“.

## Design QA

Create baseline screenshots for the panda in 4 directions, all objects, a blossom under the panda/bonsai, picking up/putting down without a change in scale, 8×8 and 20×20, desktop/tablet/mobile, a graph with a self-loop, and the table editor with 0 and 5 sensors. Compare changes against golden baselines and, where possible, additionally validate proportions programmatically via sprite metadata.
