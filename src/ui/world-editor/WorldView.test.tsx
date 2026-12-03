// WorldView wiring (PD-010, ADR-038, ADR-045, ADR-103): what the canvas host hands the PixiJS
// renderer, and how it reacts to a failed start, outfit changes, keyboard, wheel and pointer input.
// The renderer itself needs WebGL, so it is replaced by a recording double.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cell, World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { gardenStyle, outfit } from '../../state/hooks'
import { DEFAULT_GARDEN_STYLE } from '../../core/garden-style'
import { GardenSeedContext } from './garden-seed'
import type { StepAnimation } from '../../state/simulation'
import { WorldView, type WorldViewProps } from './WorldView'

const fake = vi.hoisted(() => {
  class FakeRenderer {
    /** The outfit the renderer was started with. */
    readonly outfit: string
    constructor(outfit: string) {
      this.outfit = outfit
    }
    cameraListener: ((camera: { zoom: number; x: number; y: number }) => void) | undefined
    readonly setState = vi.fn()
    readonly animate = vi.fn()
    readonly celebrate = vi.fn()
    readonly zoomAt = vi.fn()
    readonly zoomBy = vi.fn()
    readonly panBy = vi.fn()
    readonly fit = vi.fn()
    readonly revealCell = vi.fn()
    readonly destroy = vi.fn()
    readonly setOutfit = vi.fn((): Promise<void> => Promise.resolve())
    readonly setGardenStyle = vi.fn()
    /** One cell per 10 × 10 screen pixels; beyond 50 × 40 pixels (the margin) there is no cell. */
    readonly cellAt = vi.fn((x: number, y: number) =>
      x >= 50 || y >= 40 ? undefined : { x: Math.floor(x / 10), y: Math.floor(y / 10) },
    )
    readonly onCameraChange = vi.fn((listener: FakeRenderer['cameraListener']) => {
      this.cameraListener = listener
    })
  }
  const state = {
    instances: [] as FakeRenderer[],
    mode: 'resolve' as 'resolve' | 'reject' | 'manual',
    release: undefined as (() => void) | undefined,
  }
  const create = vi.fn((_host: HTMLElement, outfitId: string): Promise<FakeRenderer> => {
    const renderer = new FakeRenderer(outfitId)
    state.instances.push(renderer)
    if (state.mode === 'reject') return Promise.reject(new Error('WebGL unavailable'))
    if (state.mode === 'manual')
      return new Promise((resolve) => {
        state.release = () => {
          resolve(renderer)
        }
      })
    return Promise.resolve(renderer)
  })
  return { state, create }
})

vi.mock('../../render/world-renderer', () => ({ TILE: 64, WorldRenderer: { create: fake.create } }))

beforeAll(() => {
  // jsdom has no pointer capture.
  Element.prototype.setPointerCapture = () => undefined
})
afterAll(() => {
  Reflect.deleteProperty(Element.prototype, 'setPointerCapture')
})
beforeEach(() => {
  fake.state.instances = []
  fake.state.mode = 'resolve'
  fake.create.mockClear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.classList.remove('reduce-motion')
  outfit().getState().setOutfit('classic')
})

const WORLD: World = createWorld(5, 4)

function view(props: Partial<WorldViewProps> = {}) {
  const onCursorChange = vi.fn<(cell: Cell) => void>()
  const all: WorldViewProps = {
    world: WORLD,
    gridVisible: true,
    cursor: { x: 0, y: 0 },
    label: 'Testgarten',
    onCursorChange,
    ...props,
  }
  const result = render(<WorldView {...all} />)
  const rerender = (next: Partial<WorldViewProps>) => {
    result.rerender(<WorldView {...all} {...next} />)
  }
  return {
    ...result,
    onCursorChange,
    rerender,
    canvas: screen.getByRole('application', { name: 'Testgarten' }),
  }
}

/** Renders and waits until the renderer has started; returns the renderer double. */
async function ready(props: Partial<WorldViewProps> = {}) {
  const v = view(props)
  await waitFor(() => {
    expect(v.canvas).toHaveAttribute('data-ready', 'true')
  })
  // Let the effects of the ready render run.
  await act(() => Promise.resolve())
  const renderer = fake.state.instances.at(-1)
  if (renderer === undefined) throw new Error('no renderer')
  return { ...v, renderer }
}

