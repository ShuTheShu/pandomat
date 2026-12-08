// "Lernbuch" (PD-018, ADR-048): every introduction of the path in chapter order; an entry turns
// golden once every required level of its introduction is completed.
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { markLessonSeen } from '../../state/lessons'
import { BookPage } from './BookPage'

const complete = (id: string) => {
  progress().getState().markCompleted(id, findLevel(levelLibrary().getState(), id)!.level.revision)
}

/** The first chapter: its five introductions each lead to one level. */
const FIRST_CHAPTER = [
  'L10-erste-schritte',
  'L11-blueten-pflanzen',
  'L12-um-die-ecke',
  'L13-bonsai-schubsen',
  'L14-ueber-den-rand',
]

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  progress().getState().reset()
  localStorage.clear()
})

describe('BookPage (ADR-048)', () => {
  it('lists the introductions by chapter, numbered along the book, with links to them', () => {
    render(<BookPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Lernbuch' })).toBeInTheDocument()
    const first = screen.getByRole('region', { name: 'Kapitel 1 Den Panda kennenlernen' })
    const entries = within(first).getAllByRole('listitem')
    expect(entries).toHaveLength(5)
    expect(within(entries[0]!).getByRole('link', { name: 'Willkommen im Garten' })).toHaveAttribute(
      'href',
      '#/learn/L10-erste-schritte/intro',
    )
    expect(entries[0]).toHaveTextContent('0 von 1 Aufgaben geschafft · noch nicht gelesen')
    // Numbers run on across chapters.
    const second = screen.getByRole('region', { name: 'Kapitel 2 Erste Programme' })
    expect(within(second).getAllByRole('listitem')[0]).toHaveTextContent(/^6/)
  })

  it('PD-078: is one book in parts like the paths, numbered afresh in each part', () => {
    render(<BookPage />)
    const parts = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(parts).toEqual([
      'Pfad 1: Panda-Programme',
      'Pfad 2: Panda-Profi',
      'Pfad 3: Panda-Meister',
      'Pfad 4: Panda-Detektiv',
    ])
    const second = screen.getByRole('region', { name: 'Pfad 2: Panda-Profi' })
    const chapter = within(second).getByRole('region', { name: 'Kapitel 1 Eine Aktion pro Regel' })
    expect(within(chapter).getAllByRole('listitem')[0]).toHaveTextContent(/^1/)
    expect(within(second).queryByRole('region', { name: /Den Panda kennenlernen/ })).toBeNull()
  })

  it('says which introductions were read and which are done; a chapter with all done is golden', () => {
    markLessonSeen('L10-erste-schritte')
    render(<BookPage />)
    const first = screen.getByRole('region', { name: 'Kapitel 1 Den Panda kennenlernen' })
    const entry = within(first).getAllByRole('listitem')[0]!
    expect(entry).toHaveTextContent('0 von 1 Aufgaben geschafft · gelesen')
    act(() => {
      complete('L10-erste-schritte')
    })
    expect(entry).toHaveTextContent('1 von 1 Aufgaben geschafft · gelesen · alle Aufgaben dazu geschafft')
    expect(within(first).queryByText('Alles geschafft!')).toBeNull()
    act(() => {
      for (const id of FIRST_CHAPTER) complete(id)
    })
    expect(screen.getByRole('region', { name: /^Kapitel 1 Den Panda kennenlernen/ })).toHaveTextContent(
      'Alles geschafft!',
    )
  })

  it('PD-090: a chapter shows „Das kannst du jetzt“ once its main levels are completed', () => {
    render(<BookPage />)
    const chapter = screen.getByRole('region', { name: /^Kapitel 2 Mehrere Läufe/ })
    expect(within(chapter).queryByRole('region', { name: 'Das kannst du jetzt' })).toBeNull()
    act(() => {
      // L68 is optional: it is not needed.
      for (const id of [
        'L64-finde-einen-lauf',
        'L106-finde-alle-laeufe',
        'L65-gibt-es-einen-lauf',
        'L66-alle-laeufe',
        'L67-in-welchen-zustaenden',
        'L107-mengen-in-der-tabelle',
        'L102-die-zustandstabelle',
      ])
        complete(id)
    })
    expect(within(chapter).getByRole('region', { name: 'Das kannst du jetzt' })).toHaveTextContent(
      'Beispiel: Bei „Bambus, Lücke“',
    )
  })

  it('optional bonus levels do not count for an introduction (PD-031)', () => {
    render(<BookPage />)
    // „„egal“ und der Debugger“ leads to its level, the bonus level „Lücken füllen“ and one more level.
    const entry = screen.getByRole('link', { name: '„egal“ und der Debugger' }).closest('li')!
    expect(entry).toHaveTextContent('0 von 2 Aufgaben geschafft')
    act(() => {
      complete('L03-zwei-blueten')
      complete('L19-bis-zur-bluete-schieben')
    })
    expect(entry).toHaveTextContent('2 von 2 Aufgaben geschafft')
    expect(entry).toHaveTextContent('alle Aufgaben dazu geschafft')
  })
})
