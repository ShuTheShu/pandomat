// „Einstellungen und Hilfe“ (security-and-recovery.md, ADR-026): where the data lives and how safe
// it is, backup export and import, quarantined records, display and help. Runs without local
// storage; SettingsPage.quarantine.test.tsx covers clearing the quarantine in a real database.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { levelMode } from '../../core/types'
import { formatDateTime } from '../../i18n'
import { appUpdateStore } from '../../state/app-update'
import { GLOSSARY } from '../../state/learn-path'
import {
  ruleViews,
  levelLibrary,
  motion,
  navigationStore,
  onboarding,
  storageController,
} from '../../state/hooks'
import { APP_VERSION } from '../app-version'
import { SettingsPage } from './SettingsPage'

const storage = () => storageController().store

afterEach(() => {
  storage().setState({ mode: 'memory', persisted: undefined, lastBackupAt: undefined, quarantine: [] })
  appUpdateStore.setState({ offlineReady: false })
  motion().getState().setReduceMotion(false)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const section = (name: string) => within(screen.getByRole('region', { name }))

/** Records downloads instead of starting them (jsdom has no object URLs). */
function captureDownloads() {
  const files: { name: string; blob: Blob }[] = []
  let pending: Blob | undefined
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: (blob: Blob) => {
      pending = blob
      return 'blob:download'
    },
    revokeObjectURL: () => undefined,
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    if (pending !== undefined) files.push({ name: this.download, blob: pending })
  })
  return files
}

describe('SettingsPage: storage (ADR-026)', () => {
  it.each([
    ['memory', 'Speichern ist in dieser Umgebung nicht eingerichtet.'],
    [
      'writable',
      'Deine Arbeit wird automatisch in diesem Browser gespeichert (IndexedDB) – ohne Konto und ohne Cloud.',
    ],
    ['readOnly', /^Die gespeicherten Daten stammen aus einer neueren Version von Pandomat\./],
    ['unavailable', /^Dieser Browser erlaubt kein lokales Speichern \(zum Beispiel im privaten Modus\)\./],
  ] as const)('explains the storage mode „%s“', (mode, text) => {
    storage().setState({ mode })
    render(<SettingsPage />)
    expect(section('Speicherung').getByText(text)).toBeInTheDocument()
    expect(
      section('Speicherung').getByText(/^Wichtig: Die Daten liegen nur auf diesem Gerät/),
    ).toBeInTheDocument()
  })

  it.each([
    [true, /^Der Browser hat dauerhaften Speicher zugesagt/],
    [false, /^Der Browser hat keinen dauerhaften Speicher zugesagt/],
    [undefined, /^Ob der Browser die Daten dauerhaft aufbewahrt, ist noch nicht bekannt/],
  ] as const)('says whether the browser keeps the data for good (persisted: %s)', (persisted, text) => {
    storage().setState({ persisted })
    render(<SettingsPage />)
    expect(section('Speicherung').getByText(text)).toBeInTheDocument()
  })

  it('says whether the app works offline yet', () => {
    render(<SettingsPage />)
    expect(screen.getByText(/^Die Offline-Nutzung wird vorbereitet/)).toBeInTheDocument()
    act(() => {
      appUpdateStore.setState({ offlineReady: true })
    })
    expect(
      screen.getByText('Pandomat funktioniert auf diesem Gerät jetzt auch ohne Internet.'),
    ).toBeInTheDocument()
  })
})

describe('SettingsPage: backup (ADR-018)', () => {
  it('exports a full backup, named by date, and remembers when', async () => {
    const user = userEvent.setup()
    const files = captureDownloads()
    render(<SettingsPage />)
    expect(section('Backup').getByText('Bisher wurde kein Backup erstellt.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Backup exportieren' }))
    await waitFor(() => {
      expect(files).toHaveLength(1)
    })
    const at = storage().getState().lastBackupAt ?? ''
    expect(files[0]?.name).toBe(`pandomat-backup-${at.slice(0, 10)}.pmbackup.json`)
    const backup = JSON.parse(await files[0]!.blob.text()) as { format: string; createdAt: string }
    expect(backup).toMatchObject({ format: 'pandomat-backup', createdAt: at })
    expect(section('Backup').getByText(`Letztes Backup: ${formatDateTime(at)}`)).toBeInTheDocument()
  })

  it('a read-only database cannot take a backup in', () => {
    storage().setState({ mode: 'readOnly' })
    render(<SettingsPage />)
    expect(screen.getByLabelText('Backup einlesen')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Backup exportieren' })).toBeEnabled()
  })
})

