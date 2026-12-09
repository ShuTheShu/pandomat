// „Lauf finden“ as a table (PD-097): the runs as rows of the Lauf-Tabelle, one checked step at a
// time, the first mistake named, „Schritt zurück“, „Nächster Lauf“ – and jumps as a choice of their own.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Level } from '../../core/types'
import { levelLibrary } from '../../state/hooks'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createProgressStore, statusOf } from '../../state/progress'
import { createProjectLibrary } from '../../state/projects'
import { createWorkspace } from '../../state/workspace'
import { FindRunCard } from './FindRun'
import { WordList } from './WordList'

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level
const L64 = 'L64-finde-einen-lauf'
const L106 = 'L106-finde-alle-laeufe'
const L110 = 'L110-wo-springt-der-lauf'

function renderCard(level: Level) {
  const progress = createProgressStore(() => '2026-12-08T12:00:00.000Z')
  const library = createLevelLibrary({ progress, builtIn: [level] })
  const workspace = createWorkspace({ library, progress, projects: createProjectLibrary() })
  const stores = workspace.levelSession(level.id)
  const view = render(
    <>
      <FindRunCard level={level} session={stores.session} />
      <WordList level={level} session={stores.session} program={stores.program} />
    </>,
  )
  return { ...stores, progress, view }
}

const choice = () => screen.getByRole('group', { name: /^Lauf \d+ ist in/ })
const pick = (group: RegExp, name: string) => {
  fireEvent.click(within(within(choice()).getByRole('group', { name: group })).getByRole('radio', { name }))
}
const read = (name: string) => {
  pick(/^Liest/, name)
}
const jumpTo = (name: string) => {
  pick(/^Springt ohne Lesen/, name)
}
const check = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
}
const row = (n: number) => screen.getAllByRole('row')[n]!
const cells = (n: number) =>
  within(row(n))
    .getAllByRole('cell')
    .map((c) => c.textContent)

afterEach(() => {
  cleanup()
})

describe('FindRunCard', () => {
  it('writes a run step by step in the columns of the Lauf-Tabelle and names the first mistake', () => {
    const level = builtIn(L64)
    const { progress } = renderCard(level)
    expect(screen.getByRole('heading', { name: 'Lauf eintragen' })).toBeInTheDocument()
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Lauf', 'Start', '1. Bambus', '2. Bambus', '3. Lücke', 'Am Ende'])
    expect(cells(1)).toEqual(['A', '?', '', '', ''])
    expect(choice()).toHaveAccessibleName(
      'Lauf 1 ist in A. Das nächste Zeichen ist Bambus. Wie geht es weiter?',
    )
    // No jumps in this level: only reading and „Hört auf“.
    expect(within(choice()).queryByRole('group', { name: /^Springt/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Prüfen' })).toBeDisabled()
    read('C')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('A geht mit Bambus nicht nach C.')
    fireEvent.click(within(choice()).getByRole('radio', { name: 'Hört auf' }))
    expect(screen.queryByText(/nicht nach C/)).toBeNull()
    check()
    expect(screen.getByRole('status')).toHaveTextContent(
      'A hat eine Regel für Bambus. Der Lauf hört hier nicht auf.',
    )
    read('B')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('Stimmt.')
    expect(cells(1)).toEqual(['A', 'B', '?', '', ''])
    read('C')
    check()
    // C has no rule for the Lücke: the run is over before the end of the word.
    expect(choice()).toHaveAccessibleName(
      'Lauf 1 ist in C. Das nächste Zeichen ist Lücke. Wie geht es weiter?',
    )
    fireEvent.click(within(choice()).getByRole('radio', { name: 'Hört auf' }))
    check()
    expect(cells(1)).toEqual(['A', 'B', 'C', '', 'hört auf'])
    expect(screen.getByRole('status')).toHaveTextContent('Dieser Lauf hört auf, bevor das Wort gelesen ist.')
    expect(screen.queryByRole('button', { name: 'Prüfen' })).toBeNull()
    // Back to the first choice, and the other way.
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    expect(cells(1)).toEqual(['A', '?', '', '', ''])
    expect(screen.queryByRole('button', { name: 'Schritt zurück' })).toBeNull()
    for (const name of ['A', 'B', 'C']) {
      read(name)
      check()
    }
    expect(cells(1)).toEqual(['A', 'A', 'B', 'C', 'Ja'])
    expect(screen.getByRole('status')).toHaveTextContent('Du hast jedes Wort geschafft.')
    expect(statusOf(progress.getState(), level.id, level.revision)).toBe('completed')
  })

  it('„Finde alle Läufe“: a row per run, „Nächster Lauf“, a repeated row and the count', () => {
    const level = builtIn(L106)
    renderCard(level)
    expect(screen.getByRole('heading', { name: 'Alle Läufe eintragen' })).toBeInTheDocument()
    expect(screen.getByText('0 von 2 Läufen eingetragen.')).toBeInTheDocument()
    // „Bambus, Lücke“: A → B → C and A → A → A.
    for (const name of ['B', 'C']) {
      read(name)
      check()
    }
    expect(screen.getByRole('status')).toHaveTextContent('Dieser Lauf ist fertig: 1 von 2 Läufen.')
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Lauf' }))
    expect(cells(2)).toEqual(['A', '?', '', ''])
    for (const name of ['B', 'C']) {
      read(name)
      check()
    }
    expect(screen.getByRole('status')).toHaveTextContent('Diesen Lauf hast du schon in Zeile 1.')
    expect(screen.queryByRole('button', { name: 'Nächster Lauf' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    fireEvent.click(screen.getByRole('button', { name: 'Schritt zurück' }))
    for (const name of ['A', 'A']) {
      read(name)
      check()
    }
    expect(cells(2)).toEqual(['A', 'A', 'A', 'Nein'])
    expect(screen.getByRole('status')).toHaveTextContent('Du hast jeden Lauf dieses Wortes eingetragen.')
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit dem nächsten Wort' }))
    expect(screen.getAllByRole('columnheader')).toHaveLength(6)
    expect(screen.getByText('0 von 3 Läufen eingetragen.')).toBeInTheDocument()
  })

  it('with jumps: „Springt ohne Lesen nach“, a jump in the same column, and every jump place a run', () => {
    const level = builtIn(L110)
    const { progress } = renderCard(level)
    // „Lücke, Bambus“: jump at once (over at the Lücke), or after the Lücke (Ja).
    jumpTo('B')
    check()
    expect(cells(1)).toEqual(['A → B', '?', '', ''])
    read('B')
    check()
    expect(screen.getByRole('status')).toHaveTextContent('B hat keine Regel für Lücke.')
    fireEvent.click(within(choice()).getByRole('radio', { name: 'Hört auf' }))
    check()
    expect(cells(1)).toEqual(['A → B', '', '', 'hört auf'])
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Lauf' }))
    read('A')
    check()
    fireEvent.click(within(choice()).getByRole('radio', { name: 'Hört auf' }))
    check()
    expect(screen.getByRole('status')).toHaveTextContent(
      'A kann noch springen. Der Lauf hört hier nicht auf.',
    )
    jumpTo('B')
    check()
    read('B')
    check()
    expect(cells(2)).toEqual(['A', 'A → B', 'B', 'Ja'])
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit dem nächsten Wort' }))
    expect(statusOf(progress.getState(), level.id, level.revision)).not.toBe('completed')
  })
})
