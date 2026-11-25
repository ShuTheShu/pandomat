// Canvas host for the PixiJS world plus pointer, wheel, pinch and keyboard interaction.
// The renderer only draws; every edit goes through the world editor store.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Cell } from '../../core/types'
import { t } from '../../i18n'
import { useWorldEditor, type WorldEditorStoreApi } from '../../state/hooks'
import { currentWorld } from '../../state/world-editor'
import { TILE, WorldRenderer, type Camera } from '../../render/world-renderer'
import { Icon } from '../icons'
import { describeCell } from './describe'

interface PointerInfo {
  x: number
  y: number
}

let gestureCounter = 0

export function WorldView({ store }: { readonly store: WorldEditorStoreApi }) {
  const world = useWorldEditor(store, currentWorld)
  const gridVisible = useWorldEditor(store, (s) => s.gridVisible)
  const cursor = useWorldEditor(store, (s) => s.cursor)
  const tool = useWorldEditor(store, (s) => s.tool)
  const hostRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<WorldRenderer | undefined>(undefined)
  const pointers = useRef(new Map<number, PointerInfo>())
  const gesture = useRef<{ id: string; last?: Cell; panning: boolean; pinch?: number } | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [focused, setFocused] = useState(false)
  const [camera, setCamera] = useState<Camera | undefined>(undefined)
  const descriptionId = useId()

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    let cancelled = false
    WorldRenderer.create(host).then(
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

  useEffect(() => {
    if (!ready) return
    rendererRef.current?.setState(focused ? { world, gridVisible, cursor } : { world, gridVisible })
  }, [ready, world, gridVisible, cursor, focused])

  // Wheel zoom needs a non-passive listener to prevent page scrolling.
  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    const onWheel = (e: WheelEvent) => {
      const renderer = rendererRef.current
      if (renderer === undefined) return
      e.preventDefault()
      const rect = host.getBoundingClientRect()
      renderer.zoomAt(Math.exp(-e.deltaY / 500), e.clientX - rect.left, e.clientY - rect.top)
    }
    host.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      host.removeEventListener('wheel', onWheel)
    }
  }, [])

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
    store.getState().applyTool(cell, g.id)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    const twoFingers = pointers.current.size >= 2
    const panning = tool === 'pan' || e.button === 1 || twoFingers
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
    const state = store.getState()
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const move = moves[e.key]
    if (move !== undefined) {
      e.preventDefault()
      state.moveCursor(move[0], move[1])
      renderer?.revealCell(store.getState().cursor)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      state.applyTool(state.cursor)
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
        className={`world-canvas tool-${tool}`}
        role="application"
        aria-label={t('worldEditor.viewLabel', { width: world.width, height: world.height })}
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
      <p id={descriptionId} className="visually-hidden" aria-live="polite">
        {describeCell(world, cursor)}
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