describe('SettingsPage: quarantine (ADR-064)', () => {
  const entry = {
    store: 'projects',
    value: { id: 'kaputt' },
    diagnostics: [],
    quarantinedAt: '2026-11-20T10:00:00.000Z',
  }

  it('is only shown while records are set aside', () => {
    render(<SettingsPage />)
    expect(screen.queryByRole('region', { name: 'Nicht lesbare Einträge' })).toBeNull()
  })

  it('counts the records set aside and saves them as a file', async () => {
    const user = userEvent.setup()
    storage().setState({ quarantine: [entry, { ...entry, value: { id: 'auch-kaputt' } }] })
    const files = captureDownloads()
    render(<SettingsPage />)
    const quarantine = section('Nicht lesbare Einträge')
    expect(
      quarantine.getByText(
        '2 gespeicherte Einträge waren beschädigt oder ungültig. Sie wurden beiseitegelegt, nicht gelöscht.',
      ),
    ).toBeInTheDocument()
    await user.click(quarantine.getByRole('button', { name: 'Als Datei sichern' }))
    expect(files[0]?.name).toBe('quarantaene.json')
    expect(JSON.parse(await files[0]!.blob.text())).toEqual([
      entry,
      { ...entry, value: { id: 'auch-kaputt' } },
    ])
  })

  it('cannot clear the quarantine without local storage', () => {
    storage().setState({ quarantine: [entry] })
    render(<SettingsPage />)
    expect(
      section('Nicht lesbare Einträge').getByText(
        '1 gespeicherter Eintrag war beschädigt oder ungültig. Er wurde beiseitegelegt, nicht gelöscht.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Beiseitegelegte Einträge löschen' })).toBeDisabled()
  })
})

describe('SettingsPage: display, help and glossary', () => {
  it('„Bewegung reduzieren“ switches the app-wide motion setting', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)
    const box = screen.getByRole('checkbox', { name: 'Bewegung reduzieren' })
    expect(box).not.toBeChecked()
    await user.click(box)
    expect(motion().getState().reduceMotion).toBe(true)
    expect(box).toBeChecked()
  })

  it('hides and shows the views of acceptor rules; the last one stays (PD-076)', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)
    const group = screen.getByRole('group', { name: 'Ansichten der Akzeptor-Regeln' })
    const box = (name: RegExp) => within(group).getByRole('checkbox', { name })
    expect(box(/^„Mit Sensoren“/)).toBeChecked()
    await user.click(box(/^„Mit Sensoren“/))
    await user.click(box(/^„Kurz“/))
    expect(ruleViews().getState().hidden).toEqual(['sensors', 'short'])
    expect(box(/^„Mit Zeichen“/)).toBeChecked()
    expect(box(/^„Mit Zeichen“/)).toBeDisabled()
    await user.click(box(/^„Kurz“/))
    expect(ruleViews().getState().hidden).toEqual(['sensors'])
    expect(box(/^„Mit Zeichen“/)).toBeEnabled()
  })

  it('the tour restarts the introduction in the first program level', async () => {
    const user = userEvent.setup()
    onboarding().getState().finish()
    const first = levelLibrary()
      .getState()
      .builtIn.find((l) => levelMode(l) === 'program')
    render(<SettingsPage />)
    await user.click(screen.getByRole('button', { name: 'Rundgang: So funktioniert die Hilfe' }))
    expect(onboarding().getState().active).toBe(true)
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: first?.id, view: 'task' })
  })

  it('names the version and explains every glossary term', () => {
    render(<SettingsPage />)
    expect(section('Hilfe').getByText(new RegExp(`^Version ${APP_VERSION}`))).toBeInTheDocument()
    const glossary = section('Lexikon')
    expect(glossary.getAllByRole('term').map((dt) => dt.textContent)).toEqual(GLOSSARY.map((g) => g.term))
    expect(glossary.getAllByRole('definition')).toHaveLength(GLOSSARY.length)
  })

  it('offers „Lernpfad zurücksetzen“ for the active profile by name', () => {
    render(<SettingsPage />)
    expect(screen.getByText('Fang im Profil „Mein Profil“ noch einmal von vorn an.')).toBeInTheDocument()
  })
})