const lastState = (renderer: { setState: { mock: { calls: unknown[][] } } }) =>
  renderer.setState.mock.calls.at(-1)?.[0] as Record<string, unknown> | undefined

describe('WorldView: starting the renderer', () => {
  it('shows „Grafik wird geladen …“ until the renderer is ready, then hands it the world and grid', async () => {
    fake.state.mode = 'manual'
    const { canvas } = view({ gridVisible: false })
    expect(screen.getByText('Grafik wird geladen …')).toBeInTheDocument()
    expect(canvas).toHaveAttribute('data-ready', 'false')
    expect(fake.create).toHaveBeenCalledWith(canvas, 'classic', DEFAULT_GARDEN_STYLE)
    act(() => {
      fake.state.release?.()
    })
    await waitFor(() => {
      expect(canvas).toHaveAttribute('data-ready', 'true')
    })
    expect(screen.queryByText('Grafik wird geladen …')).toBeNull()
    // The world is handed over by an effect of the ready render. Without keyboard focus the scene
    // shows no cursor.
    await waitFor(() => {
      expect(lastState(fake.state.instances[0]!)).toEqual({ gridVisible: false, world: WORLD })
    })
  })

  it('a renderer that cannot start says so in an alert instead of loading forever', async () => {
    fake.state.mode = 'reject'
    view()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Garten konnte nicht gezeichnet werden. Die Objektliste zeigt ihn trotzdem vollständig.',
    )
    expect(screen.queryByText('Grafik wird geladen …')).toBeNull()
    expect(screen.getByRole('application', { name: 'Testgarten' })).toHaveAttribute('data-ready', 'false')
  })

  it('a renderer that arrives after unmount is destroyed at once and never shown', async () => {
    fake.state.mode = 'manual'
    const { unmount } = view()
    unmount()
    act(() => {
      fake.state.release?.()
    })
    await waitFor(() => {
      expect(fake.state.instances[0]?.destroy).toHaveBeenCalledTimes(1)
    })
    expect(fake.state.instances[0]?.setState).not.toHaveBeenCalled()
  })

  it('destroys a running renderer on unmount', async () => {
    const { renderer, unmount } = await ready()
    unmount()
    expect(renderer.destroy).toHaveBeenCalledTimes(1)
  })

  it('starts with the outfit of the profile and publishes the camera as cell size and origin', async () => {
    outfit().getState().setOutfit('ninja')
    const { renderer, canvas } = await ready()
    expect(renderer.outfit).toBe('ninja')
    act(() => {
      renderer.cameraListener?.({ zoom: 0.5, x: 10, y: 20 })
    })
    expect(canvas).toHaveAttribute('data-cell-size', '32')
    expect(canvas).toHaveAttribute('data-origin-x', '42')
    expect(canvas).toHaveAttribute('data-origin-y', '52')
  })
})

describe('WorldView: garden style (PD-068)', () => {
  afterEach(() => {
    gardenStyle().getState().setStyle(DEFAULT_GARDEN_STYLE)
  })

  it('redraws the scene in a newly chosen garden style', async () => {
    const { renderer } = await ready()
    act(() => {
      gardenStyle().getState().setStyle({ decor: 5 })
    })
    expect(renderer.setGardenStyle).toHaveBeenLastCalledWith({ ...DEFAULT_GARDEN_STYLE, decor: 5 })
  })

  it('chooses the look for the level of the page, or for an explicit seed', async () => {
    const plain = await ready()
    expect(lastState(plain.renderer)).not.toHaveProperty('gardenSeed')
    plain.unmount()

    render(
      <GardenSeedContext.Provider value="L10-erste-schritte">
        <WorldView
          world={WORLD}
          gridVisible
          cursor={{ x: 0, y: 0 }}
          label="Levelgarten"
          onCursorChange={vi.fn()}
        />
      </GardenSeedContext.Provider>,
    )
    await waitFor(() => {
      expect(lastState(fake.state.instances.at(-1)!)).toMatchObject({ gardenSeed: 'L10-erste-schritte' })
    })

    const own = await ready({ gardenSeed: 'preview-2' })
    expect(lastState(own.renderer)).toMatchObject({ gardenSeed: 'preview-2' })
  })
})

