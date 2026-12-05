// Canvas host for the PixiJS world plus pointer, wheel, pinch and keyboard interaction.
// Used for editing (with a tool) and for showing simulation snapshots (read-only, animated).
import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Cell, World } from '../../core/types'
import { wrap } from '../../core/world'
import { t } from '../../i18n'
import {
  gardenStyle as gardenStyleStore,
  outfit as outfitStore,
  useGardenStyle,
  useOutfit,
} from '../../state/hooks'
import { GardenSeedContext } from './garden-seed'
import type { StepAnimation } from '../../state/simulation'
import type { PawMark } from '../../render/layout'
import {
  TILE,
  WorldRenderer,
  type BedOutline,
  type Camera,
  type PandaEmote,
} from '../../render/world-renderer'
import { Icon } from '../icons'
import { describeCell } from './describe'
import { isZoomWheel, useWheelHint, WheelHint } from '../wheel-hint'

interface PointerInfo {
  x: number
  y: number
}

export interface WorldViewProps {
  readonly world: World
  readonly gridVisible: boolean
  readonly cursor: Cell
  readonly label: string
  readonly onCursorChange: (cell: Cell) => void
  /** Editing mode: the selected tool is applied to cells (one gesture per pointer drag). */
  readonly editing?: {
    readonly panTool: boolean
    readonly apply: (cell: Cell, gesture?: string) => void
  }
  /** Simulation mode: animate this step (frames per action). */
  readonly animation?: StepAnimation | undefined
  /** Animation time of one action; a step with n actions plays them one after another (ADR-103). */
  readonly animationMs?: number
  /** A new value lets the panda celebrate once (normal halt); undefined: no celebration. */
  readonly celebrate?: string | undefined
  /** Paw prints of the way walked so far (ADR-035). */
  readonly trail?: readonly PawMark[]
  /** Reaction above the panda: bumped into something or fell asleep at the step limit. */
  readonly emote?: PandaEmote | undefined
  /** „Was passiert?“ (ADR-104): the chosen answer cell, marked also while the world has no focus. */
  readonly mark?: Cell | undefined
  /** Text alternative of the cell under the keyboard cursor; default: `describeCell`. */
  readonly describe?: (world: World, cell: Cell) => string
  /** What the garden look is chosen for (PD-068); defaults to the level of the page. */
  readonly gardenSeed?: string
  /** An acceptor bed (PD-072): its row and number of symbols; drawn as soil beds and a flag. */
  readonly bed?: BedOutline | undefined
}

let gestureCounter = 0
const CELEBRATION_MS = 1100

