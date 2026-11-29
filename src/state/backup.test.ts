// Full local backup (ADR-018): own projects, custom levels with their reference solutions and all
// progress, stamped with the app version when it is known.
import { describe, expect, it } from 'vitest'
import { createBackup } from './backup'
import { createLevelLibrary } from './level-library'
import { createProgressStore } from './progress'
import { createProjectLibrary, emptyProgram, projectDocument } from './projects'

const NOW = '2026-11-29T10:00:00.000Z'

function sources() {
  const progress = createProgressStore(() => NOW)
  const library = createLevelLibrary({ progress, newId: () => 'custom-1' })
  const projects = createProjectLibrary({}, () => NOW)
  library.getState().createCustom()
  library.getState().setReference('custom-1', emptyProgram().automaton)
  projects.getState().upsert(projectDocument({ id: 'project-a', title: 'Garten', program: emptyProgram() }))
  progress.getState().markCompleted('custom-1', 1)
  return { library: library.getState(), projects: projects.getState(), progress: progress.getState() }
}

describe('createBackup', () => {
  it('holds projects, custom levels, references and progress, and the app version when known', () => {
    const backup = createBackup(sources(), NOW, '1.2.3')
    expect(backup).toMatchObject({
      format: 'pandomat-backup',
      schemaVersion: 1,
      createdAt: NOW,
      appVersion: '1.2.3',
    })
    expect(backup.projects.map((p) => p.id)).toEqual(['project-a'])
    expect(backup.customLevels.map((l) => l.id)).toEqual(['custom-1'])
    expect(backup.referenceSolutions).toEqual([{ levelId: 'custom-1', automaton: emptyProgram().automaton }])
    expect(backup.progress).toEqual([
      { levelId: 'custom-1', levelRevision: 1, status: 'completed', updatedAt: NOW, completedAt: NOW },
    ])
  })

  it('leaves the app version out when it is unknown', () => {
    expect(createBackup(sources(), NOW)).not.toHaveProperty('appVersion')
  })
})