describe('WorldView: outfit (PD-042)', () => {
  it('redraws the scene in a newly chosen outfit', async () => {
    const { renderer } = await ready()
    act(() => {
      outfit().getState().setOutfit('karate')
    })
    expect(renderer.setOutfit).toHaveBeenLastCalledWith('karate')
  })

  it('keeps the outfit shown when the new one fails to load and logs the cause', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { renderer } = await ready()
    const cause = new Error('404')
    renderer.setOutfit.mockImplementationOnce(() => Promise.reject(cause))
    act(() => {
      outfit().getState().setOutfit('girl')
    })
    await waitFor(() => {
      expect(logged).toHaveBeenCalledWith('Pandomat: outfit could not be loaded', 'girl', cause)
    })
    expect(screen.queryByRole('alert')).toBeNull()
    logged.mockRestore()
  })
})

describe('WorldView: scene state', () => {
  it('shows the keyboard cursor only while the world has focus', async () => {
    const { renderer, canvas } = await ready({ cursor: { x: 2, y: 1 } })
    act(() => {
      canvas.focus()
    })
    expect(lastState(renderer)).toMatchObject({ cursor: { x: 2, y: 1 } })
    act(() => {
      canvas.blur()
    })
    expect(lastState(renderer)).not.toHaveProperty('cursor')
  })

  it('passes trail, emote and the marked cell; a new mark object with the same cell does not redraw', async () => {
    const trail = [{ x: 1, y: 1, direction: 'east' as const }]
    const { renderer, rerender } = await ready({ trail, emote: 'bump', mark: { x: 3, y: 2 } })
    expect(lastState(renderer)).toEqual({
      gridVisible: true,
      trail,
      emote: 'bump',
      mark: { x: 3, y: 2 },
      world: WORLD,
    })
    const calls = renderer.setState.mock.calls.length
    rerender({ trail, emote: 'bump', mark: { x: 3, y: 2 } })
    expect(renderer.setState).toHaveBeenCalledTimes(calls)
  })

  it('animates a new step once, one action after another, and shows later states without animating', async () => {
    const after = { ...WORLD, panda: { ...WORLD.panda, x: 3 } }
    const animation: StepAnimation = { id: 101, step: 1, frames: [WORLD, WORLD, after], trails: [[], [], []] }
    const { renderer, rerender } = await ready({ animation, animationMs: 150 })
    // Two actions (three frames) take two action times.
    expect(renderer.animate).toHaveBeenCalledWith(animation.frames, 300, { gridVisible: true }, false, [
      [],
      [],
      [],
    ])
    expect(renderer.setState).not.toHaveBeenCalled()
    rerender({ animation, animationMs: 150, world: after })
    expect(renderer.animate).toHaveBeenCalledTimes(1)
    expect(lastState(renderer)).toEqual({ gridVisible: true, world: after })
  })

  it('reduced motion (the app switch on <html>) plays the actions as still pictures', async () => {
    document.documentElement.classList.add('reduce-motion')
    const animation: StepAnimation = { id: 102, step: 1, frames: [WORLD, WORLD] }
    const { renderer } = await ready({ animation, animationMs: 200 })
    expect(renderer.animate).toHaveBeenCalledWith(
      animation.frames,
      200,
      { gridVisible: true },
      true,
      undefined,
    )
  })

  it('the system setting „Bewegung reduzieren“ counts as well (PD-010)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }))
    const animation: StepAnimation = { id: 103, step: 1, frames: [WORLD, WORLD] }
    const { renderer } = await ready({ animation, animationMs: 200, celebrate: 'halt-1' })
    expect(renderer.animate).toHaveBeenCalledWith(
      animation.frames,
      200,
      { gridVisible: true },
      true,
      undefined,
    )
    expect(renderer.celebrate).not.toHaveBeenCalled()
  })

  it('celebrates a normal halt once per new value, but not with reduced motion', async () => {
    const { renderer, rerender } = await ready({ celebrate: 'halt-3' })
    expect(renderer.celebrate).toHaveBeenCalledWith(1100)
    rerender({ celebrate: 'halt-3', gridVisible: false })
    expect(renderer.celebrate).toHaveBeenCalledTimes(1)
    document.documentElement.classList.add('reduce-motion')
    rerender({ celebrate: 'halt-4' })
    expect(renderer.celebrate).toHaveBeenCalledTimes(1)
  })
})

