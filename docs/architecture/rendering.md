# Rendering

Two parts of the UI draw graphics: the garden world (PixiJS, in [`src/render/`](../../src/render/))
and the state diagram (React Flow, in [`src/ui/program/`](../../src/ui/program/)). Both only *show*
data owned by stores; neither decides anything about the rules.

## World rendering

### Why PixiJS, and why so little of it

The world is drawn with PixiJS on a WebGL canvas
([ADR-008](../decisions/ADR-008-pixijs-world-renderer.md),
[ADR-029](../decisions/ADR-029-world-rendering-and-editor-interaction.md)) because sprites, smooth
step animation and zoom on a 20 × 20 board are cheap there and awkward in the DOM. The renderer is
kept small and stateless with respect to the domain:

- [`layout.ts`](../../src/render/layout.ts) turns a `World` into `SpritePlacement`s (sprite, layer,
  centre, size, mirroring, ghost flag). It is pure, deterministic and unit-tested
  ([`layout.test.ts`](../../src/render/layout.test.ts)) without a canvas.
- [`garden.ts`](../../src/render/garden.ts) decides the look that has no meaning in the game
  (PD-067, PD-068, PD-069, [ADR-129](../decisions/ADR-129-garden-shapes-ground-line-and-decoration.md),
  [ADR-130](../decisions/ADR-130-garden-style-as-device-preference.md),
  [ADR-131](../decisions/ADR-131-ground-decoration-in-themed-patches.md)): `dressPlacement` gives each
  rock (by its cell) and bonsai (by its index in `world.bonsais`, which a push keeps) a shape and a
  side allowed by the garden style for the level, and the bamboo its side; `decorPatches` lays
  themed patches on a jittered grid and `groundDecor` fills them with small decoration; `sandTone` colours the cells. The look depends on the garden style
  (`RendererState` has no style; `create` and `setGardenStyle` set it) and the seed: the level id
  (`gardenSeed`, from the `GardenSeedContext` of the level page and the level editor) or the world
  size. Pure and deterministic ([`garden.test.ts`](../../src/render/garden.test.ts)).
- [`world-renderer.ts`](../../src/render/world-renderer.ts) (`WorldRenderer`) draws placements, grid,
  ground, paw prints, cursor and emotes. It never mutates domain or store state.
- The module may import only `pixi.js`, types from `core` and `assets` (see [modules.md](modules.md)). The outfit (PD-042) comes from the caller as a value; the renderer never reads the preference.

```mermaid
flowchart LR
  store["simulation store or<br/>world editor store"]
  stage["LevelStage<br/>(haltMood from the result)"]
  pane["SimulationWorldPane /<br/>WorldEditorPane"]
  view["WorldView.tsx<br/>(React host, input)"]
  renderer["WorldRenderer<br/>setState, animate, celebrate,<br/>setOutfit"]
  layout["layout.ts<br/>layoutWorld, interpolateFrame,<br/>pawPrints, celebrationFrame, posedFrame"]
  garden["garden.ts<br/>dressPlacement, decorPatches,<br/>groundDecor, sandTone"]
  style["garden style store<br/>(device preference, PD-068)"]
  seed["GardenSeedContext<br/>(level id)"]
  pixi["PixiJS stage<br/>layers of sprites"]
  outfit["outfit store<br/>(profile preference, PD-042)"]
  store --> pane --> view --> renderer --> layout
  renderer -->|"dress placements,<br/>ground"| garden
  style -->|"style"| view
  seed -->|"seed"| view
  stage -->|"happy, sad or wait"| pane
  outfit -->|"outfit"| view
  renderer --> pixi
  view -->|"cell under pointer,<br/>tool gesture"| pane
```

### The renderer

- `WorldRenderer.create(host)` initialises a Pixi `Application` with WebGL, stops its ticker and
  loads all sprite textures. Rendering happens on demand (after `setState`, during an animation, on
  resize), so an idle screen costs nothing. If the textures fail to load after the `Application`
  started, `create` destroys it again (canvas and WebGL context) before it rejects; the view then
  shows its fallback.
- **Layers**, back to front: ground (sand tones, or grass for a bed), sand grain (a `TilingSprite`), bed marks (soil beds and the end flag of an acceptor bed), decoration, grid,
  paw trail, `rocks`, `bonsais`, `blossoms`, `panda`, `overlay`, cursor, emote. Ground, grain and
  decoration depend only on the world size, the seed and the decoration level and are redrawn
  only when one of them changes. `drawPlacements` dresses every placement (`dressPlacement`)
  before drawing it, so steps, pushes, poses and the celebration share one look. Blossoms under the panda or a bonsai go to `overlay` with a corner anchor
  (`BLOSSOM_ANCHORS`) so they stay visible; their size never changes.
