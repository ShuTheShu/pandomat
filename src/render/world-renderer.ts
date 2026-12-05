// PixiJS world renderer (ADR-008). Draws layout placements; never mutates domain or store state.
// Rendering happens on demand (no permanent ticker) so idle screens cost nothing.
// CSP without 'unsafe-eval' (security-and-recovery.md): PixiJS's polyfills instead of new Function.
import 'pixi.js/unsafe-eval'
import { Application, Assets, Container, Graphics, Sprite, TilingSprite, type Texture } from 'pixi.js'
import type { Cell, World } from '../core/types'
import {
  boardSize,
  celebrationFrame,
  posedFrame,
  interpolateFrame,
  layoutWorld,
  pawPrints,
  type LayerId,
  type PawMark,
  type SpritePlacement,
} from './layout'
import {
  BED_SOIL,
  dressPlacement,
  gardenSeed,
  grassTone,
  groundDecor,
  sandTone,
  sizeSeed,
  type GardenLook,
} from './garden'
import { spriteUrl, urlOf } from './sprite-urls'
import type { PandaOutfit } from '../core/outfits'
import type { GardenStyle } from '../core/garden-style'
import { PANDA_IDS, SAND_GRAIN_FILE, SPRITE_FILES, SPRITE_METRICS, type SpriteId } from './sprites'

const easeInOut = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)

/** Logical cell edge in board units. */
export const TILE = 64
/** Smallest cell size on screen before a long bed follows the panda instead of showing everything. */
const FOLLOW_CELL_PX = 40
/** SVGs are rasterised at this multiple of their intrinsic size (sharp up to ~4× zoom). */
const SVG_RESOLUTION = 3
const GHOST_ALPHA = 0.35
const ZOOM_MAX = 4

const LAYER_ORDER: readonly LayerId[] = ['rocks', 'bonsais', 'blossoms', 'panda', 'overlay']

const COLORS = {
  margin: 0xf6ecd8,
  grid: 0xc7ad80,
  edge: 0x5b7a3a,
  cursor: 0x1f5fbf,
  cursorHalo: 0xffffff,
  mark: 0xd9480f,
  paw: 0x8a6a45,
  bump: 0xf2c230,
  ink: 0x2b2620,
  bubble: 0xffffff,
  cloud: 0xd5dbe3,
  rain: 0x5aa9e6,
} as const

/**
 * A reaction of the panda shown above its head (ADR-035): bumped into something, fell asleep, or
 * finished without reaching the goal (sad pose and a rain cloud, PD-056).
 */
export type PandaEmote = 'bump' | 'sleep' | 'sad'

/** Screen position = board position × zoom + (x, y); board (0,0) is the corner of the ghost margin. */
export interface Camera {
  readonly zoom: number
  readonly x: number
  readonly y: number
}

export interface RendererState {
  readonly world: World
  readonly gridVisible: boolean
  readonly cursor?: Cell
  /** „Was passiert?“ (ADR-104): the cell the learner chose as the answer, shown under the objects. */
  readonly mark?: Cell
  /** Paw prints of the way walked so far (ADR-035). */
  readonly trail?: readonly PawMark[]
  readonly emote?: PandaEmote
  /**
   * What the garden look is chosen for (PD-068): a level id, so all test gardens of a level share
   * their shapes; without it the world size.
   */
  readonly gardenSeed?: string
  /**
   * An acceptor bed (PD-072): the row of the word and its number of symbols. Drawn as grass, a bed
   * of soil under each symbol and a flag on the end-of-word cell. A bed has no wrap (the rock breaks
   * the ring), so neither ghosts nor the dashed wrap line are drawn.
   */
  readonly bed?: BedOutline
}

export interface BedOutline {
  readonly row: number
  readonly symbols: number
}

