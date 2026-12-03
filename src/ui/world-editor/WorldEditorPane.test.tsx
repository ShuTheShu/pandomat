// Sandbox world editor (requirements §C, PD-062): the seven tools in one row, „Panda … drehen“,
// icon-only undo/redo, the garden commands always in sight, rejections that can be dismissed, and
// world files in and out. The PixiJS renderer is a double; one cell is 10 × 10 screen pixels.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { serializeDocument } from '../../persistence/export'
import { worldDocument } from '../../state/files'
import { createWorldEditorStore, currentWorld, initialWorldEditorState } from '../../state/world-editor'
import { WorldEditorPane } from './WorldEditorPane'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: {
    create: () =>
      Promise.resolve({
        setState: vi.fn(),
        animate: vi.fn(),
        celebrate: vi.fn(),
        setOutfit: () => Promise.resolve(),
        setGardenStyle: vi.fn(),
        onCameraChange: vi.fn(),
        revealCell: vi.fn(),
        zoomBy: vi.fn(),
        destroy: vi.fn(),
        cellAt: (x: number, y: number) => ({ x: Math.floor(x / 10), y: Math.floor(y / 10) }),
      }),
  },
}))

beforeAll(() => {
  Element.prototype.setPointerCapture = () => undefined
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
afterAll(() => {
  Reflect.deleteProperty(Element.prototype, 'setPointerCapture')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function setup(world: World = createWorld(6, 5)) {
  const store = createWorldEditorStore(initialWorldEditorState(world))
  render(<WorldEditorPane store={store} />)
  const canvas = screen.getByRole('application')
  await waitFor(() => {
    expect(canvas).toHaveAttribute('data-ready', 'true')
  })
  await act(() => Promise.resolve())
  /** One click with the selected tool on cell (x | y). */
  const clickCell = (x: number, y: number) => {
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: x * 10 + 5, clientY: y * 10 + 5, button: 0 })
    fireEvent.pointerUp(canvas, { pointerId: 1 })
  }
  return { store, canvas, clickCell, world: () => currentWorld(store.getState()) }
}

const button = (name: string) => screen.getByRole('button', { name })

describe('WorldEditorPane: layout of a calm sandbox (PD-062)', () => {
  it('offers the seven tools as one picture row, „Felsen“ first selected', async () => {
    await setup()
    const palette = screen.getByRole('group', { name: 'Werkzeug' })
    expect(
      within(palette)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual([
      'Panda setzen',
      'Felsen',
      'Bonsai',
      'Grüner Bambus',
      'Goldener Bambus',
      'Entfernen',
      'Verschieben',
    ])
    expect(within(palette).getByRole('radio', { name: 'Felsen' })).toBeChecked()
  })

  it('keeps every garden command in sight in the group „Garten“, and the turn and edit groups apart', async () => {
    await setup()
    const garden = screen.getByRole('group', { name: 'Garten' })
    for (const name of ['Raster anzeigen', 'Größe ändern …', 'Neuer Garten …', 'Garten exportieren'])
      expect(within(garden).getByRole('button', { name })).toBeVisible()
    expect(within(garden).getByLabelText('Garten importieren')).toHaveAttribute('type', 'file')
    const turn = screen.getByRole('group', { name: 'Panda drehen' })
    expect(
      within(turn)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Panda links drehen', 'Panda rechts drehen'])
    const edit = screen.getByRole('group', { name: 'Bearbeiten' })
    expect(within(edit).getByRole('button', { name: 'Rückgängig' })).toBeDisabled()
    expect(within(edit).getByRole('button', { name: 'Wiederholen' })).toBeDisabled()
    expect(screen.getByText(/Dieser Garten hat keine Mauern/)).toBeInTheDocument()
    expect(screen.getByRole('application')).toHaveAccessibleName(/^Garten mit 6 × 5 Feldern\./)
  })
})

describe('WorldEditorPane: editing', () => {
  it('a click places the selected object; the object list says so; undo and redo take it back and forth', async () => {
    const user = userEvent.setup()
    const { clickCell, world } = await setup()
    await user.click(screen.getByRole('radio', { name: 'Bonsai' }))
    clickCell(4, 1)
    expect(world().bonsais).toEqual([{ x: 4, y: 1 }])
    expect(screen.getByText('1 Bonsai')).toBeInTheDocument()
    await user.click(button('Rückgängig'))
    expect(world().bonsais).toEqual([])
    expect(button('Wiederholen')).toBeEnabled()
    await user.click(button('Wiederholen'))
    expect(world().bonsais).toEqual([{ x: 4, y: 1 }])
  })

  it('Ctrl+Z undoes, Ctrl+Y and Ctrl+Shift+Z redo; plain Z does nothing', async () => {
    const { canvas, clickCell, world } = await setup()
    clickCell(0, 0)
    expect(world().rocks).toEqual([{ x: 0, y: 0 }])
    fireEvent.keyDown(canvas, { key: 'z' })
    expect(world().rocks).toHaveLength(1)
    fireEvent.keyDown(canvas, { key: 'z', ctrlKey: true })
    expect(world().rocks).toEqual([])
    fireEvent.keyDown(canvas, { key: 'y', ctrlKey: true })
    expect(world().rocks).toHaveLength(1)
    fireEvent.keyDown(canvas, { key: 'Z', metaKey: true })
    expect(world().rocks).toEqual([])
    fireEvent.keyDown(canvas, { key: 'Z', ctrlKey: true, shiftKey: true })
    expect(world().rocks).toHaveLength(1)
    fireEvent.keyDown(canvas, { key: 'x', ctrlKey: true })
    expect(world().rocks).toHaveLength(1)
  })

  it('arrow keys move the editor cursor; Enter places the selected object there', async () => {
    const { store, canvas, world } = await setup()
    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    fireEvent.keyDown(canvas, { key: 'ArrowDown' })
    expect(store.getState().cursor).toEqual({ x: 1, y: 1 })
    fireEvent.keyDown(canvas, { key: 'Enter' })
    expect(world().rocks).toEqual([{ x: 1, y: 1 }])
  })

  it('turns the panda with „Panda links drehen“ and „Panda rechts drehen“', async () => {
    const user = userEvent.setup()
    const { world } = await setup()
    expect(world().panda.direction).toBe('south')
    await user.click(button('Panda links drehen'))
    expect(world().panda.direction).toBe('east')
    await user.click(button('Panda rechts drehen'))
    await user.click(button('Panda rechts drehen'))
    expect(world().panda.direction).toBe('west')
  })

  it('a refused edit is explained in an alert that „Hinweis schließen“ dismisses', async () => {
    const user = userEvent.setup()
    const { clickCell, world } = await setup()
    // The panda of a 6 × 5 garden stands on (2 | 2); a rock may not go there.
    clickCell(2, 2)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Panda auf einem Felsen')
    expect(alert).toHaveTextContent('Panda und Felsen können nicht auf demselben Feld (2 | 2) stehen.')
    expect(world().rocks).toEqual([])
    await user.click(within(alert).getByRole('button', { name: 'Hinweis schließen' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('„Raster anzeigen“ is a toggle button', async () => {
    const user = userEvent.setup()
    const { store } = await setup()
    expect(button('Raster anzeigen')).toHaveAttribute('aria-pressed', 'true')
    await user.click(button('Raster anzeigen'))
    expect(button('Raster anzeigen')).toHaveAttribute('aria-pressed', 'false')
    expect(store.getState().gridVisible).toBe(false)
  })

  it('„Verschieben“ moves the view and leaves the garden unchanged', async () => {
    const user = userEvent.setup()
    const { clickCell, world } = await setup()
    await user.click(screen.getByRole('radio', { name: 'Verschieben' }))
    clickCell(0, 0)
    expect(world()).toEqual(createWorld(6, 5))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('„Größe ändern …“ and „Neuer Garten …“ open the size dialog in their mode', async () => {
    const user = userEvent.setup()
    await setup()
    const dialog = screen.getByRole('dialog', { hidden: true })
    expect(dialog).not.toHaveAttribute('open')
    await user.click(button('Größe ändern …'))
    expect(dialog).toHaveAttribute('open')
    expect(dialog).toHaveAccessibleName('Gartengröße ändern')
    await user.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(dialog).not.toHaveAttribute('open')
    await user.click(button('Neuer Garten …'))
    expect(dialog).toHaveAccessibleName('Neuer Garten')
  })
})

describe('WorldEditorPane: world files (ADR-025)', () => {
  it('„Garten importieren“ replaces the garden with a checked world file, undoably', async () => {
    const user = userEvent.setup()
    const { world } = await setup()
    const imported: World = { ...createWorld(4, 3), rocks: [{ x: 3, y: 2 }] }
    const file = new File(
      [serializeDocument(worldDocument(imported, 'Felsgarten'))],
      'felsgarten.pmworld.json',
      {
        type: 'application/json',
      },
    )
    await user.upload(screen.getByLabelText('Garten importieren'), file)
    await waitFor(() => {
      expect(world()).toEqual(imported)
    })
    expect(screen.queryByRole('alert')).toBeNull()
    await user.click(button('Rückgängig'))
    expect(world()).toEqual(createWorld(6, 5))
  })

  it('a broken file is rejected with its name and reason, and the garden stays', async () => {
    const user = userEvent.setup()
    const { world } = await setup()
    const file = new File(['{ kein json'], 'kaputt.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Garten importieren'), file)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('„kaputt.json“ wurde nicht importiert:')
    expect(alert).toHaveTextContent('Datei nicht lesbar: Die Datei enthält kein gültiges JSON.')
    expect(world()).toEqual(createWorld(6, 5))
  })

  it('„Garten exportieren“ downloads the garden shown as a world file', async () => {
    const user = userEvent.setup()
    const blobs: Blob[] = []
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (blob: Blob) => {
        blobs.push(blob)
        return 'blob:garden'
      },
      revokeObjectURL: () => undefined,
    })
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })
    const { clickCell } = await setup()
    clickCell(1, 0)
    await user.click(button('Garten exportieren'))
    await waitFor(() => {
      expect(downloads).toEqual(['mein-garten.pmworld.json'])
    })
    const written = JSON.parse(await blobs[0]!.text()) as { format: string; world: World }
    expect(written.format).toBe('pandomat-world')
    expect(written.world.rocks).toEqual([{ x: 1, y: 0 }])
  })
})
