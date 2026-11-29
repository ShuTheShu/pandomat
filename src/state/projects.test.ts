// Project library (level-and-project-model.md §1): renaming rules, the active sandbox, the order of
// the project page and the learner's program per level.
import { describe, expect, it } from 'vitest'
import { createWorld } from '../core/world-commands'
import type { ProjectDocument } from '../persistence/documents'
import {
  createProjectLibrary,
  emptyProgram,
  isSandboxProject,
  levelProjectFor,
  projectDocument,
  sortedProjects,
} from './projects'

const NOW = '2026-11-29T10:00:00.000Z'

const sandbox = (id: string, updatedAt?: string): ProjectDocument => ({
  ...projectDocument({ id, title: `Garten ${id}`, program: emptyProgram(), world: createWorld(4, 4) }),
  ...(updatedAt === undefined ? {} : { updatedAt }),
})
const levelProject = (id: string, levelId: string, updatedAt: string): ProjectDocument => ({
  ...projectDocument({ id, title: levelId, program: emptyProgram(), level: { id: levelId, revision: 1 } }),
  updatedAt,
})

describe('project library', () => {
  it('opens the stored active sandbox only if it is a sandbox project', () => {
    const projects = [sandbox('a'), levelProject('l', 'L01', NOW)]
    expect(createProjectLibrary({ projects, activeSandboxId: 'a' }).getState().activeSandboxId).toBe('a')
    expect(
      createProjectLibrary({ projects, activeSandboxId: 'l' }).getState().activeSandboxId,
    ).toBeUndefined()
    expect(
      createProjectLibrary({ projects, activeSandboxId: 'gone' }).getState().activeSandboxId,
    ).toBeUndefined()
  })

  it('renames with the trimmed title, at most 80 characters, and stamps the change', () => {
    const store = createProjectLibrary({ projects: [sandbox('a', 'old')] }, () => NOW)
    store.getState().rename('a', `  ${'Bambus'.repeat(20)}  `)
    const renamed = store.getState().projects.a
    expect(renamed?.title).toBe('Bambus'.repeat(20).slice(0, 80))
    expect(renamed?.updatedAt).toBe(NOW)
  })

  it('ignores an empty, unchanged or unknown rename', () => {
    const store = createProjectLibrary({ projects: [sandbox('a', 'old')] }, () => NOW)
    const before = store.getState().projects
    store.getState().rename('a', '   ')
    store.getState().rename('a', ' Garten a ')
    store.getState().rename('missing', 'Neu')
    expect(store.getState().projects).toBe(before)
  })

  it('removing the active sandbox leaves no sandbox active; removing another keeps it', () => {
    const store = createProjectLibrary({ projects: [sandbox('a'), sandbox('b')], activeSandboxId: 'a' })
    store.getState().remove('b')
    expect(store.getState().activeSandboxId).toBe('a')
    store.getState().remove('a')
    expect(store.getState().activeSandboxId).toBeUndefined()
    expect(store.getState().projects).toEqual({})
  })

  it('lists projects newest first, projects without a date last', () => {
    const store = createProjectLibrary({
      projects: [sandbox('old', '2026-01-01T00:00:00.000Z'), sandbox('undated'), sandbox('new', NOW)],
    })
    expect(sortedProjects(store.getState()).map((p) => p.id)).toEqual(['new', 'old', 'undated'])
  })

  it('finds the newest working state of a level, whatever revision it was saved for', () => {
    const store = createProjectLibrary({
      projects: [
        levelProject('older', 'L01', '2026-01-01T00:00:00.000Z'),
        levelProject('newer', 'L01', NOW),
        levelProject('other', 'L02', NOW),
      ],
    })
    expect(levelProjectFor(store.getState(), 'L01')?.id).toBe('newer')
    expect(levelProjectFor(store.getState(), 'L03')).toBeUndefined()
  })
})

describe('project documents', () => {
  it('sandbox projects have a world or a word to try; level projects have neither', () => {
    expect(isSandboxProject(sandbox('a'))).toBe(true)
    const acceptor = projectDocument({
      id: 'w',
      title: 'Wörter',
      program: emptyProgram(),
      acceptor: { alphabet: ['none', 'pink'], stage: 'explicit', word: ['pink'] },
    })
    expect(isSandboxProject(acceptor)).toBe(true)
    expect(isSandboxProject(levelProject('l', 'L01', NOW))).toBe(false)
    expect(isSandboxProject(undefined)).toBe(false)
  })

  it('stores only the fields a project uses: answers when given, positions when moved', () => {
    const plain = projectDocument({ id: 'p', title: 'Was passiert?', program: emptyProgram(), answers: {} })
    expect(plain).not.toHaveProperty('answers')
    expect(plain).not.toHaveProperty('editor')
    const full = projectDocument({
      id: 'p',
      title: 'Was passiert?',
      program: { automaton: emptyProgram().automaton, layout: { s1: { x: 1, y: 2 } } },
      answers: { q1: '3' },
      start: emptyProgram().automaton,
    })
    expect(full).toMatchObject({
      answers: { q1: '3' },
      start: emptyProgram().automaton,
      editor: { graph: { nodes: { s1: { x: 1, y: 2 } } } },
    })
  })
})