/** Textures of the given sprites in one outfit (PD-042); objects are the same in every outfit. */
async function loadTextures(
  ids: readonly SpriteId[],
  outfit: PandaOutfit,
): Promise<Partial<Record<SpriteId, Texture>>> {
  const entries = await Promise.all(
    ids.map(async (id) => {
      const src = spriteUrl(id, outfit)
      const texture = await Assets.load<Texture>({ src, data: { resolution: SVG_RESOLUTION } })
      return [id, texture] as const
    }),
  )
  return Object.fromEntries(entries)
}

export async function loadSpriteTextures(
  outfit: PandaOutfit = 'classic',
): Promise<Record<SpriteId, Texture>> {
  return (await loadTextures(Object.keys(SPRITE_FILES) as SpriteId[], outfit)) as Record<SpriteId, Texture>
}

/** The grain tile is drawn in units of a 100 px cell (PD-067). */
const GRAIN_SCALE = TILE / 100

/** Vertical pivot of the panda sprite (its feet), as a fraction of the sprite height. */
const PANDA_PIVOT_Y = 0.9

export class WorldRenderer {
  private readonly root = new Container()
  private readonly ground = new Graphics()
  private readonly grain: TilingSprite
  private readonly decor = new Container()
  /** Beds of the symbols and the end flag of an acceptor bed (PD-072). */
  private readonly bedMarks = new Container()
  /** What the ground was drawn for (size, seed, decoration level): it depends on nothing else. */
  private groundKey: string | undefined
  /** „Garten“ in the settings (PD-068). */
  private style: GardenStyle
  private readonly grid = new Graphics()
  private readonly cursorGraphic = new Graphics()
  private readonly markGraphic = new Graphics()
  private readonly trailGraphic = new Graphics()
  private readonly emoteGraphic = new Graphics()
  private readonly layers = new Map<LayerId, Container>()
  private readonly observer: ResizeObserver
  private state: RendererState | undefined
  private camera: Camera = { zoom: 1, x: 0, y: 0 }
  private userMovedCamera = false
  private cameraListener: ((camera: Camera) => void) | undefined
  private animationHandle: number | undefined
  /** Celebration requested while a step animation still runs; starts when it ends. */
  private pendingCelebration: number | undefined
  private drawn: { placement: SpritePlacement; sprite: Sprite }[] = []
  private readonly app: Application
  private readonly host: HTMLElement
  private textures: Record<SpriteId, Texture>
  /** The outfit asked for last; `shownOutfit` is the one whose textures are loaded. */
  private outfit: PandaOutfit
  private shownOutfit: PandaOutfit
  private destroyed = false

  private constructor(
    app: Application,
    host: HTMLElement,
    textures: Record<SpriteId, Texture>,
    grain: Texture,
    outfit: PandaOutfit,
    style: GardenStyle,
  ) {
    this.style = style
    this.app = app
    this.host = host
    this.textures = textures
    this.outfit = outfit
    this.shownOutfit = outfit
    this.grain = new TilingSprite({ texture: grain, tileScale: { x: GRAIN_SCALE, y: GRAIN_SCALE } })
    this.grain.position.set(TILE, TILE)
    this.root.addChild(
      this.ground,
      this.grain,
      this.bedMarks,
      this.decor,
      this.grid,
      this.markGraphic,
      this.trailGraphic,
    )
    for (const id of LAYER_ORDER) {
      const layer = new Container()
      this.layers.set(id, layer)
      this.root.addChild(layer)
    }
    this.root.addChild(this.cursorGraphic, this.emoteGraphic)
    app.stage.addChild(this.root)
    this.observer = new ResizeObserver(() => {
      this.resize()
    })
    this.observer.observe(host)
  }

