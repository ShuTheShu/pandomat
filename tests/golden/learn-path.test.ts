// The built-in learning path (ADR-035): every level appears exactly once, chapters start with a
// main level, optional levels branch off, concepts exist in the glossary, direct-control levels are
// difficulty 0, every level has a story and staged hints, and the texts stay readable for children
// from 10 years (short sentences).
import { describe, expect, it } from 'vitest'
import { GLOSSARY, glossaryTerm } from '../../src/content/glossary'
import {
  branchesOf,
  buildPaths,
  LEARN_PATH,
  LEARN_PATHS,
  levelsOfPath,
  nextMainLevel,
  pathEntries,
  pathEntry,
  pathOf,
  type Chapter,
  type LearnPath,
} from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { LESSONS } from '../../src/content/lessons'
import { TASK_RETELLS } from '../../src/content/task-retell'
import { levelMode } from '../../src/core/types'
import { actionsAvailableAt, sensorsAvailableAt } from '../../src/state/learn-path'
import { referenceSolutions } from './fixtures'

const entries = pathEntries()

/** A small test path: chapters as given, all in one path. */
const onePath = (chapters: Chapter[], id = 'p'): LearnPath => ({
  id,
  title: id,
  difficulty: 1,
  intro: '',
  done: { title: '', text: '' },
  chapters,
})

