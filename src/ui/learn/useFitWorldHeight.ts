// PD-057: on wide screens the level world takes the height left on the
// screen, so the task, the world and its buttons fit together without scrolling. The PixiJS view
// keeps its own scale logic: it simply fits the board into the smaller host.
import { useLayoutEffect, type RefObject } from 'react'
import type { World } from '../../core/types'
import { boardSize } from '../../render/layout'
import { TILE } from '../../render/world-renderer'

/** Never smaller than this (px), unless the board needs less at full cell size. */
const MIN_HEIGHT = 288
/** Never taller than half the screen and 34rem. */
const MAX_SHARE = 0.5
const MAX_HEIGHT = 544
/** Space kept free below the buttons (px). */
const BOTTOM_GAP = 16
/** Inner padding of the renderer's fit (`WorldRenderer.fit`). */
const PADDING = 16
/** Smallest readable cell (px); long beds scroll with the panda instead (`WorldRenderer.fit`). */
const MIN_CELL = 48

interface Board {
  readonly width: number
  readonly height: number
}

/** Height the board needs at full width; wide, flat beds need much less than a square garden. */
function naturalHeight(board: Board, width: number): number {
  const atFullWidth = ((width - PADDING) * board.height) / board.width + PADDING
  return Math.max(atFullWidth, (board.height / TILE) * MIN_CELL + PADDING)
}

/** The height (px) for the world canvas: the free space, within the limits above. */
export function fitWorldHeight(input: {
  readonly viewport: number
  /** Top of the canvas, relative to the document. */
  readonly canvasTop: number
  readonly canvasWidth: number
  /** Height of the buttons below the world (test bar or direct control). */
  readonly controls: number
  /** Height of the sticky debugger dock (0 without one). */
  readonly dock: number
  /** Board size in renderer pixels (`boardSize`), for its aspect ratio. */
  readonly board: Board
}): number {
  const free = input.viewport - input.canvasTop - input.controls - input.dock - BOTTOM_GAP
  const max = Math.min(MAX_HEIGHT, input.viewport * MAX_SHARE)
  // A flat bed is readable with less: full-size cells are enough as the lower limit.
  const min = Math.min(MIN_HEIGHT, max, input.board.height + PADDING)
  const fitted = Math.max(min, Math.min(free, max))
  return Math.round(Math.min(fitted, naturalHeight(input.board, input.canvasWidth)))
}

/**
 * Sets `--fit-world-height` on the world panel while `enabled` (wide screens). The panel holds the
 * canvas (`.world-canvas`) and its buttons (`.test-bar` or `.direct-play`).
 */
export function useFitWorldHeight(
  panel: RefObject<HTMLElement | null>,
  enabled: boolean,
  world: World,
): void {
  const { width, height } = boardSize(world, TILE, true)
  useLayoutEffect(() => {
    const element = panel.current
    if (element === null) return
    if (!enabled) {
      element.style.removeProperty('--fit-world-height')
      return
    }
    const update = () => {
      const canvas = element.querySelector<HTMLElement>('.world-canvas')
      if (canvas === null) return
      const controls = element.querySelector<HTMLElement>('.test-bar, .direct-play')
      const dock = document.querySelector<HTMLElement>('.debugger.is-dock')
      const rect = canvas.getBoundingClientRect()
      const next = fitWorldHeight({
        viewport: window.innerHeight,
        canvasTop: rect.top + window.scrollY,
        canvasWidth: rect.width,
        controls: controls === null ? 0 : controls.getBoundingClientRect().height + 8,
        dock: dock?.getBoundingClientRect().height ?? 0,
        board: { width, height },
      })
      const value = `${String(next)}px`
      if (element.style.getPropertyValue('--fit-world-height') !== value)
        element.style.setProperty('--fit-world-height', value)
    }
    update()
    window.addEventListener('resize', update)
    // Content above the world can change (a closed notice, a result, the guide): measure again.
    // The canvas height does not move the canvas top, so this settles after one round.
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
    observer?.observe(document.body)
    return () => {
      window.removeEventListener('resize', update)
      observer?.disconnect()
    }
  }, [panel, enabled, width, height])
}
