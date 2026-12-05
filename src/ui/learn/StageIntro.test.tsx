// "Neu in diesem Level" (PD-012, concept §3.4): a changed help stage of an acceptor level on the
// path is shown with a small before and after; built-in levels give the order of the stages.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { levelLibrary } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { t } from '../../i18n'
import { StageIntro } from './StageIntro'

const level = (id: string) => findLevel(levelLibrary().getState(), id)!.level

describe('StageIntro', () => {
  it('says nothing for a level without an acceptor, or when the stage stays the same', () => {
    const { container, rerender } = render(<StageIntro level={level('L04-bluete-ablegen')} />)
    expect(container).toBeEmptyDOMElement()
    // „Das erste Zeichen“ keeps the stage of the level before it.
    rerender(<StageIntro level={level('L34-das-erste-zeichen')} />)
    expect(container).toBeEmptyDOMElement()
    // „Ja oder Nein? Von Hand“ judges words by hand: no rules, no help stage.
    rerender(<StageIntro level={level('L61-von-hand')} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('introduces the first stage without a before and after', () => {
    // „Irgendwo ein Bambus“ is the first acceptor: the same language as the Mealy bridge before it.
    render(<StageIntro level={level('L35-irgendwo-eine-bluete')} />)
    expect(screen.getByRole('heading', { name: 'Neu in diesem Level' })).toBeInTheDocument()
    expect(screen.getByText(t('acceptor.newStage.explicit'))).toBeInTheDocument()
  })

  it.each([
    ['L36-das-letzte-zeichen', 'readsForward', 'Bambus → weiter mit B'],
    ['L37-gerade-bluetenzahl', 'acceptingStates', 'Ende: Ja'],
    ['L39-nur-blueten', 'classic', 'Lücke → weiter mit Falle'],
  ] as const)('%s: explains the new stage %s with what is now left out', (id, stage, before) => {
    render(<StageIntro level={level(id)} />)
    expect(screen.getByText(t(`acceptor.newStage.${stage}`))).toBeInTheDocument()
    expect(screen.getByText(before)).toBeInTheDocument()
  })

  it('on the introduction page speaks of the table (ADR-046)', () => {
    render(<StageIntro level={level('L36-das-letzte-zeichen')} inLesson />)
    expect(screen.getByRole('heading', { name: 'Neue Hilfestufe in der Tabelle' })).toBeInTheDocument()
  })
})
