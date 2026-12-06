// Pictures and small worlds of the introductions (ADR-049, ADR-102): the real pictures and names of
// the game, pictures of buttons that are not buttons, and a small world to steer before the level.
// The PixiJS renderer is the WebGL boundary and is replaced here.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { LessonPlay, LessonTask } from '../../core/lesson'
import { Figure, Play } from './LessonFigures'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

describe('Figure (ADR-049)', () => {
  it('lists the things of the garden with their names and what they do', () => {
    render(<Figure figure={{ kind: 'objects', objects: ['panda', 'rock'] }} />)
    const terms = screen.getAllByRole('term').map((dt) => dt.textContent)
    expect(terms).toEqual(['Der Panda', 'Felsen'])
    expect(screen.getByText(/Felsen sind schwer und bleiben, wo sie sind/)).toBeInTheDocument()
  })

  it('shows controls as pictures, never as buttons (ADR-102)', () => {
    render(<Figure figure={{ kind: 'controls', controls: ['turnLeft', 'undo', 'restart', 'finish'] }} />)
    expect(screen.getByText('So sehen die Knöpfe aus. Hier sind es nur Bilder.')).toBeInTheDocument()
    expect(screen.getAllByRole('term').map((dt) => dt.textContent)).toEqual([
      '„Links drehen“',
      '„Schritt zurück“',
      '„Neu beginnen“',
      '„Fertig – Panda hält an“',
    ])
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('turns the buttons pressed so far into the actions of one rule', () => {
    render(<Figure figure={{ kind: 'buttonsToRule', actions: ['move', 'pickBlossom'] }} />)
    expect(
      screen.getByText('Das sind nur Bilder. Im Level findest du die Knöpfe bei „+ Aktion“.'),
    ).toBeInTheDocument()
    const rule = screen.getByText('Regel 1').closest<HTMLElement>('.rule-picture')!
    expect(
      within(rule)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Vorwärts', 'Bambus ernten'])
    expect(rule).toHaveTextContent('Folgezustand: Stopp')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows renaming a state in three steps with the old and the new name', () => {
    render(<Figure figure={{ kind: 'renameState', from: 'Zustand 1', to: 'Suchen' }} />)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent.replace(/^.*?(\d\.)/, '$1'))).toEqual([
      '1. Klicke auf den Namen „Zustand 1“ über den Regeln.',
      '2. Tippe den neuen Namen, zum Beispiel „Suchen“.',
      '3. Drücke die Eingabetaste. Fertig!',
    ])
  })

  it('shows every run of a word as a row and the merged states as the last row (PD-079)', () => {
    const rule = (id: string, from: string, to: string, symbol: 'none' | 'pink') => ({
      id,
      from,
      to,
      conditions: { blossomKind: symbol },
      actions: ['move' as const],
    })
    // „Mindestens ein Bambus“: A stays in A and guesses B on Bambus; B is the Ja-state.
    const automaton = {
      kind: 'acceptor' as const,
      startStateId: 'A',
      states: ['A', 'B'].map((id) => ({
        id,
        name: id,
        selectedSensors: ['blossomKind' as const],
        accepting: id === 'B',
      })),
      transitions: [
        rule('aL', 'A', 'A', 'none'),
        rule('aB', 'A', 'A', 'pink'),
        rule('aBb', 'A', 'B', 'pink'),
        rule('bL', 'B', 'B', 'none'),
        rule('bB', 'B', 'B', 'pink'),
      ],
    }
    render(<Figure figure={{ kind: 'runTable', automaton, word: ['pink', 'pink', 'none'] }} />)
    expect(screen.getByText('Alle Läufe für „Bambus, Bambus, Lücke“')).toBeInTheDocument()
    const rows = screen
      .getAllByRole('row')
      .map((tr) => [...tr.querySelectorAll('th, td')].map((c) => c.textContent))
    expect(rows).toHaveLength(5)
    expect(rows.slice(1, 4).map((r) => r.slice(1).join(' '))).toEqual(['A A A A', 'A A B B ✓', 'A B B B ✓'])
    expect(rows[4]?.slice(1)).toEqual(['A', 'A, B', 'A, B', 'A, B'])
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows words as beds: one soil bed per symbol, none for the empty word (PD-072)', () => {
    const { container } = render(
      <Figure figure={{ kind: 'beds', words: [[], ['none'], ['pink', 'none']] }} />,
    )
    expect(screen.getByText('So liegt ein Wort im Garten')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items.map((li) => li.querySelector('.lesson-bed-name')?.textContent)).toEqual([
      'leeres Wort 0 Zeichen',
      'Lücke 1 Zeichen',
      'Bambus, Lücke 2 Zeichen',
    ])
    const beds = (i: number) => items[i]?.querySelectorAll('.lesson-bed-cell.is-soil').length
    expect([beds(0), beds(1), beds(2)]).toEqual([0, 1, 2])
    // Every word ends at the flag; the pictures are decoration for screen readers.
    expect(container.querySelectorAll('.lesson-bed-flag')).toHaveLength(3)
    for (const bed of container.querySelectorAll('.lesson-bed'))
      expect(bed).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows one state „Mit Zeichen“ and „Kurz“ side by side, as pictures (PD-076)', () => {
    const { container } = render(<Figure figure={{ kind: 'ruleLayouts' }} />)
    expect(
      screen.getByText('Dieselben Regeln, zweimal aufgeschrieben. Hier sind es nur Bilder.'),
    ).toBeVisible()
    // „Mit Zeichen“ has no action column; bamboo comes first, the end of the word last.
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Regel', 'Zeichen', 'Folgezustand'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[1]!.textContent)).toEqual([
      'Gefunden',
      'Suchen',
      'Ende: Nein',
    ])
    expect(screen.getAllByText('Suchen').length).toBeGreaterThan(1)
    expect(screen.getByText('weiter mit Gefunden')).toBeInTheDocument()
    // The switch is a picture with „Kurz“ marked.
    expect(container.querySelector('.rules-layout .is-current')).toHaveTextContent('Kurz')
    // Pictures, not controls.
    expect(container.querySelectorAll('button, select, input')).toHaveLength(0)
  })

  it('shows the same state „Mit Sensoren“ and „Mit Zeichen“ (PD-075, PD-076)', () => {
    const { container } = render(<Figure figure={{ kind: 'sensorsToSymbol' }} />)
    expect(screen.getByText('Derselbe Zustand in beiden Ansichten. Hier sind es nur Bilder.')).toBeVisible()
    const [sensors, symbols] = screen.getAllByRole('table')
    expect(
      within(sensors!)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Regel', 'Auf Bambus', 'Felsen vorne', 'Aktion', 'Folgezustand'])
    expect(
      within(symbols!)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Regel', 'Zeichen', 'Folgezustand'])
    expect(within(symbols!).getByRole('rowheader', { name: 'Wortende' })).toBeInTheDocument()
    expect(container.querySelector('.rules-layout .is-current')).toHaveTextContent('Mit Zeichen')
    expect(container.querySelectorAll('button, select, input')).toHaveLength(0)
  })

  it('shows the same language with a trap and with „Nein“ (L39, PD-076)', () => {
    const { container } = render(<Figure figure={{ kind: 'noInsteadOfTrap' }} />)
    expect(screen.getByText('Dieselbe Sprache zweimal gebaut. Hier sind es nur Bilder.')).toBeVisible()
    const targets = (name: string) =>
      within(screen.getByRole('table', { name }))
        .getAllByRole('row')
        .slice(1)
        .map((r) => within(r).getAllByRole('cell')[1]!.textContent)
    expect(targets('Mit Falle')).toEqual(['Gut', 'Falle', 'Ende: Ja', 'Falle', 'Falle', 'Ende: Nein'])
    expect(targets('Ohne Falle')).toEqual(['Gut', '✕ Nein (sofort)', 'Ende: Ja'])
    expect(container.querySelector('td.figure-no')).toHaveTextContent('✕ Nein (sofort)')
    // „Nein“ in the sketch is a red dot, not a state circle; the sketches are decoration.
    expect(container.querySelector('.figure-graph .graph-no-dot')).toBeInTheDocument()
    for (const sketch of container.querySelectorAll('.figure-graph'))
      expect(sketch).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('button, select, input')).toHaveLength(0)
  })

  it('shows the four facings of the panda in screen directions', () => {
    render(<Figure figure={{ kind: 'facing' }} />)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'schaut nach oben',
      'schaut nach rechts',
      'schaut nach unten',
      'schaut nach links',
    ])
  })
})

