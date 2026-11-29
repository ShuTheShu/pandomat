// Profiles and „Lernpfad zurücksetzen“ (PD-014, ADR-042): no accounts – create, rename, switch and
// delete profiles of this device; destructive actions ask once more inline. The reload of a switch
// is a platform boundary and replaced by a double; databases live in fake-indexeddb.
import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorld } from '../../core/world-commands'
import { levelLibrary, profiles, progress, projectLibrary } from '../../state/hooks'
import { emptyProgram, projectDocument } from '../../state/projects'
import type { ProfileInfo } from '../../state/profiles'
import type * as PlatformProfiles from '../../platform/profiles'
import { ProfilesSection, ResetSection } from './ProfilesSection'

const reload = vi.hoisted(() => vi.fn())
vi.mock('../../platform/profiles', async (importOriginal) => ({
  ...(await importOriginal<typeof PlatformProfiles>()),
  reloadApp: reload,
}))

const FIRST: ProfileInfo = { id: 'standard', name: '', createdAt: '' }
const MIA: ProfileInfo = { id: 'mia', name: 'Mia', createdAt: '2026-11-01T08:00:00.000Z' }

beforeAll(() => {
  localStorage.setItem('pandomat:profiles', JSON.stringify([FIRST, MIA]))
})
beforeEach(() => {
  profiles().setState({ profiles: [FIRST, MIA], activeId: 'standard', problem: undefined })
  reload.mockClear()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const row = (name: string) => {
  const item = screen
    .getAllByRole('listitem')
    .find((li) => li.querySelector('.profile-name')?.textContent.includes(name) === true)
  if (item === undefined) throw new Error(`no row for ${name}`)
  return within(item)
}
const names = () =>
  profiles()
    .getState()
    .profiles.map((p) => p.name)

describe('ProfilesSection: list (PD-014)', () => {
  it('names the unnamed first profile „Mein Profil“, marks the active one and offers switching to others', () => {
    render(<ProfilesSection />)
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument()
    const first = row('Mein Profil')
    expect(first.getByText('aktiv')).toBeInTheDocument()
    expect(first.queryByRole('button', { name: /wechseln/ })).toBeNull()
    expect(first.queryByRole('button', { name: /löschen/ })).toBeNull()
    const mia = row('Mia')
    expect(mia.getByRole('button', { name: 'Zu „Mia“ wechseln' })).toBeEnabled()
    expect(mia.getByRole('button', { name: '„Mia“ umbenennen' })).toBeEnabled()
    expect(mia.getByRole('button', { name: '„Mia“ löschen' })).toBeEnabled()
    expect(screen.getByText(/^Profile haben kein Passwort\./)).toBeInTheDocument()
  })

  it('the first profile can never be deleted, even when another profile is active', () => {
    profiles().setState({ activeId: 'mia' })
    render(<ProfilesSection />)
    expect(row('Mein Profil').getByRole('button', { name: 'Zu „Mein Profil“ wechseln' })).toBeEnabled()
    expect(row('Mein Profil').queryByRole('button', { name: /löschen/ })).toBeNull()
    expect(row('Mia').queryByRole('button', { name: /löschen/ })).toBeNull()
  })

  it('a recovered profile without a name is called by its number', () => {
    profiles().setState({ profiles: [FIRST, MIA, { id: 'alt', name: '', createdAt: '' }] })
    render(<ProfilesSection />)
    expect(row('Profil 3').getByRole('button', { name: 'Zu „Profil 3“ wechseln' })).toBeInTheDocument()
  })
})

describe('ProfilesSection: create and rename', () => {
  it('creates a profile with a free name and clears the field', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    const field = screen.getByRole('textbox', { name: 'Name für ein neues Profil' })
    expect(field).toHaveAttribute('maxLength', '30')
    await user.type(field, '  Ben ')
    await user.click(screen.getByRole('button', { name: 'Profil anlegen' }))
    expect(names()).toEqual(['', 'Mia', 'Ben'])
    expect(field).toHaveValue('')
    expect(row('Ben').getByRole('button', { name: 'Zu „Ben“ wechseln' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('pandomat:profiles') ?? '[]')).toContainEqual(
      expect.objectContaining({ name: 'Ben' }),
    )
  })

  it('refuses a name that is taken (ignoring case) and keeps what was typed', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    const field = screen.getByRole('textbox', { name: 'Name für ein neues Profil' })
    await user.type(field, 'mia{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Der Name braucht 1 bis 30 Zeichen und darf noch nicht vergeben sein.',
    )
    expect(names()).toEqual(['', 'Mia'])
    expect(field).toHaveValue('mia')
  })

  it('refuses a 21st profile', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 19 }, (_, i) => ({
      id: `p${String(i)}`,
      name: `Kind ${String(i)}`,
      createdAt: '',
    }))
    profiles().setState({ profiles: [FIRST, ...many] })
    render(<ProfilesSection />)
    await user.type(screen.getByRole('textbox', { name: 'Name für ein neues Profil' }), 'Noch eins{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Mehr als 20 Profile sind nicht möglich.')
    expect(profiles().getState().profiles).toHaveLength(20)
  })

  it('renames inline: „Speichern“ keeps a valid name, an invalid one stays in the field, „Abbrechen“ leaves it', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: '„Mia“ umbenennen' }))
    const field = screen.getByRole('textbox', { name: 'Neuer Name für „Mia“' })
    expect(field).toHaveValue('Mia')
    await user.clear(field)
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Der Name braucht 1 bis 30 Zeichen')
    expect(screen.getByRole('textbox', { name: 'Neuer Name für „Mia“' })).toBeInTheDocument()
    await user.type(field, 'Mila')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(names()).toEqual(['', 'Mila'])
    expect(screen.queryByRole('textbox', { name: /^Neuer Name/ })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    await user.click(screen.getByRole('button', { name: '„Mila“ umbenennen' }))
    await user.type(screen.getByRole('textbox', { name: 'Neuer Name für „Mila“' }), 'xyz')
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(names()).toEqual(['', 'Mila'])
    expect(row('Mila').getByRole('button', { name: '„Mila“ umbenennen' })).toBeInTheDocument()
  })
})