  static async create(host: HTMLElement, outfit: PandaOutfit, style: GardenStyle): Promise<WorldRenderer> {
    const app = new Application()
    await app.init({
      width: Math.max(1, host.clientWidth),
      height: Math.max(1, host.clientHeight),
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoStart: false,
      preference: 'webgl',
    })
    try {
      app.ticker.stop()
      app.canvas.setAttribute('aria-hidden', 'true')
      app.canvas.style.display = 'block'
      host.appendChild(app.canvas)
      const [textures, grain] = await Promise.all([
        loadSpriteTextures(outfit),
        Assets.load<Texture>({ src: urlOf(SAND_GRAIN_FILE), data: { resolution: SVG_RESOLUTION } }),
      ])
      return new WorldRenderer(app, host, textures, grain, outfit, style)
    } catch (e) {
      // Free the WebGL context and remove the canvas: browsers allow only a few contexts, and every
      // failed view would otherwise keep one (the caller shows its fallback).
      app.destroy({ removeView: true }, { children: true, texture: false })
      throw e
    }
  }

  /** Another garden style (PD-068): redraws the scene shown with its shapes and decoration. */
  setGardenStyle(style: GardenStyle): void {
    const s = this.style
    if (
      s.rocks === style.rocks &&
      s.bonsais === style.bonsais &&
      s.decor === style.decor &&
      s.mirrorBamboo === style.mirrorBamboo
    )
      return
    this.style = style
    if (this.state !== undefined) this.setState(this.state)
  }

  /** The garden style and the seed of the scene shown. */
  private look(): GardenLook {
    const state = this.state
    const seed =
      state?.gardenSeed !== undefined
        ? gardenSeed(state.gardenSeed)
        : sizeSeed(state?.world ?? { width: 0, height: 0 })
    return { style: this.style, seed }
  }

  /** Dresses the panda in another outfit (PD-042) and redraws the scene shown. */
  async setOutfit(outfit: PandaOutfit): Promise<void> {
    if (outfit === this.outfit) return
    this.outfit = outfit
    let panda: Awaited<ReturnType<typeof loadTextures>>
    try {
      panda = await loadTextures(PANDA_IDS, outfit)
    } catch (e) {
      // The panda keeps the outfit it shows, and asking for this one again loads it again.
      if (outfit === this.outfit) this.outfit = this.shownOutfit
      throw e
    }
    // Another change may have come in while loading; only the latest one wins.
    if (outfit !== this.outfit || this.destroyed) return
    this.textures = { ...this.textures, ...panda }
    this.shownOutfit = outfit
    if (this.state !== undefined) this.setState(this.state)
  }

  get canvas(): HTMLCanvasElement {
    return this.app.canvas
  }

  getCamera(): Camera {
    return this.camera
  }

  /** Notified after every camera change (zoom, pan, fit, resize). */
  onCameraChange(listener: ((camera: Camera) => void) | undefined): void {
    this.cameraListener = listener
    listener?.(this.camera)
  }

  /** Updates the scene. A different world size refits the camera unless the user moved it. */
  setState(next: RendererState): void {
    this.cancelAnimation()
    const previous = this.state
    this.state = next
    const sizeChanged =
      previous?.world.width !== next.world.width || previous.world.height !== next.world.height
    if (sizeChanged) this.userMovedCamera = false
    this.drawGround()
    this.drawMark()
    this.drawTrail()
    this.drawPlacements(this.scene(next))
    this.drawCursor()
    this.drawEmote()
    if (sizeChanged || !this.userMovedCamera) this.fit()
    else this.render()
  }