describe('Play: a small world to steer (ADR-049)', () => {
  const play: LessonPlay = {
    world: {
      width: 5,
      height: 3,
      topology: 'torus',
      panda: { x: 0, y: 1, direction: 'east' },
      rocks: [],
      bonsais: [],
      blossoms: [{ x: 2, y: 1 }],
    },
    actions: ['move', 'pickBlossom'],
  }
  const task: LessonTask = {
    text: 'Lauf zum Bambus und ernte ihn.',
    done: { type: 'world', all: [{ type: 'noBlossomsRemaining' }] },
  }

  const renderPlay = () => render(<Play play={play} task={task} label="Kleiner Garten: Test" />)
  const controls = () => screen.getByRole('group', { name: 'Panda steuern' })

  it('offers exactly the buttons of the level; undo and restart wait for a first action', () => {
    renderPlay()
    expect(
      within(controls())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Vorwärts', 'Bambus ernten', 'Schritt zurück'])
    expect(within(controls()).getByRole('button', { name: 'Schritt zurück' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Neu beginnen' })).toBeDisabled()
    // The labelled region holds the world and its buttons.
    const region = screen.getAllByRole('region', { name: 'Kleiner Garten: Test' })[0]!
    expect(within(region).getByRole('group', { name: 'Panda steuern' })).toBeInTheDocument()
  })

  it('says „Geschafft!“ once the world shows the task, and starts over with „Neu beginnen“', () => {
    renderPlay()
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('')
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bambus ernten' }))
    expect(status).toHaveTextContent('Geschafft!')
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    expect(status).not.toHaveTextContent('Geschafft!')
    fireEvent.click(screen.getByRole('button', { name: 'Neu beginnen' }))
    expect(screen.getByRole('button', { name: 'Neu beginnen' })).toBeDisabled()
  })

  it('explains an action that is not possible here', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Bambus ernten' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/^Kein Bambus hier: Schritt 1: Auf Feld \(0 \| 1\)/)
    // The failed action is not counted.
    expect(screen.getByRole('button', { name: 'Neu beginnen' })).toBeDisabled()
  })

  it('without a task the world is only for trying', () => {
    render(<Play play={play} task={undefined} label="Kleiner Garten" />)
    expect(screen.queryByText('Probier es aus:')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })
})
