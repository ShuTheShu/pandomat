// Sandbox workspace (ADR-010, ADR-024, PD-062): on wide screens world, program and debugger side by
// side, on narrow screens one view per page; the garden is read-only while the simulation shows a run
// or a practice copy (ADR-053, ADR-058); an acceptor project shows the word to try instead of the
// world editor (PD-012). The PixiJS renderer is a double that never finishes loading.
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../../core/limits'
import { sandbox, workspace } from '../../state/hooks'
import { SandboxPage } from './SandboxPage'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

beforeEach(() => {
  workspace().newSandboxProject('mealy')
})
afterEach(() => {
  vi.unstubAllGlobals()
})

/** Wide screen (≥ 1024 px); every other media query stays false. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

const worldEditor = () => screen.queryByRole('heading', { level: 2, name: 'Garten gestalten' })

describe('SandboxPage: narrow screens, one view per page (ADR-024)', () => {
  it('tabs lead to the four views; the current one is marked', () => {
    render(<SandboxPage view="world" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Sandbox' })).toBeInTheDocument()
    const tabs = within(screen.getByRole('navigation', { name: 'Ansichten der Sandbox' }))
    expect(tabs.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Garten', '#/sandbox/world'],
      ['Tabelle', '#/sandbox/table'],
      ['Graph', '#/sandbox/graph'],
      ['Debugger', '#/sandbox/debugger'],
    ])
    expect(tabs.getByRole('link', { name: 'Garten' })).toHaveAttribute('aria-current', 'page')
    expect(tabs.getByRole('link', { name: 'Tabelle' })).not.toHaveAttribute('aria-current')
    expect(worldEditor()).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Simulation und Debugger' })).toBeNull()
  })

  it('the table view shows only the program', () => {
    render(<SandboxPage view="table" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Tabelle' })).toBeInTheDocument()
    expect(worldEditor()).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Simulation und Debugger' })).toBeNull()
  })

  it('the debugger view brings the simulated garden, the controls, the program and direct control together', () => {
    render(<SandboxPage view="debugger" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Garten' })).toBeInTheDocument()
    expect(screen.getByRole('application')).toHaveAccessibleName(/^Simulierter Garten mit 8 × 8 Feldern\./)
    expect(screen.getByRole('heading', { name: 'Simulation und Debugger' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Schrittlimit' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Programm' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Panda direkt steuern' })).toBeInTheDocument()
    expect(worldEditor()).toBeNull()
  })

  it('ADR-053, ADR-058: a practice copy replaces the editor until „Zurücksetzen“', async () => {
    const user = userEvent.setup()
    render(<SandboxPage view="world" />)
    expect(worldEditor()).toBeInTheDocument()
    act(() => {
      sandbox().simulation.getState().directAction('turnLeft')
    })
    expect(worldEditor()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(/^Direktsteuerung: Du steuerst eine Übungskopie/)
    await user.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
    expect(worldEditor()).toBeInTheDocument()
  })

  it('ADR-053: a run replaces the editor with the read-only snapshot', () => {
    render(<SandboxPage view="world" />)
    act(() => {
      sandbox().simulation.getState().stepForward()
    })
    expect(worldEditor()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Simulation: Der Garten zeigt den aktuellen Schritt\./,
    )
  })
})

describe('SandboxPage: wide screens (ADR-010)', () => {
  it('shows garden, direct control, program and debugger side by side', () => {
    wideScreen()
    render(<SandboxPage view="table" />)
    expect(screen.queryByRole('navigation', { name: 'Ansichten der Sandbox' })).toBeNull()
    expect(worldEditor()).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Panda direkt steuern' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Programm' })).toBeInTheDocument()
    const views = within(screen.getByRole('navigation', { name: 'Darstellung des Programms' }))
    expect(views.getAllByRole('link').map((a) => a.textContent)).toEqual(['Tabelle', 'Graph'])
    expect(views.getByRole('link', { name: 'Tabelle' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: 'Simulation und Debugger' })).toBeInTheDocument()
  })

  it('the world and debugger views of a narrow screen fall back to the table on a wide one', () => {
    wideScreen()
    render(<SandboxPage view="debugger" />)
    const views = within(screen.getByRole('navigation', { name: 'Darstellung des Programms' }))
    expect(views.getByRole('link', { name: 'Tabelle' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('SandboxPage: acceptors (PD-012)', () => {
  it('„Neuer Akzeptor mit Wort“ shows the word to try instead of the garden editor, without direct control', async () => {
    const user = userEvent.setup()
    wideScreen()
    render(<SandboxPage view="table" />)
    await user.click(screen.getByRole('button', { name: 'Neuer Akzeptor mit Wort' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Wort zum Ausprobieren' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Beet' })).toBeInTheDocument()
    expect(worldEditor()).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Panda direkt steuern' })).toBeNull()
    // An acceptor reads one symbol per step: its limit is not editable.
    expect(screen.queryByRole('spinbutton', { name: 'Schrittlimit' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Neues Programm mit Garten' }))
    expect(worldEditor()).toBeInTheDocument()
  })

  it('the narrow debugger view shows the bed with the word bar', () => {
    workspace().newSandboxProject('acceptor')
    render(<SandboxPage view="debugger" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Beet' })).toBeInTheDocument()
    expect(screen.getByText('Wort im Beet')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Panda direkt steuern' })).toBeNull()
  })
})

describe('BedPanel: the word to try (PD-012, concept §3.5)', () => {
  const bed = () => {
    const store = sandbox().bed
    if (store === undefined) throw new Error('no bed')
    return store.getState()
  }

  it('appends symbols, removes the last one and clears the word', async () => {
    const user = userEvent.setup()
    workspace().newSandboxProject('acceptor')
    render(<SandboxPage view="world" />)
    expect(bed().word).toEqual(['pink', 'none', 'pink'])
    const symbols = within(screen.getByRole('group', { name: 'Zeichen anhängen' }))
    await user.click(symbols.getByRole('button', { name: 'Lücke anhängen' }))
    await user.click(symbols.getByRole('button', { name: 'Bambus anhängen' }))
    expect(bed().word).toEqual(['pink', 'none', 'pink', 'none', 'pink'])
    expect(screen.getByText(/Gelesen: 0 von 5 Zeichen\./)).toBeInTheDocument()
    await user.click(symbols.getByRole('button', { name: 'Letztes Zeichen löschen' }))
    expect(bed().word).toEqual(['pink', 'none', 'pink', 'none'])
    await user.click(symbols.getByRole('button', { name: 'Wort leeren' }))
    expect(bed().word).toEqual([])
    expect(symbols.getByRole('button', { name: 'Letztes Zeichen löschen' })).toBeDisabled()
    expect(symbols.getByRole('button', { name: 'Wort leeren' })).toBeDisabled()
  })

  it('a word of the maximum length takes no further symbol', () => {
    workspace().newSandboxProject('acceptor')
    act(() => {
      bed().setWord(Array.from({ length: LIMITS.wordLengthMax }, () => 'pink' as const))
    })
    render(<SandboxPage view="world" />)
    const symbols = within(screen.getByRole('group', { name: 'Zeichen anhängen' }))
    expect(symbols.getByRole('button', { name: 'Bambus anhängen' })).toBeDisabled()
    expect(symbols.getByRole('button', { name: 'Lücke anhängen' })).toBeDisabled()
    expect(symbols.getByRole('button', { name: 'Letztes Zeichen löschen' })).toBeEnabled()
  })

  it('switches the alphabet to green and golden bamboo and the level rule, keeping the program', async () => {
    const user = userEvent.setup()
    workspace().newSandboxProject('acceptor')
    render(<SandboxPage view="world" />)
    const program = sandbox().program.getState().history.present
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Zeichen im Beet' }),
      'Lücke, grün und golden',
    )
    expect(bed().alphabet).toEqual(['none', 'pink', 'white'])
    const symbols = within(screen.getByRole('group', { name: 'Zeichen anhängen' }))
    await user.click(symbols.getByRole('button', { name: 'golden anhängen' }))
    expect(bed().word.at(-1)).toBe('white')
    expect(symbols.getByRole('button', { name: 'grün anhängen' })).toBeInTheDocument()

    const rule = screen.getByRole('combobox', { name: 'Nein sagen' })
    expect(
      within(rule)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Mit Falle', 'Ohne Falle („Nein“ als Folgezustand)'])
    await user.selectOptions(rule, 'Ohne Falle („Nein“ als Folgezustand)')
    expect(bed().stage).toBe('classic')
    expect(sandbox().program.getState().history.present.automaton).toBe(program.automaton)

    // Back to „Lücke und Bambus“: golden bamboo leaves the word.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Zeichen im Beet' }), 'Lücke und Bambus')
    expect(bed().word).not.toContain('white')
  })
})

describe('SandboxPage: several next states and jumps (PD-079)', () => {
  const bed = () => {
    const store = sandbox().bed
    if (store === undefined) throw new Error('no bed')
    return store.getState()
  }

  it('the kind of automaton fixes „Ohne Falle“, reaches the program and offers the runs in the debugger', async () => {
    const user = userEvent.setup()
    wideScreen()
    workspace().newSandboxProject('acceptor')
    render(<SandboxPage view="world" />)
    const kind = screen.getByRole('combobox', { name: 'Art des Automaten' })
    expect(
      within(kind)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([
      'Ein Folgezustand je Zeichen',
      'Mehrere Folgezustände',
      'Mehrere Folgezustände und Sprünge ohne Lesen',
    ])
    await user.selectOptions(kind, 'Mehrere Folgezustände und Sprünge ohne Lesen')
    expect(bed().nondeterminism).toBe('jumps')
    const rule = screen.getByRole('combobox', { name: 'Nein sagen' })
    expect(rule).toBeDisabled()
    expect(rule).toHaveAccessibleDescription('Mit mehreren Folgezuständen gilt „Ohne Falle“.')
    expect(sandbox().program.getState().acceptor?.nondeterminism).toBe('jumps')
    expect(screen.getByRole('button', { name: 'Alle Läufe', pressed: true })).toBeInTheDocument()
    await user.selectOptions(kind, 'Ein Folgezustand je Zeichen')
    expect(bed().nondeterminism).toBeUndefined()
    expect(screen.getByRole('combobox', { name: 'Nein sagen' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Alle Läufe' })).toBeNull()
  })
})
