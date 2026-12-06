// The world as the simulation sees it: the running snapshot read-only with a notice (ADR-053), the
// practice copy of direct control (ADR-058), otherwise the base world; the panda's reaction to the
// end of a run (PD-056) and „Was passiert?“ picks on the world (ADR-104). The PixiJS renderer is a
// recording double.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { wordWorld } from '../../core/acceptor'
import type { Automaton, Cell, Transition, World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { createSimulationStore } from '../../state/simulation'
import { SimulationWorldPane } from './SimulationWorldPane'

const fake = vi.hoisted(() => {
  const make = () => ({
    setState: vi.fn(),
    animate: vi.fn(),
    celebrate: vi.fn(),
    setOutfit: () => Promise.resolve(),
    setGardenStyle: vi.fn(),
    onCameraChange: vi.fn(),
    revealCell: vi.fn(),
    destroy: vi.fn(),
    cellAt: (x: number, y: number) => ({ x: Math.floor(x / 10), y: Math.floor(y / 10) }),
  })
  const state = { instances: [] as ReturnType<typeof make>[] }
  const create = () => {
    const renderer = make()
    state.instances.push(renderer)
    return Promise.resolve(renderer)
  }
  return { state, create }
})

vi.mock('../../render/world-renderer', () => ({ TILE: 64, WorldRenderer: { create: fake.create } }))

beforeAll(() => {
  Element.prototype.setPointerCapture = () => undefined
})
afterAll(() => {
  Reflect.deleteProperty(Element.prototype, 'setPointerCapture')
})
beforeEach(() => {
  fake.state.instances = []
})

const rule = (actions: Transition['actions'], to = 's1'): Automaton => ({
  startStateId: 's1',
  states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to, conditions: {}, actions }],
})
/** 6 × 5 garden; the panda stands on (2 | 2) and looks south. */
const GARDEN: World = createWorld(6, 5)

function simulation(automaton: Automaton, world: World = GARDEN) {
  return createSimulationStore({ world: () => world, automaton: () => automaton })
}

type Props = Parameters<typeof SimulationWorldPane>[0]

async function shown(props: Props) {
  const view = render(<SimulationWorldPane {...props} />)
  const canvas = screen.getByRole('application')
  await waitFor(() => {
    expect(canvas).toHaveAttribute('data-ready', 'true')
  })
  await act(() => Promise.resolve())
  const renderer = fake.state.instances.at(-1)
  if (renderer === undefined) throw new Error('no renderer')
  /** What the renderer was told to show last: a still scene, or the end of an animated step. */
  const scene = (): Record<string, unknown> | undefined => {
    const still = renderer.setState.mock
    const animated = renderer.animate.mock
    if ((animated.invocationCallOrder.at(-1) ?? -1) > (still.invocationCallOrder.at(-1) ?? -1)) {
      const [frames, , base] = animated.calls.at(-1) as [World[], number, Record<string, unknown>]
      return { ...base, world: frames.at(-1) }
    }
    return still.calls.at(-1)?.[0] as Record<string, unknown> | undefined
  }
  return { ...view, canvas, renderer, scene }
}

