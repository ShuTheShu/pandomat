// Acceptor levels (PD-012, concept §5.9): trivial automata never pass, each reference really decides
// the language of its description (compared with a hand-written predicate on all short words), and
// every change of the level rule „Mit Falle“ / „Ohne Falle“ along the path is introduced (PD-076). The example words of „Was passiert?“ levels and
// the two acceptors of „Gleich oder verschieden?“ levels (PD-034) follow their descriptions too.
import { describe, expect, it } from 'vitest'
import { LEARN_PATH } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import {
  ACCEPTOR_TRAPS,
  showsPattern,
  taskType,
  type Automaton,
  type Level,
  type Word,
} from '../../src/core/types'
import { wordKey, wordsUpTo } from '../../src/core/acceptor'
import { isJump } from '../../src/core/automaton'
import { acceptorContextOf, givenContextOf } from '../../src/core/level'
import { lessonFor } from '../../src/state/lessons'
import { checkLevel, languageSample } from '../../src/simulation/level-checker'
import { referenceSolutions } from './fixtures'

const acceptorLevels = BUILTIN_LEVELS.filter((l) => l.acceptor !== undefined)
const buildAcceptorLevels = acceptorLevels.filter((l) => taskType(l) === 'build')
const wordLevels = acceptorLevels.filter((l) => (l.acceptor?.words.length ?? 0) > 0)
const count = (w: Word, s: string) => w.filter((x) => x === s).length
const secondLast = (w: Word) => w.length >= 2 && w.at(-2) === 'pink'
/** „Erst Lücken, dann Bambus“: no Lücke after the first Bambus. */
const lueckenDannBambus = (w: Word) =>
  !w.slice(Math.max(0, w.indexOf('pink'))).includes('none') || !w.includes('pink')
/** „Erst das eine, dann das andere“: an even number of Bambus, then only Bambus. */
const hintereinander = (w: Word) =>
  w.some((_, k) => count(w.slice(0, k), 'pink') % 2 === 0 && !w.slice(k).includes('none')) ||
  count(w, 'pink') % 2 === 0
const endsGapBamboo = (w: Word) => wordKey(w.slice(-2)) === 'none,pink'
const gapsThenBamboo = (w: Word) =>
  !w.slice(Math.max(0, w.indexOf('pink'))).includes('none') || !w.includes('pink')
const bambooGapPieces = (w: Word) =>
  w.length % 2 === 0 && w.every((s, i) => s === (i % 2 === 0 ? 'pink' : 'none'))
/** A piece of `whole` without gaps: something may be cut off at the front and at the back. */
const pieceOf = (whole: Word) => (w: Word) =>
  whole.some((_, i) => wordKey(whole.slice(i, i + w.length)) === wordKey(w)) || w.length === 0
/** `whole` with some symbols left out, anywhere; the order stays. */
const shortenedFrom = (whole: Word) => (w: Word) => {
  let i = 0
  for (const s of whole) if (w[i] === s) i++
  return i === w.length
}
const is =
  (...keys: string[]) =>
  (w: Word) =>
    keys.includes(wordKey(w))

