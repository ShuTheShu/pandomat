// Acceptor levels (PD-012, concept §5.9): trivial automata never pass, each reference really decides
// the language of its description (compared with a hand-written predicate on all short words), and
// the help stage never goes down within a chapter. The example words of „Was passiert?“ levels and
// the two acceptors of „Gleich oder verschieden?“ levels (PD-034) follow their descriptions too.
import { describe, expect, it } from 'vitest'
import { LEARN_PATH } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { ACCEPTOR_STAGES, taskType, type Automaton, type Level, type Word } from '../../src/core/types'
import { wordKey, wordsUpTo } from '../../src/core/acceptor'
import { acceptorContextOf } from '../../src/core/level'
import { checkLevel, languageSample } from '../../src/simulation/level-checker'
import { referenceSolutions } from './fixtures'

const acceptorLevels = BUILTIN_LEVELS.filter((l) => l.acceptor !== undefined)
const buildAcceptorLevels = acceptorLevels.filter((l) => taskType(l) === 'build')
const wordLevels = acceptorLevels.filter((l) => (l.acceptor?.words.length ?? 0) > 0)
const count = (w: Word, s: string) => w.filter((x) => x === s).length

/** The languages as the descriptions state them. */
const LANGUAGES: Readonly<Record<string, (w: Word) => boolean>> = {
  'L34-das-erste-zeichen': (w) => w[0] === 'pink',
  'L35-irgendwo-eine-bluete': (w) => w.includes('pink'),
  'L36-das-letzte-zeichen': (w) => w.at(-1) === 'pink',
  'L37-gerade-bluetenzahl': (w) => count(w, 'pink') % 2 === 0,
  'L38-keine-zwei-luecken': (w) => !wordKey(w).includes('none,none'),
  'L39-nur-blueten': (w) => !w.includes('none'),
  'L40-genau-zwei-blueten': (w) => count(w, 'pink') === 2,
  'L41-abwechselnd': (w) => w.every((s, i) => i === 0 || s !== w[i - 1]),
  'L43-eine-weisse-dabei': (w) => w.includes('white'),
  'L44-nach-weiss-kein-rosa': (w) =>
    !w.slice(Math.max(0, w.indexOf('white'))).includes('pink') || !w.includes('white'),
  'L45-keine-gleichen-nachbarn': (w) => w.every((s, i) => i === 0 || s === 'none' || s !== w[i - 1]),
  'L46-zwei-mal-gerade': (w) => count(w, 'pink') % 2 === 0 && count(w, 'white') % 2 === 0,
  'L61-von-hand': (w) => w.includes('pink'),
  'L62-ungerade-viele': (w) => count(w, 'pink') % 2 === 1,
}

/** The languages of the two acceptors of a distinguish level, as its description states them. */
const DISTINGUISH_LANGUAGES: Readonly<Record<string, readonly [(w: Word) => boolean, (w: Word) => boolean]>> =
  {
    'L63-gleich-oder-verschieden': [(w) => count(w, 'pink') === 2, (w) => count(w, 'pink') >= 2],
  }

function reference(level: Level): Automaton {
  const solution = referenceSolutions().find((s) => s.levelId === level.id && s.revision === level.revision)
  if (solution === undefined) throw new Error(`no reference for ${level.id}`)
  return solution.automaton
}

function constant(accepting: boolean): Automaton {
  return {
    kind: 'acceptor',
    startStateId: 'a',
    states: [{ id: 'a', name: 'immer', selectedSensors: ['blossomKind'], accepting }],
    transitions: [{ id: 't', from: 'a', to: 'a', conditions: { blossomKind: 'any' }, actions: ['move'] }],
  }
}

describe('built-in acceptor levels', () => {
  it('there are acceptor levels in every help stage', () => {
    const stages = new Set(acceptorLevels.map((l) => l.acceptor?.stage))
    expect([...stages].sort()).toEqual([...ACCEPTOR_STAGES].sort())
  })

  it.each(buildAcceptorLevels.map((l) => [l.id, l] as const))(
    '%s: "immer Ja" and "immer Nein" fail',
    (_id, level) => {
      for (const accepting of [true, false]) {
        const result = checkLevel(level, constant(accepting))
        expect(result.ok && result.check.completed, `${level.id} accepting=${String(accepting)}`).toBe(false)
      }
    },
  )

  /** Words of the alphabet on which the automaton's verdict differs from the language. */
  function wrongWords(level: Level, automaton: Automaton, language: (w: Word) => boolean): string[] {
    const context = acceptorContextOf(level)
    if (context === undefined) throw new Error(`no alphabet for ${level.id}`)
    const maxLength = context.alphabet.length === 2 ? 6 : 4
    expect(wordsUpTo(context.alphabet, maxLength).length).toBeGreaterThan(100)
    return languageSample(automaton, context, maxLength)
      .filter((s) => (s.verdict === 'accept') !== language(s.word))
      .map((s) => wordKey(s.word))
  }

  it.each(buildAcceptorLevels.map((l) => [l.id, l] as const))(
    '%s: the reference decides the language of the description',
    (_id, level) => {
      const language = LANGUAGES[level.id]
      if (language === undefined) throw new Error(`no language for ${level.id}`)
      expect(wrongWords(level, reference(level), language)).toEqual([])
    },
  )

  it.each(wordLevels.map((l) => [l.id, l] as const))(
    '%s: every example word is judged as the description says',
    (_id, level) => {
      const language = LANGUAGES[level.id]
      if (language === undefined) throw new Error(`no language for ${level.id}`)
      for (const entry of level.acceptor?.words ?? [])
        expect(entry.expected, `${level.id}/${entry.id}`).toBe(language(entry.word) ? 'accept' : 'reject')
    },
  )

  it.each(acceptorLevels.filter((l) => taskType(l) === 'distinguish').map((l) => [l.id, l] as const))(
    '%s: both acceptors decide the languages the description implies',
    (_id, level) => {
      const languages = DISTINGUISH_LANGUAGES[level.id]
      if (languages === undefined || level.task?.type !== 'distinguish')
        throw new Error(`no languages for ${level.id}`)
      level.task.programs.forEach((program, i) => {
        const language = languages[i]
        if (language === undefined) throw new Error(`no language ${String(i)}`)
        expect(wrongWords(level, program, language), `${level.id} program ${String(i)}`).toEqual([])
      })
    },
  )

  it('the help stage never goes down within a chapter', () => {
    for (const chapter of LEARN_PATH) {
      const stages = chapter.levels
        .map((e) => BUILTIN_LEVELS.find((l) => l.id === e.levelId)?.acceptor?.stage)
        .filter((s) => s !== undefined)
        .map((s) => ACCEPTOR_STAGES.indexOf(s))
      expect(stages, chapter.id).toEqual([...stages].sort((a, b) => a - b))
    }
  })
})