- **Torus margin.** `layoutWorld` draws a one-cell margin of "ghost" copies of the cells on the
  opposite edges (`positionsOf`), at reduced alpha, so learners can see where the panda reappears.
- **Acceptor beds (PD-072).** `RendererState.bed` (`{ row, symbols }`, set by `SimulationWorldPane`
  for acceptor words; `render` may not import `core/acceptor`, so the row is passed in) switches the
  ground to grass, draws a soil bed per symbol and the `end-flag` sprite on the end-of-word cell in
  the `bedMarks` layer (between grain and decoration), keeps decoration off the bed row, hides the
  sand grain, and drops ghosts and the dashed wrap line: the rock breaks the ring, so a bed never
  wraps. The grid is off for beds.
- **Camera.** `fit()` shows the whole board including the margin („Gesamtansicht“, overall view);
  `zoomAt`, `zoomBy`, `panBy` and `revealCell` move it; `cellAt` maps a screen point to a world cell.
  A new world size refits unless the user moved the camera.
- **CSP.** The renderer imports `pixi.js/unsafe-eval`, PixiJS's polyfills that avoid `new Function`,
  so the app needs no `'unsafe-eval'`. Sprites are files (Vite `assetsInlineLimit: 0`) because Pixi
  fetches them and `data:` URLs would need `connect-src data:`
  ([ADR-033](../decisions/ADR-033-pwa-and-content-security-policy.md)).

### Sprites

The SVG sprites live in [`src/assets/sprites/`](../../src/assets/sprites/) with provenance and hashes
in [`assets-manifest.json`](../../assets-manifest.json). Panda poses (`idle`, `stepA`, `stepB`,
`bend`, `happy`, `sad`) for north, east and south are generated by
[`tools/generate-panda-sprites.mjs`](../../tools/generate-panda-sprites.mjs); west is the mirrored
east view, and only the south view shows eyes.
[`sprites.ts`](../../src/render/sprites.ts) holds the normative size of each sprite relative to the
cell (`SPRITE_METRICS`); all panda views share one box, so turning or animating never changes its
size. Rocks and bonsais also have `footY`, the shadow centre as a fraction of the sprite height:
`groundedAnchorY` puts every shape of a kind on one ground line (`GROUND_LINE`), the line where the
original shape stands when centred. [`sprite-urls.ts`](../../src/render/sprite-urls.ts) is separate from the renderer so the UI can
show sprites as tool icons without loading PixiJS. [`tests/spec/sprites.test.ts`](../../tests/spec/sprites.test.ts)
checks view boxes, the eyes rule and the manifest.

**Outfits** (PD-042, [ADR-109](../decisions/ADR-109-panda-outfits-as-generated-sprite-sets.md)): the
generator also writes `panda-ninja-*`, `panda-karate-*`, `panda-girl-*`, `panda-ballerina-*`, `panda-farmer-*`,
`panda-knight-*`, `panda-football-*` and `panda-longhair-*`, the same views and poses with clothes on
top. An outfit spec has a `body` and a `head` layer on top of the panda and an optional `back` layer
behind body and head (long hair). Sprite ids stay logical (`panda-south-happy`); `spriteFileFor(id, outfit)` in `sprites.ts` maps
them to the outfit's file, and `spriteUrl(id, outfit)` to its URL. The outfit list lives in
[`core/outfits.ts`](../../src/core/outfits.ts) only because `state` (the profile preference
`panda-outfit`, [`state/outfit.ts`](../../src/state/outfit.ts)) and `render` both need it; no rule of
the game reads it. `WorldRenderer.create(host, outfit)` loads the objects and that outfit's panda;
`setOutfit` loads another outfit's panda textures and redraws; if loading fails, the panda keeps the
outfit it shows and `WorldView` logs the cause. UI pictures of the panda use
`usePandaSprite()` ([`ui/panda-sprite.ts`](../../src/ui/panda-sprite.ts)); the choice itself is `OutfitPicker`, on the start page and in the settings.

The blossom sprites (`blossom.svg`, `blossom-white.svg`) show green and golden bamboo since PD-041;
the ids and file names stay.

### Animation derived from snapshots

Animation is a presentation of steps that have already happened; it never produces them
(visual guidelines: smooth but logically discrete steps).