describe('learning path structure', () => {
  it('lists every built-in level exactly once, in the order of the level collection', () => {
    expect(entries.map((e) => e.levelId)).toEqual(BUILTIN_LEVELS.map((l) => l.id))
  })

  it('has at least 25 levels, several optional ones and levels of difficulty 0 to 5', () => {
    expect(entries.length).toBeGreaterThanOrEqual(25)
    expect(entries.filter((e) => e.optional === true).length).toBeGreaterThanOrEqual(4)
    const difficulties = new Set(BUILTIN_LEVELS.map((l) => l.metadata.difficulty))
    expect([...difficulties].sort()).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('starts every chapter with a main level, so each optional level has a branch point', () => {
    for (const chapter of LEARN_PATH) expect(chapter.levels[0]?.optional, chapter.id).not.toBe(true)
    for (const e of entries.filter((x) => x.optional === true)) expect(e.branchOf).toBeDefined()
  })

  it('numbers main levels consecutively within each path and leaves optional levels unnumbered', () => {
    for (const path of LEARN_PATHS) {
      const own = entries.filter((e) => e.pathId === path.id)
      const numbers = own.filter((e) => e.optional !== true).map((e) => e.number)
      expect(numbers, path.id).toEqual(numbers.map((_, i) => i + 1))
      const chapters = [...new Set(own.map((e) => e.chapterNumber))]
      expect(chapters, path.id).toEqual(path.chapters.map((_, i) => i + 1))
    }
    expect(entries.filter((e) => e.optional === true).every((e) => e.number === undefined)).toBe(true)
  })

  it('"Weiter mit" skips optional levels; branches belong to the main level before them', () => {
    const path = [
      onePath([
        { id: 'a', title: 'A', intro: '', levels: [{ levelId: 'm1' }, { levelId: 'o1', optional: true }] },
        { id: 'b', title: 'B', intro: '', levels: [{ levelId: 'm2' }, { levelId: 'o2', optional: true }] },
      ]),
    ]
    expect(nextMainLevel('m1', path)).toBe('m2')
    expect(nextMainLevel('o1', path)).toBe('m2')
    expect(nextMainLevel('o2', path)).toBeUndefined()
    expect(branchesOf('m1', path)).toEqual(['o1'])
    expect(branchesOf('m2', path)).toEqual(['o2'])
  })

  it('main levels never build on a puzzle by its name, since a puzzle may be skipped (PD-099)', () => {
    const title = (id: string) => BUILTIN_LEVELS.find((l) => l.id === id)?.metadata.title ?? id
    const main = entries.filter((e) => e.optional !== true)
    const mainTitles = new Set(main.map((e) => title(e.levelId)))
    const puzzles = entries
      .filter((e) => e.optional === true)
      .map((e) => title(e.levelId))
      .filter((t) => !mainTitles.has(t))
    const textsOf = (id: string): string[] => {
      const level = BUILTIN_LEVELS.find((l) => l.id === id)
      const lesson = LESSONS.find((l) => l.levelId === id)
      return [
        level?.metadata.description ?? '',
        level?.metadata.story ?? '',
        ...(level?.hints ?? []),
        ...(level?.guide?.steps ?? []).map((s) => s.text),
        TASK_RETELLS[id] ?? '',
        lesson?.lead ?? '',
        ...(lesson?.sections ?? []).flatMap((s) => [...s.paragraphs, ...(s.more ?? [])]),
      ]
    }
    const found = main.flatMap((e) =>
      textsOf(e.levelId)
        .filter((text) => puzzles.some((t) => text.includes(`„${t}“`)))
        .map((text) => `${e.levelId}: ${text}`),
    )
    expect(found).toEqual([])
  })

  it('introduces every concept from the glossary, each only once', () => {
    const concepts = entries.flatMap((e) => e.concepts ?? [])
    for (const c of concepts) expect(glossaryTerm(c), c).toBeDefined()
    expect(new Set(concepts).size).toBe(concepts.length)
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length)
  })
})

describe('four learning paths (PD-078, PD-079, PD-081)', () => {
  const [PATH_1, PATH_2, PATH_3, PATH_4] = LEARN_PATHS as [LearnPath, LearnPath, LearnPath, LearnPath]

  it('cuts before chapter 8: path 1 ends with „Labyrinthe“, path 2 starts with „Eine Aktion pro Regel“', () => {
    expect(LEARN_PATHS.map((p) => p.id)).toEqual(['pfad-1', 'pfad-2', 'pfad-3', 'pfad-4'])
    expect(LEARN_PATHS[0]?.chapters.at(-1)?.id).toBe('labyrinthe')
    expect(LEARN_PATHS[1]?.chapters[0]?.id).toBe('eine-aktion')
    // PD-102 adds the chapter „Rechnen mit Bambus“ with two main levels, and one main level to „Bunte Beete“.
    expect(levelsOfPath(PATH_1, true)).toHaveLength(38)
    expect(levelsOfPath(PATH_2, true)).toHaveLength(18)
  })

  it('gets harder path by path: „Einstieg“, „Fortgeschritten“, „Meisterklasse“ (PD-080, PD-081)', () => {
    expect(LEARN_PATHS.map((p) => p.difficulty)).toEqual([1, 2, 3, 3])
  })

  it('path 3 „Panda-Meister“: tables, several runs, several next states, converting, jumps, removing jumps', () => {
    expect(PATH_3.chapters.map((c) => c.id)).toEqual([
      'zustandstabelle',
      'mehrere-laeufe',
      'mehrere-folgezustaende',
      'umwandeln',
      'spruenge',
      'spruenge-entfernen',
    ])
    // PD-083 put the state table before the first conversion; PD-091 opens the path with the
    // tables of an automaton with one next state per symbol and moves the state table of sets
    // right after following the runs. PD-092 lets the learner follow and play a jump before building
    // one, and adds a smaller step and a state table to removing jumps. PD-094 derives the table of
    // each conversion in a level of its own before building from it, PD-098 the jump table before
    // removing the first jump. PD-100 adds two puzzles about where jumps lead, PD-102 four more puzzles.
    expect(levelsOfPath(PATH_3, true)).toHaveLength(31)
    expect(levelsOfPath(PATH_3)).toHaveLength(43)
    expect(levelsOfPath(PATH_3, true).slice(0, 10)).toEqual([
      'L103-mitlaufen',
      'L104-die-tabelle-eines-automaten',
      'L64-finde-einen-lauf',
      'L106-finde-alle-laeufe',
      'L65-gibt-es-einen-lauf',
      'L66-alle-laeufe',
      'L67-in-welchen-zustaenden',
      'L107-mengen-in-der-tabelle',
      'L102-die-zustandstabelle',
      'L108-eine-regel-fehlt',
    ])
    const chapter = (id: string) => PATH_3.chapters.find((c) => c.id === id)?.levels.map((l) => l.levelId)
    expect(chapter('umwandeln')).toEqual([
      'L73-zwei-automaten-eine-sprache',
      'L150-ja-und-nein-tauschen',
      'L74-aus-mengen-werden-zustaende',
      'L113-erst-die-tabelle',
      'L75-selbst-umwandeln',
      'L114-kein-zustand-in-der-tabelle',
      'L76-die-leere-menge',
      'L77-acht-zustaende',
    ])
    expect(chapter('spruenge')).toEqual([
      'L109-mitlaufen-mit-sprung',
      'L78-erst-luecken-dann-bambus',
      'L79-entweder-oder',
      'L123-vorn-und-hinten-abschneiden',
      'L110-wo-springt-der-lauf',
      'L80-erst-das-eine-dann-das-andere',
      'L124-es-darf-etwas-fehlen',
      'L81-immer-wieder-von-vorn',
      'L148-eine-sorte-fehlt',
    ])
    expect(chapter('spruenge-entfernen')).toEqual([
      'L82-wohin-ohne-lesen',
      'L115-die-sprungtabelle',
      'L83-ohne-spruenge',
      'L111-regeln-wandern',
      'L84-entweder-oder-ohne-spruenge',
      'L85-hintereinander-ohne-spruenge',
      'L112-spruenge-in-der-tabelle',
      'L86-direkt-zum-dea',
      'L149-was-kann-noch-fehlen',
    ])
  })

  it('path 4 „Panda-Detektiv“: reading patterns, writing them, patterns become automata (PD-081)', () => {
    expect(PATH_4.chapters.map((c) => c.id)).toEqual([
      'muster-lesen',
      'muster-schreiben',
      'muster-zu-automaten',
    ])
    expect(levelsOfPath(PATH_4, true)).toHaveLength(12)
    expect(levelsOfPath(PATH_4)).toHaveLength(15)
  })

  it('holds every chapter once and in order, so the paths together hold every built-in level once', () => {
    expect(LEARN_PATHS.flatMap((p) => p.chapters)).toEqual(LEARN_PATH)
    expect(LEARN_PATHS.flatMap((p) => levelsOfPath(p))).toEqual(BUILTIN_LEVELS.map((l) => l.id))
  })

  it('every path has a title, a sentence and a celebration', () => {
    for (const path of LEARN_PATHS) {
      expect(path.title.length, path.id).toBeGreaterThan(0)
      expect(path.intro.length, path.id).toBeGreaterThan(0)
      expect(path.done.title.length, path.id).toBeGreaterThan(0)
      expect(path.done.text.length, path.id).toBeGreaterThan(0)
    }
  })

  it('starts the numbering again in each path, and „Weiter mit“ ends with each path', () => {
    expect(pathEntry('L30-labyrinth')).toMatchObject({ pathNumber: 1, chapterNumber: 8, number: 38 })
    expect(pathEntry('L50-kehrtwende-einzeln')).toMatchObject({ pathNumber: 2, chapterNumber: 1, number: 1 })
    expect(nextMainLevel('L30-labyrinth')).toBeUndefined()
    expect(nextMainLevel('L45-keine-gleichen-nachbarn')).toBeUndefined()
    expect(pathOf('L50-kehrtwende-einzeln')?.id).toBe('pfad-2')
    expect(pathEntry('L103-mitlaufen')).toMatchObject({ pathNumber: 3, chapterNumber: 1, number: 1 })
    expect(pathEntry('L64-finde-einen-lauf')).toMatchObject({ pathNumber: 3, chapterNumber: 2, number: 3 })
    expect(nextMainLevel('L76-die-leere-menge')).toBe('L109-mitlaufen-mit-sprung')
    expect(nextMainLevel('L80-erst-das-eine-dann-das-andere')).toBe('L82-wohin-ohne-lesen')
    expect(nextMainLevel('L85-hintereinander-ohne-spruenge')).toBe('L112-spruenge-in-der-tabelle')
    expect(nextMainLevel('L112-spruenge-in-der-tabelle')).toBeUndefined()
    expect(pathOf('custom-1')).toBeUndefined()
  })

  it('a path starts its branches afresh: no Knobel level branches off the end of the path before', () => {
    const paths = [
      onePath([{ id: 'a', title: 'A', intro: '', levels: [{ levelId: 'm1' }] }], 'p1'),
      onePath([{ id: 'b', title: 'B', intro: '', levels: [{ levelId: 'o1', optional: true }] }], 'p2'),
    ]
    expect(pathEntry('o1', paths)?.branchOf).toBeUndefined()
    expect(nextMainLevel('m1', paths)).toBeUndefined()
  })

  it('rejects paths that leave out, repeat or reorder chapters', () => {
    const chapters: Chapter[] = [
      { id: 'a', title: 'A', intro: '', levels: [] },
      { id: 'b', title: 'B', intro: '', levels: [] },
    ]
    const data = (ids: string[]) => [
      {
        id: 'p',
        title: 'P',
        difficulty: 1 as const,
        intro: '',
        done: { title: '', text: '' },
        chapters: ids,
      },
    ]
    expect(buildPaths(data(['a', 'b']), chapters)[0]?.chapters).toEqual(chapters)
    expect(() => buildPaths(data(['a']), chapters)).toThrow(/every chapter/)
    expect(() => buildPaths(data(['a', 'a', 'b']), chapters)).toThrow(/every chapter/)
    expect(() => buildPaths(data(['b', 'a']), chapters)).toThrow(/every chapter/)
  })
})

describe('built-in level content', () => {
  const solutions = referenceSolutions()

  it('direct-control levels are difficulty 0 and come first; program levels are 1 to 5', () => {
    const modes = BUILTIN_LEVELS.map((l) => levelMode(l))
    for (const level of BUILTIN_LEVELS)
      expect(level.metadata.difficulty === 0, level.id).toBe(levelMode(level) === 'direct')
    expect(modes.lastIndexOf('direct')).toBeLessThan(modes.indexOf('program'))
  })

  it('direct-control references are a plain action sequence that fits the step limit', () => {
    for (const level of BUILTIN_LEVELS.filter((l) => levelMode(l) === 'direct')) {
      const automaton = solutions.find((s) => s.levelId === level.id)?.automaton
      expect(
        automaton?.states.every((s) => s.selectedSensors.length === 0),
        level.id,
      ).toBe(true)
      const actions = automaton?.transitions.flatMap((t) => t.actions) ?? []
      for (const tc of level.testCases) expect(actions.length).toBeLessThanOrEqual(tc.maxSteps)
    }
  })

  it('offers actions one after the other; every reference uses only offered actions (ADR-049)', () => {
    expect(actionsAvailableAt('L10-erste-schritte')).toEqual(['move', 'pickBlossom'])
    expect(actionsAvailableAt('L11-blueten-pflanzen')).toEqual(['move', 'pickBlossom', 'placeBlossom'])
    expect(actionsAvailableAt('L12-um-die-ecke')).toHaveLength(5)
    expect(actionsAvailableAt('own-level')).toHaveLength(5)
    for (const level of BUILTIN_LEVELS) {
      const automaton = solutions.find((s) => s.levelId === level.id)?.automaton
      const offered = actionsAvailableAt(level.id)
      for (const action of automaton?.transitions.flatMap((t) => t.actions) ?? [])
        expect(offered, `${level.id}: ${action}`).toContain(action)
    }
  })

  it('every level has a story line and at least two staged hints', () => {
    for (const level of BUILTIN_LEVELS) {
      expect(level.metadata.story?.length ?? 0, level.id).toBeGreaterThan(0)
      expect(level.hints?.length ?? 0, level.id).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('readability for children from 10 years', () => {
  const sentences = (text: string) => text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).filter((s) => s.length > 0)
  const words = (sentence: string) => sentence.split(/\s+/).filter((w) => /[A-Za-zÄÖÜäöüß]/.test(w)).length
  const texts: [string, string][] = [
    ...BUILTIN_LEVELS.flatMap((l): [string, string][] => [
      [`${l.id} description`, l.metadata.description],
      [`${l.id} story`, l.metadata.story ?? ''],
      ...(l.hints ?? []).map((h, i): [string, string] => [`${l.id} hint ${String(i + 1)}`, h]),
      ...(l.guide?.steps ?? []).map((s, i): [string, string] => [`${l.id} guide ${String(i + 1)}`, s.text]),
    ]),
    ...GLOSSARY.map((g): [string, string] => [`glossary ${g.id}`, g.text]),
    ...LEARN_PATH.map((c): [string, string] => [`chapter ${c.id}`, c.intro]),
    // The task in other words (ADR-047) and the introductions (ADR-046) are read by the same children.
    ...Object.entries(TASK_RETELLS).map(([id, text]): [string, string] => [`retell ${id}`, text]),
    ...LESSONS.flatMap((l): [string, string][] => [
      [`lesson ${l.levelId} lead`, l.lead],
      ...l.sections.flatMap((s): [string, string][] => [
        ...s.paragraphs.map((p, i): [string, string] => [
          `lesson ${l.levelId} ${s.heading} ${String(i + 1)}`,
          p,
        ]),
        ...(s.task === undefined
          ? []
          : [[`lesson ${l.levelId} ${s.heading} task`, s.task.text] as [string, string]]),
      ]),
    ]),
  ]

  it('no sentence is longer than 20 words', () => {
    const long = texts.flatMap(([where, text]) =>
      sentences(text)
        .filter((s) => words(s) > 20)
        .map((s) => `${where}: ${s}`),
    )
    expect(long).toEqual([])
  })

  it('sentences are short on average (at most 12 words)', () => {
    const all = texts.flatMap(([, text]) => sentences(text)).map(words)
    expect(all.reduce((a, b) => a + b, 0) / all.length).toBeLessThanOrEqual(12)
  })

  it('addresses the learner with "du", never with "Sie"', () => {
    const formal = texts.filter(([, text]) => /\b(Sie|Ihr|Ihre|Ihnen)\b/.test(text)).map(([where]) => where)
    expect(formal).toEqual([])
  })
})

describe('sensors one after the other (ADR-045)', () => {
  const solutions = referenceSolutions()
  const sensorTerms = GLOSSARY.filter((t) => t.sensor !== undefined)

  it('every sensor has a term, introduced exactly once on the path', () => {
    expect(sensorTerms.map((t) => t.sensor).sort()).toEqual(
      ['blossomKind', 'bonsaiFront', 'onBlossom', 'rockFront', 'rockLeft', 'rockRight'].sort(),
    )
    for (const term of sensorTerms)
      expect(
        entries.filter((e) => e.concepts?.includes(term.id)),
        term.id,
      ).toHaveLength(1)
  })

  it('the first program levels offer no sensor; each level offers what its reference solution needs', () => {
    expect(sensorsAvailableAt('L04-bluete-ablegen')).toEqual([])
    expect(sensorsAvailableAt('L16-kehrtwende')).toEqual([])
    expect(sensorsAvailableAt('L48-anleitung-bis-zum-felsen')).toEqual(['rockFront'])
    expect(sensorsAvailableAt('L02-eine-bluete')).toEqual(['rockFront', 'onBlossom'])
    expect(sensorsAvailableAt('eigenes-level')).toBeUndefined()
    for (const level of BUILTIN_LEVELS.filter((l) => levelMode(l) === 'program')) {
      const used = new Set(
        solutions.find((s) => s.levelId === level.id)?.automaton.states.flatMap((s) => s.selectedSensors) ??
          [],
      )
      const available = sensorsAvailableAt(level.id) ?? []
      for (const sensor of used) expect(available, `${level.id} needs ${sensor}`).toContain(sensor)
    }
  })

  it('a sensor is introduced in a level whose reference solution uses it', () => {
    for (const term of sensorTerms) {
      const entry = entries.find((e) => e.concepts?.includes(term.id))
      const level = BUILTIN_LEVELS.find((l) => l.id === entry?.levelId)
      if (level?.acceptor !== undefined) continue
      const used = solutions
        .find((s) => s.levelId === entry?.levelId)
        ?.automaton.states.flatMap((s) => s.selectedSensors)
      expect(used, term.id).toContain(term.sensor)
    }
  })
})

describe('path lookups for levels off the path', () => {
  const path = [
    onePath([
      { id: 'a', title: 'A', intro: '', levels: [{ levelId: 'm1' }, { levelId: 'o1', optional: true }] },
    ]),
  ]

  it('an own level has no next main level, no branches and no path entry', () => {
    expect(nextMainLevel('custom-1', path)).toBeUndefined()
    expect(branchesOf('custom-1', path)).toEqual([])
    expect(pathEntry('custom-1', path)).toBeUndefined()
  })

  it('finds the entry of a path level with its chapter, number and branch point', () => {
    expect(pathEntry('m1', path)).toMatchObject({ chapterId: 'a', number: 1, branchOf: undefined })
    expect(pathEntry('o1', path)).toMatchObject({ chapterId: 'a', number: undefined, branchOf: 'm1' })
  })
})
