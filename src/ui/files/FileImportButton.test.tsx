// "… importieren" (ADR-025, persistence.md "Import"): the file is checked as a whole – size before
// reading, then the full import chain; a rejected file is named with its reasons and nothing of it
// reaches the caller.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../../core/limits'
import { createWorld } from '../../core/world-commands'
import { serializeDocument } from '../../persistence/export'
import { emptyProgram, projectDocument } from '../../state/projects'
import { worldDocument, type AnyDocument } from '../../state/files'
import { FileImportButton } from './FileImportButton'

const jsonFile = (text: string, name: string) => new File([text], name, { type: 'application/json' })
const WORLD = createWorld(4, 3)
const worldFile = () => jsonFile(serializeDocument(worldDocument(WORLD, 'Klein')), 'klein.pmworld.json')

function setup(disabled = false) {
  const onDocument = vi.fn<(doc: AnyDocument) => void>()
  render(
    <FileImportButton
      label="Garten importieren"
      expected={['world']}
      onDocument={onDocument}
      disabled={disabled}
    />,
  )
  return { onDocument, input: screen.getByLabelText<HTMLInputElement>('Garten importieren') }
}

describe('FileImportButton', () => {
  it('offers JSON files and hands a checked document to the caller', async () => {
    const user = userEvent.setup()
    const { onDocument, input } = setup()
    expect(input).toHaveAttribute('accept', '.json,application/json')
    await user.upload(input, worldFile())
    await waitFor(() => {
      expect(onDocument).toHaveBeenCalledTimes(1)
    })
    expect(onDocument.mock.calls[0]?.[0]).toEqual({
      kind: 'world',
      document: { format: 'pandomat-world', schemaVersion: 1, title: 'Klein', world: WORLD },
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('rejects a file of another kind with its name and the reason', async () => {
    const user = userEvent.setup()
    const { onDocument, input } = setup()
    const project = projectDocument({ id: 'p1', title: 'Projekt', program: emptyProgram() })
    await user.upload(
      input,
      jsonFile(serializeDocument({ kind: 'project', document: project }), 'projekt.json'),
    )
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('„projekt.json“ wurde nicht importiert:')
    expect(within(alert).getByRole('listitem')).toHaveTextContent(
      'Unbekanntes Format: Die Datei ist keine Pandomat-Datei oder hat ein unbekanntes Format.',
    )
    expect(onDocument).not.toHaveBeenCalled()
    // The input points at the explanation.
    expect(input).toHaveAccessibleDescription(/wurde nicht importiert/)
  })

  it('refuses a file over 5 MiB before reading it (PD-007)', async () => {
    const user = userEvent.setup()
    const { onDocument, input } = setup()
    const big = new File([new Uint8Array(LIMITS.importFileMaxBytes + 1)], 'riesig.json', {
      type: 'application/json',
    })
    const read = vi.spyOn(big, 'text')
    await user.upload(input, big)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'Datei zu groß: Die Datei ist größer als erlaubt und wird nicht geöffnet.',
    )
    expect(read).not.toHaveBeenCalled()
    expect(onDocument).not.toHaveBeenCalled()
  })

  it('a good file after a rejected one clears the error; „Hinweis schließen“ also dismisses it', async () => {
    const user = userEvent.setup()
    const { onDocument, input } = setup()
    await user.upload(input, jsonFile('nicht json', 'kaputt.json'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Datei nicht lesbar')
    await user.upload(input, worldFile())
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull()
    })
    expect(onDocument).toHaveBeenCalledTimes(1)
    expect(input).not.toHaveAccessibleDescription()

    await user.upload(input, jsonFile('[', 'halb.json'))
    const alert = await screen.findByRole('alert')
    await user.click(within(alert).getByRole('button', { name: 'Hinweis schließen' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('closing the file chooser without a file changes nothing', () => {
    const { onDocument, input } = setup()
    fireEvent.change(input, { target: { files: [] } })
    expect(onDocument).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a disabled button accepts no file', async () => {
    const user = userEvent.setup()
    const { onDocument, input } = setup(true)
    expect(input).toBeDisabled()
    await user.upload(input, worldFile())
    expect(onDocument).not.toHaveBeenCalled()
  })
})