```mermaid
sequenceDiagram
  participant Sim as simulation store
  participant Pane as SimulationWorldPane
  participant View as WorldView
  participant R as WorldRenderer
  participant L as layout.ts
  Sim->>Sim: stepForward, then stepFrames(before, run)
  Note over Sim: frames = world before and after each action
  Sim-->>Pane: run.snapshot and animation (id, step, frames, trails)
  Pane->>View: world, animation if it belongs to the shown step
  View->>R: animate(frames, actionMs × actions, base, stills, trails)
  loop requestAnimationFrame until duration is over
    R->>R: paw trail after action i+1 (trails), when segment i begins
    R->>L: interpolateFrame(frame i, frame i+1, k, or 1 for stills)
    L-->>R: placements with panda motion
  end
  R->>R: draw last frame exactly, then pending celebration
```

- `stepFrames` in [`state/simulation.ts`](../../src/state/simulation.ts) re-applies the step's actions
  to build one frame per action. `WorldView` gives each action the same time
  (`actionAnimationMs(speed)`, 80 % of the interval), so a step with n actions plays them one after
  another in n times the time of one; the clock waits as long before the next step
  ([ADR-103](../decisions/ADR-103-editor-and-debugger-after-tester-feedback.md)); a step without an
  action is not played and takes no time ([ADR-108](../decisions/ADR-108-playback-paced-by-actions.md)).
  A renderer that has drawn nothing yet starts from the first frame. Direct control produces a
  two-frame animation per action.
- `interpolateFrame` moves the panda between cells, lets picked blossoms travel to the panda and
  fade, lets placed ones appear and travel to their anchor, and switches the panda view halfway
  through a turn. `pandaMotion` adds walking, pushing and bending poses.
- After a normal halt the panda jumps for joy (`celebrate`, `celebrationFrame`); at an error it shows
  a bump, at the step limit it falls asleep (`PandaEmote`). In a level the jump needs a passing result:
  `SimulationWorldPane` takes `haltMood` from `LevelStage` (`wait` until the result is shown, `happy`
  for `pass`, `sad` otherwise). The emote `sad` draws the panda in its `sad` pose (`posedFrame`) with a
  rain cloud above it, also after the animation ends and with reduced motion
  ([ADR-119](../decisions/ADR-119-sad-pose-and-halt-mood.md), PD-056).
