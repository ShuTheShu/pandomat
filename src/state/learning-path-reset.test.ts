// "Lernpfad zurücksetzen" (ADR-084, PD-065): forgets everything the learner did on the learning path
// of the active profile and keeps the profile's settings, sandbox projects and own levels.
// The app stores are singletons in hooks.ts; this file has its own module instance (in memory).
import { beforeEach, describe, expect, it } from 'vitest'
import { createWorld } from '../core/world-commands'
import { guideBarIntroSeen, markGuideBarIntroSeen } from './guide-bar'
import {
  levelLibrary,
  motion,
  onboarding,
  outfit,
  progress,
  projectLibrary,
  resetLearningPath,
  ruleViews,
} from './hooks'
import { lessonSeen, levelsWithLesson, markLessonSeen } from './lessons'
import { markPathNoticeSeen, pathNoticeSeen } from './path-notice'
import { markProgramHelpSeen, programHelpSeen } from './program-help'
import { emptyProgram, projectDocument } from './projects'

function firstLevelWithLesson(): string {
  const id = levelsWithLesson()[0]
  if (id === undefined) throw new Error('no level with an introduction')
  return id
}
const firstLesson = firstLevelWithLesson()

beforeEach(() => {
  localStorage.clear()
})

/** Everything a learner leaves behind on the path, plus settings and own work outside it. */
function learnAndConfigure(): { customLevelId: string } {
  progress().getState().markCompleted('L01-vor-dem-felsen', 1)
  progress().getState().markStarted('L02-eine-bluete', 1)
  const projects = projectLibrary().getState()
  projects.upsert(
    projectDocument({
      id: 'level-program',
      title: 'L01',
      program: emptyProgram(),
      level: { id: 'L01-vor-dem-felsen', revision: 1 },
    }),
  )
  projects.upsert(
    projectDocument({
      id: 'sandbox',
      title: 'Mein Garten',
      program: emptyProgram(),
      world: createWorld(5, 5),
    }),
  )
  const customLevelId = levelLibrary().getState().createCustom()
  onboarding().getState().finish()
  markProgramHelpSeen('program')
  markProgramHelpSeen('acceptor')
  markLessonSeen(firstLesson)
  markGuideBarIntroSeen()
  markPathNoticeSeen('pfad-3')
  outfit().getState().setOutfit('knight')
  ruleViews().getState().hide('sensors')
  motion().getState().setReduceMotion(true)
  return { customLevelId }
}

describe('Lernpfad zurücksetzen', () => {
  it('forgets the progress and the programs of the levels', async () => {
    learnAndConfigure()
    await resetLearningPath()
    expect(progress().getState().entries).toEqual({})
    expect(Object.keys(projectLibrary().getState().projects)).toEqual(['sandbox'])
  })

  it('shows the tour, both program helps, the introductions and the guide bar explanation and the „Meisterklasse“ notice again', async () => {
    learnAndConfigure()
    await resetLearningPath()
    expect(onboarding().getState().active).toBe(true)
    expect(programHelpSeen('program')).toBe(false)
    expect(programHelpSeen('acceptor')).toBe(false)
    expect(lessonSeen(firstLesson)).toBe(false)
    expect(guideBarIntroSeen()).toBe(false)
    expect(pathNoticeSeen('pfad-3')).toBe(false)
  })

  it('keeps own levels, the outfit, hidden rule views and „Bewegung reduzieren“', async () => {
    const { customLevelId } = learnAndConfigure()
    const ownLevels = (): string[] =>
      levelLibrary()
        .getState()
        .custom.map((l) => l.id)
    const before = ownLevels()
    await resetLearningPath()
    expect(before).toContain(customLevelId)
    expect(ownLevels()).toEqual(before)
    expect(outfit().getState().outfit).toBe('knight')
    expect(ruleViews().getState().hidden).toEqual(['sensors'])
    expect(motion().getState().reduceMotion).toBe(true)
  })
})