  /**
   * Animates one simulation step through its per-action frames, one action after another in equal
   * parts of `durationMs` (visual guidelines: smooth but logically discrete steps; ADR-103). With
   * `stills` (reduced motion) nothing glides: each action's result appears at its time. Ends exactly
   * on the last frame; a new setState cancels it. `trails` (one per frame) lets the paw marks appear
   * action by action, each when its action starts (ADR-108); without it `base.trail` is shown.
   */
  animate(
    frames: readonly World[],
    durationMs: number,
    base: Omit<RendererState, 'world'>,
    stills = false,
    trails?: readonly (readonly PawMark[])[],
  ): void {
    const first = frames[0]
    const last = frames.at(-1)
    if (first === undefined || last === undefined) return
    // A single action under reduced motion has nothing to show in between.
    if (
      frames.length < (stills ? 3 : 2) ||
      durationMs <= 0 ||
      first.width !== last.width ||
      first.height !== last.height
    ) {
      this.setState({ ...base, world: last })
      return
    }
    // A scene that has shown nothing yet (the simulation view appears with the first step, which
    // follows at once, ADR-108) or another size starts from the first frame, with a fitting camera.
    const shown = this.state?.world
    if (shown?.width !== first.width || shown.height !== first.height)
      this.setState({ ...base, world: first })
    this.cancelAnimation()
    const final: RendererState = { ...base, world: last }
    // The trail while action `index` plays: the marks up to and including that action.
    const showTrail = (index: number) => {
      const trail = trails?.[index + 1]
      this.state = trail === undefined ? final : { ...final, trail }
      this.drawTrail()
    }
    this.state = final
    this.drawGround()
    this.drawMark()
    showTrail(0)
    this.drawCursor()
    // The reaction appears once the step has been played.
    this.emoteGraphic.clear()
    const ghosts = layoutWorld(last, TILE).filter((p) => p.ghost)
    const segments = frames.length - 1
    let shownSegment = 0
    const startTime = performance.now()
    const frame = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs)
      if (elapsed >= 1) {
        this.animationHandle = undefined
        this.state = final
        this.drawTrail()
        this.drawPlacements(this.scene(final))
        this.drawEmote()
        this.render()
        const celebration = this.pendingCelebration
        this.pendingCelebration = undefined
        if (celebration !== undefined) this.runCelebration(celebration)
        return
      }
      const position = elapsed * segments
      const index = Math.min(segments - 1, Math.floor(position))
      if (index !== shownSegment) {
        shownSegment = index
        showTrail(index)
      }
      this.showFrame(frames[index], frames[index + 1], stills ? 1 : easeInOut(position - index), ghosts)
      this.animationHandle = requestAnimationFrame(frame)
    }
    this.animationHandle = requestAnimationFrame(frame)
  }

  /** Draws a frozen intermediate frame (render lab, visual regression of animations). */
  showInterpolated(previous: World, next: World, progress: number, base: Omit<RendererState, 'world'>): void {
    this.setState({ ...base, world: next })
    this.showFrame(
      previous,
      next,
      progress,
      layoutWorld(next, TILE).filter((p) => p.ghost),
    )
  }

  private showFrame(
    previous: World | undefined,
    next: World | undefined,
    k: number,
    ghosts: SpritePlacement[],
  ): void {
    if (previous === undefined || next === undefined) return
    this.drawPlacements([...ghosts, ...interpolateFrame(previous, next, k, TILE)])
    this.render()
  }

  private cancelAnimation(): void {
    if (this.animationHandle !== undefined) cancelAnimationFrame(this.animationHandle)
    this.animationHandle = undefined
    this.pendingCelebration = undefined
  }

  /**
   * The panda's little jump of joy after a normal halt (owner feedback on M5). Waits for a running
   * step animation; any new state cancels it. Without duration (reduced motion) nothing happens.
   */
  celebrate(durationMs: number): void {
    if (durationMs <= 0 || this.state === undefined) return
    if (this.animationHandle !== undefined) {
      this.pendingCelebration = durationMs
      return
    }
    this.runCelebration(durationMs)
  }

  private runCelebration(durationMs: number): void {
    const world = this.state?.world
    if (world === undefined) return
    const ghosts = layoutWorld(world, TILE).filter((p) => p.ghost)
    const startTime = performance.now()
    const frame = (now: number) => {
      const k = Math.min(1, (now - startTime) / durationMs)
      this.drawPlacements([...ghosts, ...celebrationFrame(world, k, TILE)])
      this.render()
      this.animationHandle = k < 1 ? requestAnimationFrame(frame) : undefined
    }
    this.animationHandle = requestAnimationFrame(frame)
  }

  /** Shows the whole board including the torus margin ("Gesamtansicht"). */
  fit(): void {
    if (this.state === undefined) return
    const board = boardSize(this.state.world, TILE, true)
    const padding = 8
    const zoom = Math.min(
      (this.app.screen.width - 2 * padding) / board.width,
      (this.app.screen.height - 2 * padding) / board.height,
    )
    const safeZoom = Math.max(0.05, Math.min(ZOOM_MAX, zoom))
    const { width, height } = this.app.screen
    const world = this.state.world
    // Long beds of acceptors (PD-012): instead of tiny cells, keep a readable cell size and follow
    // the panda along the row.
    if (TILE * safeZoom < FOLLOW_CELL_PX && world.width > 3 * world.height) {
      const followZoom = Math.min(FOLLOW_CELL_PX / TILE, (height - 2 * padding) / board.height)
      const pandaCentre = (world.panda.x + 1.5) * TILE * followZoom
      const minX = width - board.width * followZoom - padding
      this.applyCamera({
        zoom: followZoom,
        x: Math.max(minX, Math.min(padding, width / 2 - pandaCentre)),
        y: (height - board.height * followZoom) / 2,
      })
      this.userMovedCamera = false
      return
    }
    this.applyCamera({
      zoom: safeZoom,
      x: (width - board.width * safeZoom) / 2,
      y: (height - board.height * safeZoom) / 2,
    })
    this.userMovedCamera = false
  }

  /** Zooms by `factor` keeping the given screen point fixed. */
  zoomAt(factor: number, screenX: number, screenY: number): void {
    const zoom = Math.max(this.minZoom(), Math.min(ZOOM_MAX, this.camera.zoom * factor))
    const k = zoom / this.camera.zoom
    this.applyCamera({
      zoom,
      x: screenX - (screenX - this.camera.x) * k,
      y: screenY - (screenY - this.camera.y) * k,
    })
    this.userMovedCamera = true
  }

  zoomBy(factor: number): void {
    this.zoomAt(factor, this.app.screen.width / 2, this.app.screen.height / 2)
  }

  panBy(dx: number, dy: number): void {
    this.applyCamera({ ...this.camera, x: this.camera.x + dx, y: this.camera.y + dy })
    this.userMovedCamera = true
  }

  /** World cell under a point in canvas CSS pixels; undefined outside the board (margin included). */
  cellAt(screenX: number, screenY: number): Cell | undefined {
    if (this.state === undefined) return undefined
    const bx = (screenX - this.camera.x) / this.camera.zoom - TILE
    const by = (screenY - this.camera.y) / this.camera.zoom - TILE
    const x = Math.floor(bx / TILE)
    const y = Math.floor(by / TILE)
    const { width, height } = this.state.world
    return x >= 0 && y >= 0 && x < width && y < height ? { x, y } : undefined
  }

  /** Screen rectangle of a cell in canvas CSS pixels. */
  cellRect(cell: Cell): { x: number; y: number; size: number } {
    const size = TILE * this.camera.zoom
    return { x: this.camera.x + (cell.x + 1) * size, y: this.camera.y + (cell.y + 1) * size, size }
  }

  /** Keeps a cell visible (keyboard navigation while zoomed in). */
  revealCell(cell: Cell): void {
    const r = this.cellRect(cell)
    const { width, height } = this.app.screen
    const dx = r.x < 0 ? -r.x + 8 : r.x + r.size > width ? width - r.x - r.size - 8 : 0
    const dy = r.y < 0 ? -r.y + 8 : r.y + r.size > height ? height - r.y - r.size - 8 : 0
    if (dx !== 0 || dy !== 0) this.panBy(dx, dy)
  }

  /** Drawn sprites with their effective size in board units (semantic checks in the render lab). */
  sceneSummary(): {
    sprite: string
    layer: LayerId
    width: number
    height: number
    ghost: boolean
    alpha: number
  }[] {
    return this.drawn.map(({ placement, sprite }) => ({
      sprite: placement.sprite,
      layer: placement.layer,
      width: Math.abs(sprite.width),
      height: Math.abs(sprite.height),
      ghost: placement.ghost,
      alpha: sprite.alpha,
    }))
  }

  resize(): void {
    const width = Math.max(1, this.host.clientWidth)
    const height = Math.max(1, this.host.clientHeight)
    if (width === this.app.screen.width && height === this.app.screen.height) return
    this.app.renderer.resize(width, height)
    if (this.userMovedCamera) this.render()
    else this.fit()
  }

  destroy(): void {
    this.destroyed = true
    this.cancelAnimation()
    this.observer.disconnect()
    this.app.destroy({ removeView: true }, { children: true, texture: false })
  }

  private minZoom(): number {
    if (this.state === undefined) return 0.05
    const board = boardSize(this.state.world, TILE, true)
    const fitZoom = Math.min(this.app.screen.width / board.width, this.app.screen.height / board.height)
    return Math.max(0.05, Math.min(fitZoom * 0.75, 1))
  }

  private applyCamera(camera: Camera): void {
    this.camera = camera
    this.root.position.set(camera.x, camera.y)
    this.root.scale.set(camera.zoom)
    this.render()
    this.cameraListener?.(camera)
  }

  private render(): void {
    this.app.render()
  }

  private drawGround(): void {
    const state = this.state
    if (state === undefined) return
    const { world, gridVisible, bed } = state
    const board = boardSize(world, TILE, true)
    const look = this.look()
    const bedKey = bed === undefined ? '' : `${String(bed.row)}/${String(bed.symbols)}`
    const groundKey = `${world.width}x${world.height}:${look.seed}:${look.style.decor}:${bedKey}`
    // Sand tones, grain and decoration depend only on these (PD-067, PD-068): drawn once for them.
    if (groundKey !== this.groundKey) {
      this.groundKey = groundKey
      const g = this.ground.clear()
      // Margin: the wrapped neighbour cells, drawn faded (no wall, PD-001).
      g.rect(0, 0, board.width, board.height).fill({ color: COLORS.margin })
      for (let y = 0; y < world.height; y++)
        for (let x = 0; x < world.width; x++)
          g.rect((x + 1) * TILE, (y + 1) * TILE, TILE, TILE).fill({
            color: bed === undefined ? sandTone({ x, y }) : grassTone({ x, y }),
          })
      this.grain.width = world.width * TILE
      this.grain.height = world.height * TILE
      // The sand grain belongs to sand; a bed lies in grass.
      this.grain.visible = bed === undefined
      this.drawBed(bed)
      for (const child of this.decor.removeChildren()) child.destroy()
      for (const d of groundDecor(world, TILE, look)) {
        // Nothing lies on the row of the bed: its cells are the word, and only they.
        if (bed !== undefined && Math.abs(d.cy - (bed.row + 0.5) * TILE) < TILE / 2 + d.size / 2) continue
        const sprite = new Sprite(this.textures[d.sprite])
        sprite.anchor.set(0.5)
        sprite.position.set(d.cx + TILE, d.cy + TILE)
        sprite.width = d.size
        sprite.height = d.size
        sprite.rotation = d.rotation
        if (d.mirrored) sprite.scale.x *= -1
        this.decor.addChild(sprite)
      }
    }
    const grid = this.grid.clear()
    if (gridVisible) {
      for (let x = 0; x <= world.width + 2; x++) grid.moveTo(x * TILE, 0).lineTo(x * TILE, board.height)
      for (let y = 0; y <= world.height + 2; y++) grid.moveTo(0, y * TILE).lineTo(board.width, y * TILE)
      grid.stroke({ width: 1.5, color: COLORS.grid, alpha: 0.7 })
    }
    // A bed does not wrap (the rock breaks the ring): no wrap line.
    if (bed !== undefined) return
    // Dashed board edge: marks the wrap line without suggesting a wall.
    const x0 = TILE
    const y0 = TILE
    const x1 = (world.width + 1) * TILE
    const y1 = (world.height + 1) * TILE
    const dash = TILE / 4
    for (let x = x0; x < x1; x += 2 * dash) {
      const end = Math.min(x + dash, x1)
      grid.moveTo(x, y0).lineTo(end, y0).moveTo(x, y1).lineTo(end, y1)
    }
    for (let y = y0; y < y1; y += 2 * dash) {
      const end = Math.min(y + dash, y1)
      grid.moveTo(x0, y).lineTo(x0, end).moveTo(x1, y).lineTo(x1, end)
    }
    grid.stroke({ width: 3, color: COLORS.edge, alpha: 0.85 })
  }

  /**
   * The bed of every symbol and the flag on the end-of-word cell (PD-072), so the word is exactly the
   * soil beds: the empty word has none, a word of one gap has one empty bed.
   */
  private drawBed(bed: BedOutline | undefined): void {
    for (const child of this.bedMarks.removeChildren()) child.destroy()
    if (bed === undefined) return
    const soil = new Graphics()
    const y = (bed.row + 1) * TILE
    for (let x = 0; x < bed.symbols; x++) {
      const left = (x + 1) * TILE
      soil.roundRect(left + 4, y + 4, TILE - 8, TILE - 8, 12).fill({ color: BED_SOIL.rim })
      soil.roundRect(left + 9, y + 9, TILE - 18, TILE - 18, 8).fill({ color: BED_SOIL.inside })
      for (const k of [0.4, 0.62])
        soil
          .moveTo(left + 15, y + k * TILE)
          .lineTo(left + TILE - 15, y + k * TILE)
          .stroke({ width: 2, color: BED_SOIL.furrow, alpha: 0.45 })
    }
    this.bedMarks.addChild(soil)
    const m = SPRITE_METRICS['end-flag']
    const flag = new Sprite(this.textures['end-flag'])
    flag.anchor.set(1, 1)
    flag.width = m.widthOfCell * TILE
    flag.height = m.widthOfCell * m.aspect * TILE
    // At the right edge of the end-of-word cell, standing on its lower part.
    flag.position.set((bed.symbols + 2) * TILE - TILE * 0.06, y + TILE * 0.9)
    this.bedMarks.addChild(flag)
  }

  private drawPlacements(placements: readonly SpritePlacement[]): void {
    for (const layer of this.layers.values()) {
      for (const child of layer.removeChildren()) child.destroy()
    }
    this.drawn = []
    const look = this.look()
    const bed = this.state?.bed !== undefined
    for (const layout of placements) {
      // A bed does not wrap: no faded neighbours at its edges (PD-072).
      if (bed && layout.ghost) continue
      // The shapes and sides of the garden style (PD-068); the layout itself knows none of them.
      const p = dressPlacement(layout, look, TILE)
      const sprite = new Sprite(this.textures[p.sprite])
      // The panda turns, leans and squashes around its feet; everything else around its centre.
      const anchorY = p.layer === 'panda' ? PANDA_PIVOT_Y : 0.5
      sprite.anchor.set(0.5, anchorY)
      sprite.position.set(p.cx + TILE, p.cy + TILE + (anchorY - 0.5) * p.height + (p.offsetY ?? 0))
      sprite.width = p.width
      sprite.height = p.height
      sprite.scale.x *= p.scaleX ?? 1
      sprite.scale.y *= p.scaleY ?? 1
      sprite.rotation = p.rotation ?? 0
      if (p.mirrored) sprite.scale.x *= -1
      sprite.alpha = (p.ghost ? GHOST_ALPHA : 1) * (p.alpha ?? 1)
      this.layers.get(p.layer)?.addChild(sprite)
      this.drawn.push({ placement: p, sprite })
    }
  }

  private drawTrail(): void {
    const g = this.trailGraphic.clear()
    for (const c of pawPrints(this.state?.trail ?? [], TILE))
      g.circle(c.cx + TILE, c.cy + TILE, c.r).fill({ color: COLORS.paw, alpha: c.alpha * 0.55 })
  }

  /** The objects of a state at rest; a sad panda keeps its sad pose (PD-056). */
  private scene(state: RendererState): SpritePlacement[] {
    return state.emote === 'sad' ? posedFrame(state.world, TILE, 'sad') : layoutWorld(state.world, TILE)
  }

  private drawEmote(): void {
    const g = this.emoteGraphic.clear()
    const state = this.state
    if (state?.emote === undefined) return
    // Above the panda's head, slightly to the right, inside its own cell column.
    const x = (state.world.panda.x + 1) * TILE + TILE * 0.78
    const y = (state.world.panda.y + 1) * TILE + TILE * 0.05
    const r = TILE * 0.24
    if (state.emote === 'bump') {
      const points: number[] = []
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 - Math.PI / 2
        const radius = i % 2 === 0 ? r * 1.15 : r * 0.72
        points.push(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
      }
      g.poly(points).fill({ color: COLORS.bump }).stroke({ width: 2, color: COLORS.ink })
      g.roundRect(x - r * 0.1, y - r * 0.55, r * 0.2, r * 0.7, r * 0.08).fill({ color: COLORS.ink })
      g.circle(x, y + r * 0.42, r * 0.11).fill({ color: COLORS.ink })
      return
    }
    if (state.emote === 'sad') {
      // A small rain cloud with two drops: readable in every facing direction, also from behind.
      // First the outline (each puff a little bigger), then the puffs on top: one outer line only.
      const puffs = [
        [-0.5, 0.1, 0.5],
        [0.05, -0.2, 0.62],
        [0.55, 0.1, 0.48],
      ] as const
      for (const [color, grow] of [
        [COLORS.ink, 2],
        [COLORS.cloud, 0],
      ] as const) {
        for (const [ox, oy, s] of puffs) g.circle(x + r * ox, y + r * oy, r * s + grow)
        g.roundRect(
          x - r * 0.98 - grow,
          y + r * 0.05 - grow,
          r * 1.98 + 2 * grow,
          r * 0.55 + 2 * grow,
          r * 0.25,
        )
        g.fill({ color })
      }
      for (const ox of [-0.35, 0.3])
        g.ellipse(x + r * ox, y + r * 0.95, r * 0.13, r * 0.22).fill({ color: COLORS.rain })
      return
    }
    g.circle(x, y, r).fill({ color: COLORS.bubble }).stroke({ width: 2, color: COLORS.ink })
    g.circle(x - r * 0.95, y + r * 0.95, r * 0.18)
      .fill({ color: COLORS.bubble })
      .stroke({ width: 2, color: COLORS.ink })
    // "Zz": two zigzag letters.
    for (const [ox, oy, s] of [
      [-0.45, -0.05, 0.42],
      [0.15, -0.35, 0.32],
    ] as const) {
      const left = x + r * ox
      const top = y + r * oy
      const size = r * s
      g.moveTo(left, top)
        .lineTo(left + size, top)
        .lineTo(left, top + size)
        .lineTo(left + size, top + size)
        .stroke({ width: 2.5, color: COLORS.ink })
    }
  }

  /** A filled cell with a thick frame: different from the thin keyboard cursor, also without colour. */
  private drawMark(): void {
    const g = this.markGraphic.clear()
    const mark = this.state?.mark
    if (mark === undefined) return
    const x = (mark.x + 1) * TILE
    const y = (mark.y + 1) * TILE
    g.roundRect(x + 4, y + 4, TILE - 8, TILE - 8, 10)
      .fill({ color: COLORS.mark, alpha: 0.28 })
      .stroke({ width: 6, color: COLORS.mark })
  }

  private drawCursor(): void {
    const g = this.cursorGraphic.clear()
    const cursor = this.state?.cursor
    if (cursor === undefined) return
    const x = (cursor.x + 1) * TILE
    const y = (cursor.y + 1) * TILE
    g.roundRect(x + 2, y + 2, TILE - 4, TILE - 4, 8).stroke({ width: 7, color: COLORS.cursorHalo })
    g.roundRect(x + 2, y + 2, TILE - 4, TILE - 4, 8).stroke({ width: 4, color: COLORS.cursor })
  }
}