describe('WorldView: keyboard (PD-010)', () => {
  it('arrow keys move the cursor across the torus edges and reveal the cell', async () => {
    const { renderer, canvas, onCursorChange } = await ready({ cursor: { x: 0, y: 0 } })
    fireEvent.keyDown(canvas, { key: 'ArrowLeft' })
    expect(onCursorChange).toHaveBeenLastCalledWith({ x: 4, y: 0 })
    expect(renderer.revealCell).toHaveBeenLastCalledWith({ x: 4, y: 0 })
    fireEvent.keyDown(canvas, { key: 'ArrowUp' })
    expect(onCursorChange).toHaveBeenLastCalledWith({ x: 0, y: 3 })
    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    expect(onCursorChange).toHaveBeenLastCalledWith({ x: 1, y: 0 })
    fireEvent.keyDown(canvas, { key: 'ArrowDown' })
    expect(onCursorChange).toHaveBeenLastCalledWith({ x: 0, y: 1 })
  })

  it('Enter and Space apply the tool at the cursor while editing; a shown world ignores them', async () => {
    const apply = vi.fn()
    const editing = await ready({ cursor: { x: 2, y: 3 }, editing: { panTool: false, apply } })
    fireEvent.keyDown(editing.canvas, { key: 'Enter' })
    fireEvent.keyDown(editing.canvas, { key: ' ' })
    expect(apply.mock.calls).toEqual([[{ x: 2, y: 3 }], [{ x: 2, y: 3 }]])
    editing.unmount()

    const shown = await ready()
    fireEvent.keyDown(shown.canvas, { key: 'Enter' })
    expect(shown.onCursorChange).not.toHaveBeenCalled()
  })

  it('plus, equals and minus zoom, 0 fits the whole garden; other keys do nothing', async () => {
    const { renderer, canvas, onCursorChange } = await ready()
    fireEvent.keyDown(canvas, { key: '+' })
    fireEvent.keyDown(canvas, { key: '=' })
    fireEvent.keyDown(canvas, { key: '-' })
    expect(renderer.zoomBy.mock.calls).toEqual([[1.25], [1.25], [0.8]])
    fireEvent.keyDown(canvas, { key: '0' })
    expect(renderer.fit).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(canvas, { key: 'a' })
    expect(renderer.zoomBy).toHaveBeenCalledTimes(3)
    expect(onCursorChange).not.toHaveBeenCalled()
  })

  it('describes the cell under the cursor as text, with a custom description when given', async () => {
    const world = { ...WORLD, rocks: [{ x: 1, y: 0 }] }
    const { rerender, canvas } = await ready({ world, cursor: { x: 1, y: 0 } })
    expect(canvas).toHaveAccessibleDescription('Feld (1 | 0): Felsen')
    rerender({ world, cursor: { x: 1, y: 0 }, describe: (_w, c) => `Antwortfeld ${String(c.x)}` })
    expect(canvas).toHaveAccessibleDescription('Antwortfeld 1')
  })
})