describe('ProfilesSection: switch and delete (ADR-042)', () => {
  it('switching stores the new active profile and reloads the app with it', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: 'Zu „Mia“ wechseln' }))
    await waitFor(() => {
      expect(reload).toHaveBeenCalledTimes(1)
    })
    expect(localStorage.getItem('pandomat:active-profile')).toBe('mia')
  })

  it('deleting asks once more inline; „Abbrechen“ keeps the profile', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: '„Mia“ löschen' }))
    const confirm = screen.getByRole('alert')
    expect(confirm).toHaveTextContent(
      /^Wirklich löschen\? Lernpfad, Programme, Projekte und eigene Level von „Mia“/,
    )
    expect(screen.queryByRole('button', { name: '„Mia“ löschen' })).toBeNull()
    await user.click(within(confirm).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(names()).toEqual(['', 'Mia'])
  })

  it('„Ja, … löschen“ deletes the profile with its database', async () => {
    const user = userEvent.setup()
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: '„Mia“ löschen' }))
    await user.click(screen.getByRole('button', { name: 'Ja, „Mia“ löschen' }))
    await waitFor(() => {
      expect(names()).toEqual([''])
    })
    expect(screen.queryByText('Mia')).toBeNull()
  })

  it('a profile still open in another tab is not deleted and the reason is shown', async () => {
    const user = userEvent.setup()
    // Another tab holds the profile's database open and ignores the request to close it.
    const open = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('pandomat-profile-mia')
      request.onsuccess = () => {
        resolve(request.result)
      }
    })
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: '„Mia“ löschen' }))
    await user.click(screen.getByRole('button', { name: 'Ja, „Mia“ löschen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Profil ist noch in einem anderen Tab geöffnet. Schließe den Tab und versuche es noch einmal.',
    )
    expect(names()).toEqual(['', 'Mia'])
    open.close()
  })

  it('says so when the database cannot be deleted', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('indexedDB', undefined)
    render(<ProfilesSection />)
    await user.click(screen.getByRole('button', { name: '„Mia“ löschen' }))
    await user.click(screen.getByRole('button', { name: 'Ja, „Mia“ löschen' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Das Profil ließ sich nicht löschen.')
    expect(names()).toEqual(['', 'Mia'])
  })

  it('names a switch refused over unsaved changes', () => {
    profiles().setState({ problem: 'unsaved' })
    render(<ProfilesSection />)
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Deine letzten Änderungen ließen sich nicht speichern. Deshalb bleibt dieses Profil offen.',
    )
  })
})

describe('ResetSection: „Lernpfad zurücksetzen“ (PD-014)', () => {
  it('asks once more; „Abbrechen“ changes nothing', async () => {
    const user = userEvent.setup()
    const level = levelLibrary().getState().builtIn[0]
    if (level === undefined) throw new Error('no built-in level')
    progress().getState().merge({
      levelId: level.id,
      levelRevision: level.revision,
      status: 'completed',
      updatedAt: '2026-11-20T10:00:00.000Z',
      completedAt: '2026-11-20T10:00:00.000Z',
    })
    render(<ResetSection activeName="Mia" />)
    expect(screen.getByText('Fang im Profil „Mia“ noch einmal von vorn an.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lernpfad zurücksetzen' }))
    const confirm = screen.getByRole('alert')
    expect(confirm).toHaveTextContent(/^Wirklich zurücksetzen\? Das lässt sich nicht rückgängig machen\./)
    await user.click(within(confirm).getByRole('button', { name: 'Abbrechen' }))
    expect(Object.keys(progress().getState().entries)).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Lernpfad zurücksetzen' })).toBeInTheDocument()
  })

  it('removes progress and level programs, keeps sandbox projects, then says it is done', async () => {
    const user = userEvent.setup()
    const level = levelLibrary().getState().builtIn[0]
    if (level === undefined) throw new Error('no built-in level')
    progress().getState().merge({
      levelId: level.id,
      levelRevision: level.revision,
      status: 'completed',
      updatedAt: '2026-11-20T10:00:00.000Z',
      completedAt: '2026-11-20T10:00:00.000Z',
    })
    const library = projectLibrary().getState()
    library.upsert(
      projectDocument({
        id: 'reset-level',
        title: 'Level',
        program: emptyProgram(),
        level: { id: level.id, revision: level.revision },
      }),
    )
    library.upsert(
      projectDocument({ id: 'reset-box', title: 'Box', program: emptyProgram(), world: createWorld(3, 3) }),
    )
    render(<ResetSection activeName="Mia" />)
    await user.click(screen.getByRole('button', { name: 'Lernpfad zurücksetzen' }))
    await user.click(screen.getByRole('button', { name: 'Ja, Lernpfad zurücksetzen' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Der Lernpfad ist zurückgesetzt. Viel Spaß beim neuen Start!',
    )
    expect(progress().getState().entries).toEqual({})
    expect(projectLibrary().getState().projects['reset-level']).toBeUndefined()
    expect(projectLibrary().getState().projects['reset-box']).toBeDefined()
    // Asking again hides the old message.
    await user.click(screen.getByRole('button', { name: 'Lernpfad zurücksetzen' }))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
