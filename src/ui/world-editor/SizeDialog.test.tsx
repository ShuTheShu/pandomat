// „Größe ändern …“ and „Neuer Garten …“ (game-semantics §8, PD-007): a preview of every effect,
// sizes outside LIMITS refused before anything changes, undoable like every other edit.
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../../core/limits'
import type { World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import {
  createWorldEditorStore,
  currentWorld,
  initialWorldEditorState,
  undoAvailable,
} from '../../state/world-editor'
import { SizeDialog, type SizeDialogMode } from './SizeDialog'

beforeAll(() => {
  // jsdom knows <dialog> but not its modal methods.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})

function setup(mode: SizeDialogMode | undefined, world: World = createWorld(6, 5)) {
  const store = createWorldEditorStore(initialWorldEditorState(world))
  const onClose = vi.fn()
  const view = render(<SizeDialog store={store} mode={mode} onClose={onClose} />)
  const dialog = () => screen.getByRole('dialog', { hidden: true })
  const width = () =>
    within(dialog()).getByRole<HTMLInputElement>('spinbutton', { name: 'Breite', hidden: true })
  const height = () =>
    within(dialog()).getByRole<HTMLInputElement>('spinbutton', { name: 'Höhe', hidden: true })
  const apply = () => within(dialog()).getByRole('button', { name: 'Übernehmen', hidden: true })
  const rerender = (next: SizeDialogMode | undefined) => {
    view.rerender(<SizeDialog store={store} mode={next} onClose={onClose} />)
  }
  return { store, onClose, dialog, width, height, apply, rerender }
}

describe('SizeDialog: resize', () => {
  it('opens „Gartengröße ändern“ with the current size and the allowed range', () => {
    const { dialog, width, height } = setup('resize')
    expect(dialog()).toHaveAttribute('open')
    expect(dialog()).toHaveAccessibleName('Gartengröße ändern')
    expect(width()).toHaveValue(6)
    expect(height()).toHaveValue(5)
    expect(width()).toHaveAttribute('min', String(LIMITS.worldMinSize))
    expect(width()).toHaveAttribute('max', String(LIMITS.worldMaxSize))
    expect(within(dialog()).getByText('Erlaubt sind 3 bis 20 Felder je Seite.')).toBeInTheDocument()
    expect(within(dialog()).getByText('0 Objekte werden entfernt.')).toBeInTheDocument()
  })

  it('applies a valid size to the garden and closes', async () => {
    const user = userEvent.setup()
    const { store, onClose, width, height, apply } = setup('resize')
    await user.clear(width())
    await user.type(width(), '10')
    await user.clear(height())
    await user.type(height(), '3')
    await user.click(apply())
    const world = currentWorld(store.getState())
    expect([world.width, world.height]).toEqual([10, 3])
    expect(undoAvailable(store.getState())).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each([
    [
      String(LIMITS.worldMinSize - 1),
      'Der Garten ist 2 × 5 Felder groß; erlaubt sind 3 bis 20 Felder je Seite.',
    ],
    [
      String(LIMITS.worldMaxSize + 1),
      'Der Garten ist 21 × 5 Felder groß; erlaubt sind 3 bis 20 Felder je Seite.',
    ],
  ])('refuses the width %s: names the reason and disables „Übernehmen“', async (value, reason) => {
    const user = userEvent.setup()
    const { store, onClose, dialog, width, apply } = setup('resize')
    await user.clear(width())
    await user.type(width(), value)
    expect(within(dialog()).getByText(reason)).toBeInTheDocument()
    expect(apply()).toBeDisabled()
    // Enter in the form does not get around the disabled button.
    fireEvent.submit(apply().closest('form')!)
    expect(currentWorld(store.getState()).width).toBe(6)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('an empty field cannot be applied and shows only what is allowed, never "NaN"', async () => {
    const user = userEvent.setup()
    const { dialog, width, apply } = setup('resize')
    await user.clear(width())
    expect(width()).toHaveValue(null)
    expect(apply()).toBeDisabled()
    expect(within(dialog()).getByText('Erlaubt sind 3 bis 20 Felder je Seite.')).toBeInTheDocument()
    expect(dialog()).not.toHaveTextContent('NaN')
    expect(dialog().querySelector('.error-text')).toBeNull()
  })

  it('lists how many objects a smaller garden removes and where the panda goes', async () => {
    const user = userEvent.setup()
    // The panda of an 8 × 8 garden stands on (3 | 3).
    const world: World = { ...createWorld(8, 8), rocks: [{ x: 7, y: 0 }], bonsais: [{ x: 1, y: 6 }] }
    const { dialog, width, height } = setup('resize', world)
    await user.clear(height())
    await user.type(height(), '6')
    expect(within(dialog()).getByText('1 Objekt wird entfernt.')).toBeInTheDocument()
    expect(within(dialog()).queryByText(/Der Panda wird/)).toBeNull()
    await user.clear(width())
    await user.type(width(), '3')
    expect(within(dialog()).getByText('2 Objekte werden entfernt.')).toBeInTheDocument()
    expect(within(dialog()).getByText('Der Panda wird auf Feld (2 | 3) versetzt.')).toBeInTheDocument()
  })

  it('„Abbrechen“ closes without changing the garden', async () => {
    const user = userEvent.setup()
    const { store, onClose, dialog, width } = setup('resize')
    await user.clear(width())
    await user.type(width(), '12')
    await user.click(within(dialog()).getByRole('button', { name: 'Abbrechen', hidden: true }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(currentWorld(store.getState()).width).toBe(6)
  })

  it('closing the dialog itself (Escape) reports it to the caller', () => {
    const { onClose, dialog } = setup('resize')
    fireEvent(dialog(), new Event('close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes when the caller clears the mode and reads the current size again when reopened', () => {
    const { store, dialog, width, rerender } = setup('resize')
    rerender(undefined)
    expect(dialog()).not.toHaveAttribute('open')
    store.getState().resize(9, 4)
    rerender('resize')
    expect(dialog()).toHaveAttribute('open')
    expect(width()).toHaveValue(9)
  })

  it('stays closed without a mode', () => {
    const { dialog } = setup(undefined)
    expect(dialog()).not.toHaveAttribute('open')
  })
})

describe('SizeDialog: new garden', () => {
  it('warns that the garden is replaced and creates an empty garden of the chosen size, undoably', async () => {
    const user = userEvent.setup()
    const world: World = { ...createWorld(6, 5), rocks: [{ x: 0, y: 0 }] }
    const { store, onClose, dialog, width, height, apply } = setup('new', world)
    expect(dialog()).toHaveAccessibleName('Neuer Garten')
    expect(
      within(dialog()).getByText(
        'Der aktuelle Garten wird durch einen leeren Garten ersetzt. Das lässt sich rückgängig machen.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog()).queryByText(/Objekte? werden? entfernt/)).toBeNull()
    await user.clear(width())
    await user.type(width(), '4')
    await user.clear(height())
    await user.type(height(), '4')
    await user.click(apply())
    expect(currentWorld(store.getState())).toEqual(createWorld(4, 4))
    expect(onClose).toHaveBeenCalledTimes(1)
    store.getState().undo()
    expect(currentWorld(store.getState())).toEqual(world)
  })
})