/** System setting or the app's own switch (PD-010; the App puts `reduce-motion` on <html>). */
function prefersReducedMotion(): boolean {
  if (document.documentElement.classList.contains('reduce-motion')) return true
  return (
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function WorldView(props: WorldViewProps) {
  const {
    world,
    gridVisible,
    cursor,
    editing,
    animation,
    animationMs = 0,
    celebrate,
    onCursorChange,
    trail,
    emote,
    mark,
    describe = describeCell,
    bed,
  } = props
  const hostRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<WorldRenderer | undefined>(undefined)
  const pointers = useRef(new Map<number, PointerInfo>())
  const gesture = useRef<{ id: string; last?: Cell; panning: boolean; pinch?: number } | undefined>(undefined)
  const lastAnimation = useRef<number | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [focused, setFocused] = useState(false)
  const [camera, setCamera] = useState<Camera | undefined>(undefined)
  const descriptionId = useId()
  const [wheelHint, showWheelHint] = useWheelHint()
  const outfit = useOutfit((s) => s.outfit)
  const style = useGardenStyle((s) => s.style)
  // „Garten“ (PD-068): an explicit seed (the settings preview), else the level of the page.
  const levelSeed = useContext(GardenSeedContext)
  const gardenSeed = props.gardenSeed ?? levelSeed

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    let cancelled = false
    // The outfit at mount time; later changes go through setOutfit below.
    WorldRenderer.create(host, outfitStore().getState().outfit, gardenStyleStore().getState().style).then(
      (renderer) => {
        if (cancelled) {
          renderer.destroy()
          return
        }
        rendererRef.current = renderer
        renderer.onCameraChange(setCamera)
        setReady(true)
      },
      () => {
        if (!cancelled) setFailed(true)
      },
    )
    return () => {
      cancelled = true
      rendererRef.current?.destroy()
      rendererRef.current = undefined
    }
  }, [])

  // „Dein Panda“ (PD-042): a new outfit redraws the scene shown.
  useEffect(() => {
    // A failed load keeps the outfit shown; the cause goes to the console instead of vanishing.
    if (ready)
      rendererRef.current?.setOutfit(outfit).catch((e: unknown) => {
        console.error('Pandomat: outfit could not be loaded', outfit, e)
      })
  }, [ready, outfit])

  // „Garten“ in the settings (PD-068): a new style redraws the scene shown.
  useEffect(() => {
    if (ready) rendererRef.current?.setGardenStyle(style)
  }, [ready, style])

  // By value: a new object with the same cell must not restart the scene (and cancel an animation).
  const markX = mark?.x
  const markY = mark?.y
  const bedRow = bed?.row
  const bedSymbols = bed?.symbols
  useEffect(() => {
    const renderer = rendererRef.current
    if (!ready || renderer === undefined) return
    const base = {
      gridVisible,
      ...(focused ? { cursor } : {}),
      ...(trail === undefined ? {} : { trail }),
      ...(emote === undefined ? {} : { emote }),
      ...(markX === undefined || markY === undefined ? {} : { mark: { x: markX, y: markY } }),
      ...(gardenSeed === undefined ? {} : { gardenSeed }),
      ...(bedRow === undefined || bedSymbols === undefined
        ? {}
        : { bed: { row: bedRow, symbols: bedSymbols } }),
    }
    // The caller passes an animation only while it belongs to the snapshot shown.
    const isNewAnimation = animation !== undefined && animation.id !== lastAnimation.current
    if (isNewAnimation) {
      lastAnimation.current = animation.id
      // One action after another (#27, ADR-103). Reduced motion: no gliding, but the actions of a
      // step still appear one by one as still pictures.
      const actions = Math.max(1, animation.frames.length - 1)
      renderer.animate(
        animation.frames,
        animationMs * actions,
        base,
        prefersReducedMotion(),
        animation.trails,
      )
    } else {
      renderer.setState({ ...base, world })
    }
  }, [
    ready,
    world,
    gridVisible,
    cursor,
    focused,
    animation,
    animationMs,
    trail,
    emote,
    markX,
    markY,
    gardenSeed,
    bedRow,
    bedSymbols,
  ])

  // After the step effect above, so the jump waits for the last step's animation.
  useEffect(() => {
    const renderer = rendererRef.current
    if (!ready || renderer === undefined || celebrate === undefined) return
    if (!prefersReducedMotion()) renderer.celebrate(CELEBRATION_MS)
  }, [ready, celebrate])

  // A plain wheel scrolls the page; Ctrl/⌘ + wheel or a pinch zooms (ADR-038). Zooming needs a
  // non-passive listener to prevent the browser's own page zoom.
  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    const onWheel = (e: WheelEvent) => {
      const renderer = rendererRef.current
      if (renderer === undefined) return
      if (!isZoomWheel(e)) {
        showWheelHint()
        return
      }
      e.preventDefault()
      const rect = host.getBoundingClientRect()
      renderer.zoomAt(Math.exp(-e.deltaY / 500), e.clientX - rect.left, e.clientY - rect.top)
    }
    host.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      host.removeEventListener('wheel', onWheel)
    }
  }, [showWheelHint])

  const local = (e: PointerEvent): PointerInfo => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const applyAt = (point: PointerInfo) => {
    const g = gesture.current
    const cell = rendererRef.current?.cellAt(point.x, point.y)
    if (g === undefined || cell === undefined) return
    if (g.last?.x === cell.x && g.last.y === cell.y) return
    g.last = cell
    if (editing === undefined) onCursorChange(cell)
    else editing.apply(cell, g.id)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, local(e))
    const twoFingers = pointers.current.size >= 2
    // Touch on a world that is only shown (tester feedback, ADR-045): one finger scrolls the page
    // (`touch-action: pan-x pan-y`), two fingers zoom and move the world.
    if (editing === undefined && e.pointerType === 'touch' && !twoFingers) {
      gesture.current = undefined
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    const panning = editing === undefined || editing.panTool || e.button === 1 || twoFingers
    gestureCounter += 1
    gesture.current = { id: `gesture-${String(gestureCounter)}`, panning }
    if (twoFingers) {
      const [a, b] = [...pointers.current.values()]
      if (a !== undefined && b !== undefined) gesture.current.pinch = Math.hypot(a.x - b.x, a.y - b.y)
    }
    if (!panning) applyAt(local(e))
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(e.pointerId)
    const g = gesture.current
    if (previous === undefined || g === undefined) return
    const point = local(e)
    pointers.current.set(e.pointerId, point)
    const renderer = rendererRef.current
    if (renderer === undefined) return
    if (pointers.current.size >= 2 && g.pinch !== undefined) {
      const [a, b] = [...pointers.current.values()]
      if (a === undefined || b === undefined) return
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      renderer.zoomAt(distance / g.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
      g.pinch = distance
    } else if (g.panning) {
      renderer.panBy(point.x - previous.x, point.y - previous.y)
    } else {
      applyAt(point)
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) gesture.current = undefined
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const renderer = rendererRef.current
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const move = moves[e.key]
    if (move !== undefined) {
      e.preventDefault()
      const next = { x: wrap(cursor.x + move[0], world.width), y: wrap(cursor.y + move[1], world.height) }
      onCursorChange(next)
      renderer?.revealCell(next)
    } else if ((e.key === 'Enter' || e.key === ' ') && editing !== undefined) {
      e.preventDefault()
      editing.apply(cursor)
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      renderer?.zoomBy(1.25)
    } else if (e.key === '-') {
      e.preventDefault()
      renderer?.zoomBy(0.8)
    } else if (e.key === '0') {
      e.preventDefault()
      renderer?.fit()
    }
  }

  const cellSize = camera === undefined ? undefined : TILE * camera.zoom
  return (
    <div className="world-view">
      <div
        ref={hostRef}
        className={`world-canvas${editing === undefined || editing.panTool ? ' tool-pan' : ''}${editing === undefined ? ' is-view' : ''}`}
        role="application"
        aria-label={props.label}
        aria-describedby={descriptionId}
        tabIndex={0}
        data-ready={ready ? 'true' : 'false'}
        data-cell-size={cellSize}
        data-origin-x={camera === undefined || cellSize === undefined ? undefined : camera.x + cellSize}
        data-origin-y={camera === undefined || cellSize === undefined ? undefined : camera.y + cellSize}
        onFocus={() => {
          setFocused(true)
        }}
        onBlur={() => {
          setFocused(false)
        }}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        {!ready && !failed && <p className="world-canvas-status">{t('worldEditor.loading')}</p>}
        {failed && (
          <p className="world-canvas-status" role="alert">
            {t('worldEditor.renderFailed')}
          </p>
        )}
      </div>
      <WheelHint visible={wheelHint} />
      <p id={descriptionId} className="visually-hidden" aria-live="polite">
        {describe(world, cursor)}
      </p>
      <div className="zoom-controls" role="group" aria-label={t('worldEditor.zoomGroup')}>
        <button
          type="button"
          className="icon-button"
          title={t('worldEditor.zoomIn')}
          aria-label={t('worldEditor.zoomIn')}
          onClick={() => rendererRef.current?.zoomBy(1.25)}
        >
          <Icon name="zoomIn" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t('worldEditor.zoomOut')}
          aria-label={t('worldEditor.zoomOut')}
          onClick={() => rendererRef.current?.zoomBy(0.8)}
        >
          <Icon name="zoomOut" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t('worldEditor.zoomFit')}
          aria-label={t('worldEditor.zoomFit')}
          onClick={() => rendererRef.current?.fit()}
        >
          <Icon name="zoomFit" />
        </button>
      </div>
    </div>
  )
}