describe('WorldView: zoom buttons, wheel and pointer (ADR-038, ADR-045)', () => {
  it('the „Ansicht“ buttons zoom in, out and fit', async () => {
    const { renderer } = await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }))
    fireEvent.click(screen.getByRole('button', { name: 'Verkleinern' }))
    fireEvent.click(screen.getByRole('button', { name: 'Gesamtansicht' }))
    expect(renderer.zoomBy.mock.calls).toEqual([[1.25], [0.8]])
    expect(renderer.fit).toHaveBeenCalledTimes(1)
  })

  it('a plain wheel leaves the zoom alone; Ctrl + wheel zooms at the pointer', async () => {
    const { renderer, canvas } = await ready()
    fireEvent.wheel(canvas, { deltaY: 100, clientX: 30, clientY: 40 })
    expect(renderer.zoomAt).not.toHaveBeenCalled()
    const zoom = new WheelEvent('wheel', {
      deltaY: -500,
      clientX: 30,
      clientY: 40,
      ctrlKey: true,
      cancelable: true,
    })
    canvas.dispatchEvent(zoom)
    expect(zoom.defaultPrevented).toBe(true)
    expect(renderer.zoomAt).toHaveBeenCalledWith(Math.E, 30, 40)
  })

  it('one drag paints cell after cell as one gesture; the next drag is a new gesture', async () => {
    const apply = vi.fn<(cell: Cell, gesture?: string) => void>()
    const { canvas } = await ready({ editing: { panTool: false, apply } })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 5, clientY: 5, button: 0, pointerType: 'mouse' })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 8, clientY: 6 })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 15, clientY: 5 })
    fireEvent.pointerUp(canvas, { pointerId: 1 })
    expect(apply.mock.calls.map(([cell]) => cell)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ])
    const first = apply.mock.calls[0]?.[1]
    expect(apply.mock.calls[1]?.[1]).toBe(first)
    // A move after the pointer went up does nothing.
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 25, clientY: 5 })
    expect(apply).toHaveBeenCalledTimes(2)
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 25, clientY: 25, button: 0, pointerType: 'mouse' })
    expect(apply).toHaveBeenLastCalledWith({ x: 2, y: 2 }, expect.any(String))
    expect(apply.mock.calls[2]?.[1]).not.toBe(first)
  })

  it('a press on the margin outside the cells applies nothing', async () => {
    const apply = vi.fn()
    const { canvas } = await ready({ editing: { panTool: false, apply } })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 55, clientY: 5, button: 0, pointerType: 'mouse' })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 5, clientY: 45 })
    expect(apply).not.toHaveBeenCalled()
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 5, clientY: 5 })
    expect(apply).toHaveBeenCalledWith({ x: 0, y: 0 }, expect.any(String))
  })

  it('pointer and wheel input before the renderer is ready changes nothing; the cursor still moves', () => {
    fake.state.mode = 'manual'
    const apply = vi.fn()
    const { canvas, onCursorChange } = view({ editing: { panTool: false, apply } })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 5, clientY: 5, button: 0, pointerType: 'mouse' })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 15, clientY: 5 })
    fireEvent.pointerUp(canvas, { pointerId: 1 })
    fireEvent.wheel(canvas, { deltaY: 100, ctrlKey: true })
    fireEvent.keyDown(canvas, { key: '+' })
    expect(apply).not.toHaveBeenCalled()
    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    expect(onCursorChange).toHaveBeenCalledWith({ x: 1, y: 0 })
    const renderer = fake.state.instances[0]
    expect(renderer?.zoomAt).not.toHaveBeenCalled()
    expect(renderer?.zoomBy).not.toHaveBeenCalled()
  })

  it('the pan tool and the middle mouse button move the world instead of painting', async () => {
    const apply = vi.fn()
    const pan = await ready({ editing: { panTool: true, apply } })
    fireEvent.pointerDown(pan.canvas, {
      pointerId: 1,
      clientX: 10,
      clientY: 10,
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.pointerMove(pan.canvas, { pointerId: 1, clientX: 14, clientY: 7 })
    expect(pan.renderer.panBy).toHaveBeenCalledWith(4, -3)
    fireEvent.pointerUp(pan.canvas, { pointerId: 1 })
    pan.unmount()

    const paint = await ready({ editing: { panTool: false, apply } })
    fireEvent.pointerDown(paint.canvas, {
      pointerId: 1,
      clientX: 10,
      clientY: 10,
      button: 1,
      pointerType: 'mouse',
    })
    fireEvent.pointerMove(paint.canvas, { pointerId: 1, clientX: 30, clientY: 10 })
    expect(paint.renderer.panBy).toHaveBeenCalledWith(20, 0)
    expect(apply).not.toHaveBeenCalled()
  })

  it('on a shown world one finger scrolls the page, two fingers pinch-zoom around their middle', async () => {
    const { renderer, canvas, onCursorChange } = await ready()
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 0, clientY: 0, pointerType: 'touch' })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 0, clientY: 30 })
    expect(renderer.panBy).not.toHaveBeenCalled()
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 40, clientY: 0, pointerType: 'touch' })
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 0, clientY: 80 })
    // The fingers were 40 px apart and are now 80 px apart: zoom by 2 around their middle (0, 40).
    expect(renderer.zoomAt).toHaveBeenLastCalledWith(2, 0, 40)
    expect(onCursorChange).not.toHaveBeenCalled()
    fireEvent.pointerCancel(canvas, { pointerId: 1 })
    fireEvent.pointerUp(canvas, { pointerId: 2 })
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 10, clientY: 10 })
    expect(renderer.zoomAt).toHaveBeenCalledTimes(1)
  })
})
