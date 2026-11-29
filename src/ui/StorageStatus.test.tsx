// Save status and storage notices (security-and-recovery.md, ADR-026, PD-059): the header always
// says whether work is stored – problems in words, the normal case as a quiet icon with a tooltip –
// and an app update is offered, never forced.
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatTime } from '../i18n'
import { appUpdateStore } from '../state/app-update'
import { storageController } from '../state/hooks'
import type { StorageState } from '../state/storage'
import { SaveIndicator, StorageNotices, UpdateNotice } from './StorageStatus'

const storage = () => storageController().store
const set = (state: Partial<StorageState>) => {
  act(() => {
    storage().setState(state)
  })
}

afterEach(() => {
  storage().setState({
    mode: 'memory',
    status: 'saved',
    lastSavedAt: undefined,
    databaseVersion: undefined,
    dataNoticeDismissed: false,
  })
  appUpdateStore.setState({ available: false, activate: undefined })
})

describe('SaveIndicator (PD-059)', () => {
  it.each([
    [{ mode: 'memory' }, 'Nicht gespeichert'],
    [{ mode: 'unavailable' }, 'Nicht gespeichert'],
    [{ mode: 'readOnly' }, 'Schreibgeschützt'],
    [{ mode: 'writable', status: 'error' }, 'Speichern fehlgeschlagen'],
  ] as const)('a problem (%o) stays visible as words: „%s“', (state, text) => {
    set(state)
    render(<SaveIndicator />)
    const indicator = screen.getByRole('status')
    expect(indicator).toHaveTextContent(text)
    expect(indicator).toHaveAttribute('title', text)
    expect(screen.getByText(text)).not.toHaveClass('visually-hidden')
  })

  it.each([
    [{ status: 'saved', lastSavedAt: undefined }, 'Speichern bereit'],
    [{ status: 'pending' }, 'Speichert …'],
    [{ status: 'saving' }, 'Speichert …'],
  ] as const)('normal saving (%o) is a quiet icon with the text „%s“ for screen readers', (state, text) => {
    set({ mode: 'writable', ...state })
    render(<SaveIndicator />)
    expect(screen.getByRole('status')).toHaveAttribute('title', text)
    expect(screen.getByText(text)).toHaveClass('visually-hidden')
  })

  it('names the time of the last save', () => {
    const at = '2026-11-20T09:41:00.000Z'
    set({ mode: 'writable', status: 'saved', lastSavedAt: at })
    render(<SaveIndicator />)
    expect(screen.getByRole('status')).toHaveAccessibleName(`Gespeichert ${formatTime(at)}`)
  })
})

describe('StorageNotices (ADR-026)', () => {
  it('a database of a newer app version is read-only; the alert names its version and links to the settings', () => {
    set({ mode: 'readOnly', databaseVersion: 3 })
    render(<StorageNotices showBackupNotice={false} linkToSettings />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      'Die gespeicherten Daten stammen aus einer neueren Version von Pandomat (Datenbankversion 3). Änderungen werden nicht gespeichert.',
    )
    expect(screen.getByRole('link', { name: 'Zu Einstellungen und Backup' })).toHaveAttribute(
      'href',
      '#/settings',
    )
  })

  it('an unknown database version is shown as „?“; on the settings page there is no link to itself', () => {
    set({ mode: 'readOnly' })
    render(<StorageNotices showBackupNotice linkToSettings={false} />)
    expect(screen.getByRole('alert')).toHaveTextContent('(Datenbankversion ?)')
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('warns when the browser cannot store anything', () => {
    set({ mode: 'unavailable' })
    render(<StorageNotices showBackupNotice={false} linkToSettings />)
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Dieser Browser erlaubt kein lokales Speichern. Änderungen gehen beim Schließen verloren.',
    )
  })

  it('the backup notice appears only where backups are made, and „Hinweis ausblenden“ hides it for good', async () => {
    const user = userEvent.setup()
    set({ mode: 'writable' })
    const { rerender } = render(<StorageNotices showBackupNotice={false} linkToSettings />)
    expect(screen.queryByText(/^Deine Arbeit wird automatisch in diesem Browser gespeichert\./)).toBeNull()
    rerender(<StorageNotices showBackupNotice linkToSettings />)
    expect(
      screen.getByText(/^Deine Arbeit wird automatisch in diesem Browser gespeichert\./),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Hinweis ausblenden' }))
    expect(storage().getState().dataNoticeDismissed).toBe(true)
    expect(screen.queryByText(/^Deine Arbeit wird automatisch/)).toBeNull()
  })

  it('without storage set up (tests, tools) no notice is shown', () => {
    const { container } = render(<StorageNotices showBackupNotice linkToSettings />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('UpdateNotice (ADR-026)', () => {
  it('is hidden until a new version waits and can be activated', () => {
    const { container, rerender } = render(<UpdateNotice />)
    expect(container).toBeEmptyDOMElement()
    act(() => {
      appUpdateStore.setState({ available: true })
    })
    rerender(<UpdateNotice />)
    expect(container).toBeEmptyDOMElement()
  })

  it('offers „Neu laden“, which activates the waiting version', async () => {
    const user = userEvent.setup()
    const activate = vi.fn(() => Promise.resolve())
    appUpdateStore.setState({ available: true, activate })
    render(<UpdateNotice />)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Eine neue Version von Pandomat ist verfügbar. Deine Arbeit wird vor dem Neuladen gespeichert.',
    )
    expect(activate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Neu laden' }))
    expect(activate).toHaveBeenCalledTimes(1)
  })
})