/** „Immer im Kreis“: green, then golden, then a gap, then green again. */
const NEXT_IN_CIRCLE: Readonly<Record<string, string>> = { pink: 'white', white: 'none', none: 'pink' }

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
  // Puzzles of PD-100: green counts one point, golden two; and no single gap between two bamboos.
  'L121-keine-einsame-luecke': (w) => !wordKey(w).includes('pink,none,pink'),
  'L122-goldene-punkte': (w) => (count(w, 'pink') + 2 * count(w, 'white')) % 3 === 0,
  'L126-immer-im-kreis': (w) => w.every((s, i) => i === 0 || NEXT_IN_CIRCLE[w[i - 1] as string] === s),
  'L127-gold-zwischen-gruen': (w) =>
    w.every((s, i) => s !== 'white' || (w[i - 1] === 'pink' && w[i + 1] === 'pink')),
  'L128-der-farbrahmen': (w) => {
    const bamboos = w.filter((s) => s !== 'none')
    return bamboos.length === 0 || bamboos[0] === bamboos.at(-1)
  },
  // Puzzles of PD-102: no counting needed for the changes, a balance with three positions, a missing kind.
  'L141-gleich-viele-wechsel': (w) => w.length === 0 || w[0] === w.at(-1),
  'L143-die-waage': (w) => {
    let weight = 0
    for (const s of w) {
      weight += s === 'pink' ? 1 : s === 'white' ? -1 : 0
      if (Math.abs(weight) > 1) return false
    }
    return weight === 0
  },
  'L148-eine-sorte-fehlt': (w) => !(['none', 'pink', 'white'] as const).every((s) => w.includes(s)),
  'L61-von-hand': (w) => w.includes('pink'),
  'L62-ungerade-viele': (w) => count(w, 'pink') % 2 === 1,
  // Path 3, chapter „Die Zustandstabelle“: automata with one next state per symbol first.
  'L103-mitlaufen': (w) => count(w, 'pink') % 2 === 0,
  'L105-automat-aus-der-tabelle': (w) => count(w, 'pink') % 3 === 0,
  // Path 3 (PD-079): the nondeterministic levels.
  'L64-finde-einen-lauf': secondLast,
  'L106-finde-alle-laeufe': secondLast,
  'L65-gibt-es-einen-lauf': secondLast,
  'L66-alle-laeufe': secondLast,
  'L67-in-welchen-zustaenden': secondLast,
  'L68-wie-viele-laeufe': (w) => w.length > 0 && w.every((s) => s === 'pink'),
  'L147-laeufe-wie-kaninchen': (w) => w.length > 0 && w.every((s) => s === 'pink'),
  'L108-eine-regel-fehlt': (w) => w.includes('pink'),
  'L69-das-vorletzte-zeichen': secondLast,
  'L70-bambus-luecke-bambus': (w) => wordKey(w).includes('pink,none,pink'),
  'L71-endet-mit-luecke-bambus': (w) => wordKey(w.slice(-2)) === 'none,pink',
  'L72-das-drittletzte-zeichen': (w) => w.length >= 3 && w.at(-3) === 'pink',
  // Chapter „Umwandeln“: one next state per symbol for the automaton beside the task.
  'L74-aus-mengen-werden-zustaende': secondLast,
  'L75-selbst-umwandeln': (w) => wordKey(w.slice(-2)) === 'none,pink',
  'L76-die-leere-menge': (w) => w[0] === 'pink' && w.at(-1) === 'pink',
  'L77-acht-zustaende': (w) => w.length >= 3 && w.at(-3) === 'pink',
  // Chapter „Sprünge ohne Lesen“: jumps glue automata together; first follow and play them (PD-092).
  'L109-mitlaufen-mit-sprung': lueckenDannBambus,
  'L78-erst-luecken-dann-bambus': lueckenDannBambus,
  'L79-entweder-oder': (w) => !w.includes('none') || count(w, 'pink') % 2 === 0,
  'L110-wo-springt-der-lauf': hintereinander,
  'L80-erst-das-eine-dann-das-andere': hintereinander,
  'L123-vorn-und-hinten-abschneiden': pieceOf(['pink', 'none', 'pink']),
  'L124-es-darf-etwas-fehlen': shortenedFrom(['pink', 'none', 'pink', 'none']),
  'L81-immer-wieder-von-vorn': (w) =>
    w.length % 2 === 0 && w.every((s, i) => s === (i % 2 === 0 ? 'pink' : 'none')),
  // Chapter „Sprünge entfernen“: the languages of chapter 4, now without jumps.
  'L82-wohin-ohne-lesen': hintereinander,
  'L83-ohne-spruenge': lueckenDannBambus,
  'L111-regeln-wandern': (w) => !w.includes('none') || count(w, 'pink') % 2 === 0,
  'L84-entweder-oder-ohne-spruenge': (w) => !w.includes('none') || count(w, 'pink') % 2 === 0,
  'L85-hintereinander-ohne-spruenge': (w) => count(w, 'pink') % 2 === 0 || w.at(-1) === 'pink',
  'L86-direkt-zum-dea': (w) => !w.includes('none') || count(w, 'pink') % 2 === 0,
  // Path 4 (PD-081): reading patterns, writing them, and building their automata.
  'L87-bambus-dann-luecke': is('pink,none'),
  'L88-das-eine-oder-das-andere': is('pink', 'none,none'),
  'L89-beliebig-oft': (w) => w[0] === 'none' && w.slice(1).every((s) => s === 'pink'),
  'L92-nur-bambus-als-muster': (w) => !w.includes('none'),
  'L93-erst-luecken-dann-bambus-als-muster': gapsThenBamboo,
  'L94-endet-mit-luecke-bambus-als-muster': endsGapBamboo,
  'L95-immer-wieder-bambus-luecke-als-muster': bambooGapPieces,
  'L96-gerade-viele-bambusse-als-muster': (w) => count(w, 'pink') % 2 === 0,
  'L97-ein-baustein-pro-zeichen': is('pink,none'),
  'L98-oder-mit-zwei-spruengen': is('pink', 'none,none'),
  'L99-beliebig-oft-mit-sprung-zurueck': bambooGapPieces,
  'L100-alles-zusammen': endsGapBamboo,
  'L101-vom-automaten-zum-muster': (w) => w.every((s, i) => s !== 'pink' || w[i + 1] === 'none'),
}