- With reduced motion (system setting or the app's „Bewegung reduzieren“ switch) nothing glides and
  the celebration is skipped: a single action shows its last frame directly; a step with several
  actions shows each action's result as a still picture at its time (`animate(…, stills = true)`).
- Paw prints come from `simulationTrail` (see [simulation.md](simulation.md#history-checkpoints-and-replay)),
  drawn by `pawPrints` with fading alpha. While a step is played, the animation's `trails` (one per
  frame) replace it, so each mark appears with its move
  ([ADR-108](../decisions/ADR-108-playback-paced-by-actions.md)).

## World editor

[`WorldEditorPane.tsx`](../../src/ui/world-editor/WorldEditorPane.tsx) combines the tool bar, size
dialog, undo/redo, export and the shared [`WorldView.tsx`](../../src/ui/world-editor/WorldView.tsx):

- **Input.** `WorldView` handles pointer, touch pinch, wheel and keyboard. A plain wheel scrolls the
  page; Ctrl/Cmd + wheel or a pinch zooms
  ([ADR-038](../decisions/ADR-038-scroll-zoom-debugger-dock-path-and-help.md)). In editing mode
  every cell touched by one pointer drag is applied with the same `gesture` id.
- **Commands.** `applyTool` in [`state/world-editor.ts`](../../src/state/world-editor.ts) calls the pure
  commands of [`core/world-commands.ts`](../../src/core/world-commands.ts) (`placeObject`,
  `clearCell`, `movePanda`, `resizeWorld`, ...). Rejected edits (for example a rock on the panda) are
  shown as `rejection`; accepted ones are committed to the undo history, merged per gesture.
- **Resizing** previews every removed object before applying (`previewResize`,
  [`SizeDialog.tsx`](../../src/ui/world-editor/SizeDialog.tsx)).
- **Text alternative.** The canvas is `aria-hidden`; a keyboard cursor and
  [`WorldDescription.tsx`](../../src/ui/world-editor/WorldDescription.tsx) /
  [`describe.ts`](../../src/ui/world-editor/describe.ts) describe the world and the cell under the
  cursor in words; the object list is visually hidden (PD-062).
- **Toolbar** (PD-062): one palette of the seven tools, the turn buttons, icon-only undo/redo and the
  always visible group „Garten“ (grid, size, new garden, export, import).
- The same editor edits test worlds of custom levels through `createTestWorldEditor`
  ([`test-world-editor.ts`](../../src/state/test-world-editor.ts)), which writes every change back
  into the level and so goes through the revision rule. `testWorldEditor` in
  [`state/hooks.ts`](../../src/state/hooks.ts) keeps one per test world for undo and creates it again
  when the level holds a world that editor did not write, so it never shows or writes back an
  outdated world.

## State diagram

[`ProgramGraph.tsx`](../../src/ui/program/ProgramGraph.tsx) renders the automaton with the MIT
licensed `@xyflow/react` core; no Pro templates are used
([ADR-009](../decisions/ADR-009-flow-and-table.md)). It is loaded lazily by `ProgramPane`.

- **Nodes** are the states and, for Mealy automata, „Stopp“. A node shows its name, start marker,
  selected sensors, error and warning counts, and the active marker from the last debugger step.
  Acceptor nodes show their end of the word („Ende: Ja“ / „Ende: Nein“ / „Ende: ?“), a Ja-state with
  the double border. Under „Ohne Falle“ the rules that say „Nein“ lead to a red dot „Nein“ right of
  all states (node type `no`, not draggable; PD-076, ADR-133).
- **Edges** use custom floating geometry ([`edge-geometry.ts`](../../src/ui/program/edge-geometry.ts)):
  they run between node centres and are clipped at node borders; parallel and opposite edges get
  separate lanes; self-loops are stacked above their node with the label on top of each loop, and
  every further loop arches around the measured labels inside it
  ([ADR-107](../decisions/ADR-107-self-loop-labels-above-their-loop.md)). Mealy labels are chips
  (`EdgeChipsView`: condition badges, action tiles); the sentence of
  [`labels.ts`](../../src/ui/program/labels.ts) stays as visually hidden text, and acceptor labels keep
  it as plain text. Every label is measured, and `layoutEdges` places all rule edges in one pass:
  self-loops first, then every other edge bends around the other states and the labels placed before
  it ([ADR-124](../decisions/ADR-124-rule-labels-laid-out-together.md), PD-061).
- **Fit.** `AutoFit` measures nodes, lines and labels and fits them with a zoom between 0.65 and 1.6,
  after the first measurement, when the number of states changes and when the canvas resizes;
  „Ganzes Diagramm zeigen“ (`FitAllButton`) fits everything
  ([ADR-125](../decisions/ADR-125-diagram-fits-its-measured-content.md)). The viewport arithmetic is
  the pure `fitViewport` in [`diagram-fit.ts`](../../src/ui/program/diagram-fit.ts), unit-tested in
  `diagram-fit.test.tsx`; only the measuring needs the browser.
- **Editing.** Selecting a node or edge opens `SelectionDetails`, which uses the same controls as the
  table. Dragging a node calls `moveNode` on drag stop.
- Errors and the active state are shown with text badges and line styles, not by colour alone.

### Automatic layout

Positions come from `layoutOf(doc)` in [`state/program-editor.ts`](../../src/state/program-editor.ts),
backed by [`state/graph-layout.ts`](../../src/state/graph-layout.ts)
([ADR-039](../decisions/ADR-039-automatic-graph-layout.md)):

```mermaid
flowchart TD
  doc["ProgramDocument<br/>automaton and layout"]
  auto{"layout empty?"}
  autoLayout["autoLayout(automaton)<br/>layers by shortest distance from start,<br/>barycentre order, Stopp after first predecessor,<br/>snake bands of 3 layers"]
  placeMissing["placeMissing(automaton, stored)<br/>keep stored positions,<br/>new states next to a neighbour on a free spot"]
  firstMove["first moveNode stores all shown positions"]
  arrange["arrange() clears the layout"]
  doc --> auto
  auto -->|"yes"| autoLayout
  auto -->|"no"| placeMissing
  autoLayout --> firstMove --> placeMissing
  placeMissing --> arrange --> autoLayout
```

The layout is deterministic, so the same program always looks the same, and it needs no layout
library. It lives in `state` rather than `ui` because it is pure logic over the automaton and is
unit-tested there ([`graph-layout.test.ts`](../../src/state/graph-layout.test.ts)). Stored positions
are saved in the project (`editor.graph.nodes`) and never affect the automaton's semantic form.

## Visual regression

[`render-lab.html`](../../render-lab.html) with [`src/app/render-lab.ts`](../../src/app/render-lab.ts)
renders fixture worlds and frozen animation frames
([`render-lab-cases.ts`](../../src/app/render-lab-cases.ts)) at a fixed size. It is built only for E2E
(`PANDA_RENDER_LAB=1`) and excluded from the service worker. `e2e/visual.spec.ts` compares these and
editor screenshots against pixel baselines tagged `@pixels`
([build-and-delivery.md](build-and-delivery.md#test-pyramid)).
