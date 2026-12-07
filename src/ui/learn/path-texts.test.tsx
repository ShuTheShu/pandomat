// Texts of paths 3 and 4 that name what the learner sees (review of 2026-12-07): a pattern is not
// an automaton, several runs have no „✕ Nein (sofort)“, and a conversion names the word that decides.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { error } from '../../core/diagnostics'
import type { Automaton } from '../../core/types'
import { t } from '../../i18n'
import { levelLibrary, levelSession, workspace } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { describeDiagnostic } from '../program/labels'
import { AcceptorNews } from './AcceptorNews'
import { DistinguishPane } from './DistinguishPane'
import { GivenAutomaton } from './GivenAutomaton'
import { questionText } from './QuestionCard'
import { StartBanner } from './StartBanner'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const level = (id: string) => findLevel(levelLibrary().getState(), id)!.level

afterEach(() => {
  cleanup()
  workspace().dropAllLevelSessions()
})

describe('pattern levels speak of patterns (PD-081)', () => {
  it('„Passt das Wort?“ asks whether the word fits the pattern', () => {
    const reading = level('L87-bambus-dann-luecke')
    render(
      <StartBanner level={reading} session={levelSession(reading.id).session} onRestart={() => undefined} />,
    )
    expect(screen.getByText(t('task.banner.predictPattern'))).toBeInTheDocument()
    const question = reading.task?.type === 'predict' ? reading.task.questions[0] : undefined
    if (question === undefined) throw new Error('L87 asks questions')
    expect(questionText(reading, question)).toMatch(/^Passt das Wort „.*“ auf das Muster\?$/)
  })

  it('an automaton with several runs is read as an automaton, not as a program with a panda', () => {
    const runs = level('L67-in-welchen-zustaenden')
    render(<StartBanner level={runs} session={levelSession(runs.id).session} onRestart={() => undefined} />)
    expect(screen.getByText(t('task.banner.predictAcceptor'))).toBeInTheDocument()
  })

  it('two patterns are compared as patterns', () => {
    const compare = level('L90-klammern')
    const { session } = levelSession(compare.id)
    render(<StartBanner level={compare} session={session} onRestart={() => undefined} />)
    expect(screen.getByText(t('task.banner.distinguishPatterns'))).toBeInTheDocument()
    cleanup()
    render(<DistinguishPane level={compare} session={session} />)
    expect(screen.getByRole('heading', { name: 'Zwei Muster vergleichen' })).toBeInTheDocument()
    expect(screen.getByText(t('distinguish.introPatterns'))).toBeInTheDocument()
  })

  it('beside „Muster schreiben“ the given automaton asks for a pattern', () => {
    render(<GivenAutomaton level={level('L101-vom-automaten-zum-muster')} />)
    expect(screen.getByText(t('given.notePattern'))).toBeInTheDocument()
    expect(screen.queryByText(t('given.note'))).toBeNull()
  })

  it('reading a pattern brings no news about rules; the first automaton of path 4 does', () => {
    const { container } = render(<AcceptorNews level={level('L87-bambus-dann-luecke')} />)
    expect(container).toBeEmptyDOMElement()
    cleanup()
    render(<AcceptorNews level={level('L97-ein-baustein-pro-zeichen')} />)
    expect(screen.getByText(t('acceptor.news.runs'))).toBeInTheDocument()
  })
})

describe('several runs have no „✕ Nein (sofort)“ (PD-079)', () => {
  it('back to several next states after a conversion says that a missing rule ends one run', () => {
    render(<AcceptorNews level={level('L78-erst-luecken-dann-bambus')} />)
    expect(screen.getByText(t('acceptor.news.runs'))).toBeInTheDocument()
    expect(screen.queryByText(/Nein \(sofort\)/)).toBeNull()
  })
})

describe('a conversion names the word that decides (PD-084)', () => {
  const automaton: Automaton = { kind: 'acceptor', startStateId: 'a', states: [], transitions: [] }
  const differs = (fits: boolean, pattern: boolean) =>
    describeDiagnostic(
      automaton,
      error('GIVEN_LANGUAGE_DIFFERS', { kind: 'automaton' }, { word: 'BL', fits, pattern }),
    )

  it('against a given automaton', () => {
    expect(differs(true, false)).toEqual({
      title: 'Noch nicht bei jedem Wort dasselbe',
      detail: 'Dein Automat sagt Ja zu „Bambus, Lücke“, der gegebene sagt Nein.',
    })
    expect(differs(false, false).detail).toBe(
      'Dein Automat sagt Nein zu „Bambus, Lücke“, der gegebene sagt Ja.',
    )
  })

  it('against a given pattern', () => {
    expect(differs(true, true).detail).toBe(
      'Dein Automat sagt Ja zu „Bambus, Lücke“, aber das Muster passt nicht darauf.',
    )
    expect(differs(false, true).detail).toBe(
      'Das Muster passt auf „Bambus, Lücke“, aber dein Automat sagt Nein.',
    )
  })
})