/** The languages of the two acceptors of a distinguish level, as its description states them. */
const DISTINGUISH_LANGUAGES: Readonly<Record<string, readonly [(w: Word) => boolean, (w: Word) => boolean]>> =
  {
    'L63-gleich-oder-verschieden': [(w) => count(w, 'pink') === 2, (w) => count(w, 'pink') >= 2],
    'L73-zwei-automaten-eine-sprache': [secondLast, secondLast],
    // PD-102: swapping Ja and Nein turns Ben's automaton into the opposite, but Mia's says Ja to all.
    'L150-ja-und-nein-tauschen': [() => true, (w) => !secondLast(w)],
    'L90-klammern': [
      (w) => w[0] === 'none' && bambooGapPieces(w.slice(1)),
      (w) => w[0] === 'none' && w[1] === 'pink' && w.slice(2).every((s) => s === 'none'),
    ],
    'L91-gleich-oder-verschieden': [() => true, () => true],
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
  it('there are acceptor levels with and without a trap', () => {
    const traps = new Set(acceptorLevels.map((l) => acceptorContextOf(l)?.trap))
    expect([...traps].sort()).toEqual([...ACCEPTOR_TRAPS].sort())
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
  function wrongWords(
    level: Level,
    automaton: Automaton,
    language: (w: Word) => boolean,
    context = acceptorContextOf(level),
  ): string[] {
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

  it.each(acceptorLevels.filter((l) => l.acceptor?.given !== undefined).map((l) => [l.id, l] as const))(
    '%s: the automaton beside the task decides the same language; the task forbids what it uses',
    (_id, level) => {
      const language = LANGUAGES[level.id]
      const given = level.acceptor?.given
      if (language === undefined || given === undefined) throw new Error(`no language for ${level.id}`)
      expect(wrongWords(level, given, language, givenContextOf(level))).toEqual([])
      // Converting (PD-079): the given automaton has several next states or jumps, the learner's has
      // one rule per symbol (chapter 3, 5.K) or no jumps (chapter 5). „Automat aus der Tabelle“
      // (PD-091) builds an automaton with one next state per symbol from its table: nothing to convert.
      const reading = given.transitions.filter((t) => !isJump(t))
      const reads = reading.map((t) => `${t.from}:${String(t.conditions.blossomKind)}`)
      const twice = new Set(reads).size < reads.length
      const jumps = reading.length < given.transitions.length
      const learner = acceptorContextOf(level)?.nondeterminism
      // „Vom Automaten zum Muster“ (PD-081): the learner writes a pattern for any automaton.
      if (level.acceptor?.writePattern !== undefined) return
      if (level.id === 'L105-automat-aus-der-tabelle') {
        expect([twice, jumps, learner]).toEqual([false, false, undefined])
        return
      }
      if (learner === undefined) expect(twice || jumps, level.id).toBe(true)
      else {
        expect(learner).toBe('nextStates')
        expect(jumps, `${level.id}: the given automaton jumps`).toBe(true)
      }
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

  it('a level that changes the level rule along the path has an introduction that says so', () => {
    let previous: string | undefined
    const changes: string[] = []
    for (const entry of LEARN_PATH.flatMap((c) => c.levels)) {
      const level = BUILTIN_LEVELS.find((l) => l.id === entry.levelId)
      const trap = level === undefined ? undefined : acceptorContextOf(level)?.trap
      // Levels that show a pattern instead of rules (PD-081) say nothing about rules.
      if (
        trap === undefined ||
        level?.acceptor?.words.length === 0 ||
        (level !== undefined && showsPattern(level))
      )
        continue
      if (previous !== undefined && trap !== previous) {
        changes.push(entry.levelId)
        expect(lessonFor(entry.levelId)?.acceptorNews, entry.levelId).toBe(true)
      }
      previous = trap
    }
    // „Nur Bambus“ starts „Ohne Falle“; chapter 10 begins „Mit Falle“ once more and then drops it.
    // In path 3 the conversions to one next state per symbol are „Mit Falle“ (chapter 3 and 5.K), the
    // automata with several next states or jumps „Ohne Falle“. Path 4 shows patterns until its first
    // automaton, L97, which says it is „Ohne Falle“ again.
    expect(changes).toEqual([
      'L39-nur-blueten',
      'L43-eine-weisse-dabei',
      'L44-nach-weiss-kein-rosa',
      'L74-aus-mengen-werden-zustaende',
      'L109-mitlaufen-mit-sprung',
      'L86-direkt-zum-dea',
      'L97-ein-baustein-pro-zeichen',
    ])
  })
})
