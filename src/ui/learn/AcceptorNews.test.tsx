// "Neu in diesem Level" for acceptors (PD-076): a level of the path that introduces a view of the
// rules or changes the level rule says so; built-in levels give the order.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { levelLibrary } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { t } from '../../i18n'
import { AcceptorNews } from './AcceptorNews'

const level = (id: string) => findLevel(levelLibrary().getState(), id)!.level

describe('AcceptorNews', () => {
  it('says nothing without an acceptor, without news, for the first acceptor or by hand', () => {
    const { container, rerender } = render(<AcceptorNews level={level('L04-bluete-ablegen')} />)
    expect(container).toBeEmptyDOMElement()
    // „Gerade viele Bambusse“ keeps the level rule and brings no view.
    rerender(<AcceptorNews level={level('L37-gerade-bluetenzahl')} />)
    expect(container).toBeEmptyDOMElement()
    // „Irgendwo ein Bambus“ is the first acceptor: the lesson introduces it, nothing changes yet.
    rerender(<AcceptorNews level={level('L35-irgendwo-eine-bluete')} />)
    expect(container).toBeEmptyDOMElement()
    // „Ja oder Nein? Von Hand“ judges words by hand: no rules.
    rerender(<AcceptorNews level={level('L61-von-hand')} />)
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    ['L34-das-erste-zeichen', 'acceptor.news.symbols'],
    ['L36-das-letzte-zeichen', 'acceptor.news.short'],
    ['L39-nur-blueten', 'acceptor.news.optional'],
    ['L43-eine-weisse-dabei', 'acceptor.news.required'],
  ] as const)('%s: %s', (id, key) => {
    render(<AcceptorNews level={level(id)} />)
    expect(screen.getByRole('heading', { name: 'Neu in diesem Level' })).toBeInTheDocument()
    expect(screen.getByText(t(key))).toBeInTheDocument()
  })

  it('on the introduction page speaks of the table (ADR-046)', () => {
    render(<AcceptorNews level={level('L36-das-letzte-zeichen')} inLesson />)
    expect(screen.getByRole('heading', { name: 'Neu in der Tabelle' })).toBeInTheDocument()
  })
})
