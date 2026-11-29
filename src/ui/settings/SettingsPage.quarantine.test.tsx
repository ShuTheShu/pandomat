// „Beiseitegelegte Einträge löschen“ (ADR-064) against a real database on fake-indexeddb: records
// that could not be read stay in the quarantine until the user deletes them, after a confirmation.
import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { openRepository, type Repository } from '../../persistence/database'
import { initializeAppState, storageController } from '../../state/hooks'
import { SettingsPage } from './SettingsPage'

let repository: Repository

beforeAll(async () => {
  const opened = await openRepository({ name: 'pandomat-settings-quarantine-test' })
  if (opened.mode !== 'writable') throw new Error('repository not writable')
  repository = opened.repository
  await repository.quarantine('projects', { id: 'kaputt' }, [])
  initializeAppState({ mode: 'writable', repository, data: await repository.load() })
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('SettingsPage: clearing the quarantine (ADR-064)', () => {
  it('deletes the records set aside only after confirmation, in the database too', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<SettingsPage />)
    expect(storageController().store.getState().quarantine).toHaveLength(1)
    const clear = screen.getByRole('button', { name: 'Beiseitegelegte Einträge löschen' })
    expect(clear).toBeEnabled()
    await user.click(clear)
    expect(confirm).toHaveBeenCalledWith('Beiseitegelegte Einträge endgültig löschen?')
    expect((await repository.load()).quarantine).toHaveLength(1)

    confirm.mockReturnValue(true)
    await user.click(clear)
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Nicht lesbare Einträge' })).toBeNull()
    })
    expect(storageController().store.getState().quarantine).toEqual([])
    expect((await repository.load()).quarantine).toEqual([])
    // Writable storage is explained as such.
    expect(
      screen.getByText(/^Deine Arbeit wird automatisch in diesem Browser gespeichert \(IndexedDB\)/),
    ).toBeInTheDocument()
  })
})