describe('SimulationWorldPane: which world is shown', () => {
  it('renders nothing without a run, a practice copy or a base world', () => {
    const { container } = render(<SimulationWorldPane simulation={simulation(rule(['move']))} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the base world read-only, without a simulation notice', async () => {
    const { canvas, scene } = await shown({ simulation: simulation(rule(['move'])), baseWorld: GARDEN })
    expect(screen.getByRole('heading', { level: 2, name: 'Garten' })).toBeInTheDocument()
    expect(canvas).toHaveAccessibleName(/^Simulierter Garten mit 6 × 5 Feldern\./)
    expect(screen.queryByRole('status')).toBeNull()
    expect(scene()).toMatchObject({ world: GARDEN, gridVisible: true })
    expect(screen.getByText('Panda auf Feld (2 | 2), Blick nach unten')).toBeInTheDocument()
  })

  it('ADR-053: during a run it shows the snapshot with a notice; „Zurücksetzen“ ends the run', async () => {
    const user = userEvent.setup()
    const sim = simulation(rule(['move']))
    const { scene } = await shown({ simulation: sim, baseWorld: GARDEN, heading: 'Testgarten' })
    act(() => {
      sim.getState().stepForward()
    })
    const notice = screen.getByRole('status')
    expect(notice).toHaveTextContent(
      'Simulation: Der Garten zeigt den aktuellen Schritt. Zum Bearbeiten des Gartens die Simulation zurücksetzen.',
    )
    expect(screen.getByText('Panda auf Feld (2 | 3), Blick nach unten')).toBeInTheDocument()
    await user.click(within(notice).getByRole('button', { name: 'Zurücksetzen' }))
    expect(sim.getState().run).toBeUndefined()
    expect(screen.queryByRole('status')).toBeNull()
    expect(scene()).toMatchObject({ world: GARDEN })
  })

  it('animates the step just made; after a step back the snapshot is shown without animation', async () => {
    const sim = simulation(rule(['move', 'turnLeft']))
    const { renderer, scene } = await shown({ simulation: sim, baseWorld: GARDEN })
    act(() => {
      sim.getState().stepForward()
      sim.getState().stepForward()
    })
    // Two actions per step: three frames, each action takes the action time of „normal“.
    const [frames, ms] = renderer.animate.mock.calls.at(-1) as [World[], number]
    expect(frames).toHaveLength(3)
    expect(ms).toBeGreaterThan(0)
    const animations = renderer.animate.mock.calls.length
    act(() => {
      sim.getState().stepBack()
    })
    expect(renderer.animate).toHaveBeenCalledTimes(animations)
    expect(scene()).toMatchObject({ world: sim.getState().run?.snapshot.world })
  })

  it('ADR-058: direct control shows the practice copy with its own notice; reset discards it', async () => {
    const user = userEvent.setup()
    const sim = simulation(rule(['move']))
    const { renderer } = await shown({ simulation: sim, baseWorld: GARDEN })
    act(() => {
      sim.getState().directAction('move')
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Direktsteuerung: Du steuerst eine Übungskopie des Gartens. Zurücksetzen stellt den Anfang wieder her.',
    )
    expect(renderer.animate).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Panda auf Feld (2 | 3), Blick nach unten')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
    expect(sim.getState().practice).toBeUndefined()
    expect(screen.getByText('Panda auf Feld (2 | 2), Blick nach unten')).toBeInTheDocument()
  })

  it('a compact stage keeps the notice and the reset button out of the way', async () => {
    const sim = simulation(rule(['move']))
    await shown({ simulation: sim, baseWorld: GARDEN, compact: true })
    act(() => {
      sim.getState().stepForward()
    })
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Zurücksetzen' })).toBeNull()
  })
})

describe('SimulationWorldPane: how the panda takes the end of a run (PD-056)', () => {
  it('bumps into the rock that stopped it, the rock cell marked', async () => {
    const world: World = { ...GARDEN, rocks: [{ x: 2, y: 3 }] }
    const sim = simulation(rule(['move']), world)
    const { scene } = await shown({ simulation: sim, baseWorld: world })
    act(() => {
      sim.getState().stepForward()
    })
    expect(sim.getState().run?.snapshot.status).toBe('error')
    expect(scene()).toMatchObject({ emote: 'bump', mark: { x: 2, y: 3 } })
  })

  it('bumps when a direct action fails on the practice copy', async () => {
    const world: World = { ...GARDEN, rocks: [{ x: 2, y: 3 }] }
    const sim = simulation(rule(['move']), world)
    const { scene } = await shown({ simulation: sim, baseWorld: world })
    act(() => {
      sim.getState().directAction('move')
    })
    expect(sim.getState().practiceError?.code).toBe('BLOCKED_BY_ROCK')
    expect(scene()).toMatchObject({ emote: 'bump' })
  })

  it('falls asleep at the step limit', async () => {
    const sim = simulation(rule(['turnLeft']))
    sim.getState().setMaxSteps(1)
    const { scene } = await shown({ simulation: sim, baseWorld: GARDEN })
    act(() => {
      sim.getState().stepForward()
      sim.getState().stepForward()
    })
    expect(sim.getState().run?.snapshot.status).toBe('stepLimitExceeded')
    expect(scene()).toMatchObject({ emote: 'sleep' })
  })

  it.each([
    ['happy', 1, undefined],
    ['sad', 0, 'sad'],
    ['wait', 0, undefined],
  ] as const)(
    'a normal halt with the mood „%s“ celebrates %i times, emote %s',
    async (mood, jumps, emote) => {
      const sim = simulation(rule([], 'STOP'))
      const { renderer, scene } = await shown({ simulation: sim, baseWorld: GARDEN, haltMood: mood })
      act(() => {
        sim.getState().stepForward()
      })
      expect(sim.getState().run?.snapshot.status).toBe('haltedNormally')
      expect(renderer.celebrate).toHaveBeenCalledTimes(jumps)
      expect(scene()?.emote).toBe(emote)
    },
  )
})

describe('SimulationWorldPane: picking a cell for „Was passiert?“ (ADR-104)', () => {
  it('names the question, starts on the chosen cell, marks it and picks the cell under the cursor', async () => {
    const onPick = vi.fn<(cell: Cell) => void>()
    const { canvas, scene } = await shown({
      simulation: simulation(rule(['move'])),
      baseWorld: GARDEN,
      pick: { cell: { x: 4, y: 0 }, label: 'Garten für Frage 1', onPick },
    })
    expect(canvas).toHaveAccessibleName('Garten für Frage 1')
    expect(canvas).toHaveAccessibleDescription(
      'Feld 5 von links in Reihe 1 von oben: leer. Gewählt. Das Feld ist im Garten markiert.',
    )
    expect(scene()).toMatchObject({ mark: { x: 4, y: 0 } })
    fireEvent.keyDown(canvas, { key: 'ArrowDown' })
    expect(canvas).toHaveAccessibleDescription('Feld 5 von links in Reihe 2 von oben: leer')
    fireEvent.keyDown(canvas, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledWith({ x: 4, y: 1 })
  })

  it('a tap on a cell picks it', async () => {
    const onPick = vi.fn<(cell: Cell) => void>()
    const { canvas } = await shown({
      simulation: simulation(rule(['move'])),
      baseWorld: GARDEN,
      pick: { cell: undefined, label: 'Garten für Frage 2', onPick },
    })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 35, clientY: 15, button: 0, pointerType: 'mouse' })
    expect(onPick).toHaveBeenCalledWith({ x: 3, y: 1 })
  })
})

describe('SimulationWorldPane: acceptor bed (PD-012)', () => {
  const even: Automaton = {
    kind: 'acceptor',
    startStateId: 'g',
    states: [
      { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
      { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
    ],
    transitions: [
      { id: 'g1', from: 'g', to: 'u', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'g0', from: 'g', to: 'g', conditions: { blossomKind: 'none' }, actions: ['move'] },
      { id: 'u1', from: 'u', to: 'g', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'u0', from: 'u', to: 'u', conditions: { blossomKind: 'none' }, actions: ['move'] },
    ],
  }

  it('shows the word above the bed and how far it was read, in which state', async () => {
    const bed = wordWorld(['pink', 'none'])
    const sim = createSimulationStore({
      world: () => bed,
      automaton: () => even,
      acceptor: () => ({ alphabet: ['none', 'pink'], trap: 'required' }),
    })
    await shown({
      simulation: sim,
      baseWorld: bed,
      heading: 'Beet',
      acceptor: { alphabet: ['none', 'pink'], stateName: (id) => (id === 'g' ? 'gerade' : 'ungerade') },
    })
    expect(screen.getByText('Wort im Beet')).toBeInTheDocument()
    // Before the run there is no state to name yet.
    expect(screen.getByText(/Gelesen: 0 von 2 Zeichen\.$/)).toBeInTheDocument()
    act(() => {
      sim.getState().stepForward()
    })
    expect(screen.getByText(/Gelesen: 1 von 2 Zeichen\. Zustand: ungerade\.$/)).toBeInTheDocument()
  })
})
