// Importing levels, packs, projects and backups without silent overwrites (PD-008,
// security-and-recovery.md §4, PROG-06): every incoming document gets a status, conflicts default
// to "Behalten", replacing needs an explicit choice, built-in levels can only be copied.
import type { StoreApi } from 'zustand/vanilla'
import { canonicalAutomaton, canonicalJson, canonicalLevel, canonicalWorld } from '../core/canonical'
import { copyLevel, levelSemantics } from '../core/level-commands'
import type { Automaton, Level } from '../core/types'
import type { ProgressRecord, ProjectDocument, ReferenceSolution } from '../persistence/documents'
import { t } from '../i18n'
import type { LevelLibraryStore } from './level-library'
import { mergeProgress, progressKey, type ProgressEntry, type ProgressStore } from './progress'
import { isSandboxProject, levelProjectFor, newProjectId, type ProjectLibraryStore } from './projects'
import type { Workspace } from './workspace'
import { randomId } from '../platform/ids'

/**
 * `levelProgram`: a project for a level that already has a program in this profile. The newest
 * project of a level is its program, so importing it would silently swap the learner's work.
 */
export type ItemStatus = 'new' | 'identical' | 'conflict' | 'builtIn' | 'levelProgram'
export type Choice = 'add' | 'skip' | 'copy' | 'replace'

export interface PlanItem {
  readonly key: string
  readonly kind: 'level' | 'project'
  readonly id: string
  readonly title: string
  readonly status: ItemStatus
}

export interface ImportSource {
  readonly levels?: readonly Level[]
  readonly projects?: readonly ProjectDocument[]
  readonly references?: readonly ReferenceSolution[]
  readonly progress?: readonly ProgressRecord[]
}

export interface ImportPlan {
  readonly items: readonly PlanItem[]
  readonly source: ImportSource
  readonly progress: { readonly added: number; readonly completed: number; readonly unchanged: number }
}

export interface ImportTargets {
  readonly library: StoreApi<LevelLibraryStore>
  readonly projects: StoreApi<ProjectLibraryStore>
  readonly progress: StoreApi<ProgressStore>
  readonly workspace: Workspace
  readonly newLevelId?: () => string
  readonly newProjectId?: () => string
}

export interface ImportOutcome {
  readonly added: number
  readonly replaced: number
  readonly copied: number
  readonly skipped: number
  readonly progressChanged: number
}

const levelKey = (level: Level): string => canonicalJson(canonicalLevel(level))
const automatonKey = (a: Automaton): string => canonicalJson(canonicalAutomaton(a))
const projectKey = (p: ProjectDocument): string =>
  canonicalJson({
    ...p,
    updatedAt: undefined,
    automaton: canonicalAutomaton(p.automaton),
    world: p.world === undefined ? undefined : canonicalWorld(p.world),
  })

/** The choices offered for an item; the first one is the default. */
export function choicesFor(status: ItemStatus): readonly Choice[] {
  switch (status) {
    case 'new':
      return ['add', 'skip']
    case 'identical':
      return ['skip']
    case 'conflict':
      return ['skip', 'copy', 'replace']
    case 'builtIn':
      return ['copy', 'skip']
    case 'levelProgram':
      // A copy would become the level's program as well (newest wins): keep or replace only.
      return ['skip', 'replace']
  }
}

export function defaultChoices(plan: ImportPlan): Record<string, Choice> {
  return Object.fromEntries(plan.items.map((item) => [item.key, choicesFor(item.status)[0] ?? 'skip']))
}

function toEntry(record: ProgressRecord): ProgressEntry | undefined {
  if (record.status === 'notStarted') return undefined
  return {
    levelId: record.levelId,
    levelRevision: record.levelRevision,
    status: record.status,
    updatedAt: record.updatedAt ?? record.completedAt ?? new Date(0).toISOString(),
    ...(record.completedAt === undefined ? {} : { completedAt: record.completedAt }),
  }
}

export function planImport(
  source: ImportSource,
  targets: Pick<ImportTargets, 'library' | 'projects' | 'progress'>,
): ImportPlan {
  const library = targets.library.getState()
  const builtIn = new Set(library.builtIn.map((l) => l.id))
  const custom = new Map(library.custom.map((l) => [l.id, l]))
  const projects = targets.projects.getState().projects
  const items: PlanItem[] = []
  for (const level of source.levels ?? []) {
    const existing = custom.get(level.id)
    const status: ItemStatus = builtIn.has(level.id)
      ? 'builtIn'
      : existing === undefined
        ? 'new'
        : levelKey(existing) === levelKey(level)
          ? 'identical'
          : 'conflict'
    items.push({ key: `level:${level.id}`, kind: 'level', id: level.id, title: level.metadata.title, status })
  }
  for (const project of source.projects ?? []) {
    const existing = projects[project.id]
    const program =
      project.level === undefined || isSandboxProject(project)
        ? undefined
        : levelProjectFor(targets.projects.getState(), project.level.id)
    const status: ItemStatus =
      existing !== undefined
        ? projectKey(existing) === projectKey(project)
          ? 'identical'
          : 'conflict'
        : program === undefined
          ? 'new'
          : automatonKey(program.automaton) === automatonKey(project.automaton)
            ? 'identical'
            : 'levelProgram'
    items.push({
      key: `project:${project.id}`,
      kind: 'project',
      id: project.id,
      title: project.title,
      status,
    })
  }
  const entries = targets.progress.getState().entries
  let added = 0
  let completed = 0
  let unchanged = 0
  for (const record of source.progress ?? []) {
    const entry = toEntry(record)
    if (entry === undefined) continue
    const local = entries[progressKey(entry.levelId, entry.levelRevision)]
    if (local === undefined) added++
    else if (mergeProgress(local, entry) !== local) completed++
    else unchanged++
  }
  return { items, source, progress: { added, completed, unchanged } }
}

/** Applies the chosen actions; replacing a custom level never reuses a revision with other rules. */
export function applyImport(
  plan: ImportPlan,
  choices: Readonly<Record<string, Choice>>,
  targets: ImportTargets,
): ImportOutcome {
  const newLevelId = targets.newLevelId ?? (() => `custom-${randomId()}`)
  const nextProjectId = targets.newProjectId ?? newProjectId
  const choice = (key: string): Choice => choices[key] ?? 'skip'
  const counts = { added: 0, replaced: 0, copied: 0, skipped: 0, progressChanged: 0 }
  const references = new Map((plan.source.references ?? []).map((r) => [r.levelId, r.automaton]))
  /** Original level id -> id it was imported under (copies get new ids). */
  const levelIds = new Map<string, string>()
  const library = targets.library

  for (const level of plan.source.levels ?? []) {
    const c = choice(`level:${level.id}`)
    const reference = references.get(level.id)
    const setReference = (id: string, automaton: Automaton | undefined) => {
      if (automaton !== undefined) library.getState().setReference(id, automaton)
    }
    if (c === 'skip') {
      counts.skipped++
      levelIds.set(level.id, level.id)
      // An identical level keeps its local reference; a missing one is taken over.
      if (
        library.getState().references[level.id] === undefined &&
        library.getState().custom.some((l) => l.id === level.id)
      )
        setReference(level.id, reference)
    } else if (c === 'add') {
      library.getState().putCustom(level)
      setReference(level.id, reference)
      levelIds.set(level.id, level.id)
      counts.added++
    } else if (c === 'copy') {
      const id = newLevelId()
      const copy = copyLevel(level, id)
      const title = t('levelEditor.copyTitle', { title: level.metadata.title }).slice(0, 80)
      library.getState().putCustom({ ...copy, metadata: { ...copy.metadata, title } })
      setReference(id, reference)
      levelIds.set(level.id, id)
      counts.copied++
    } else {
      const existing = library.getState().custom.find((l) => l.id === level.id)
      const revision =
        existing !== undefined &&
        levelSemantics(existing) !== levelSemantics(level) &&
        level.revision <= existing.revision
          ? existing.revision + 1
          : level.revision
      library.getState().putCustom({ ...level, revision })
      setReference(level.id, reference)
      levelIds.set(level.id, level.id)
      targets.workspace.dropLevelSession(level.id)
      counts.replaced++
    }
  }

  for (const project of plan.source.projects ?? []) {
    const c = choice(`project:${project.id}`)
    const levelRef =
      project.level === undefined
        ? undefined
        : { id: levelIds.get(project.level.id) ?? project.level.id, revision: project.level.revision }
    const remapped: ProjectDocument = { ...project, ...(levelRef === undefined ? {} : { level: levelRef }) }
    if (c === 'skip') {
      counts.skipped++
      continue
    }
    const status = plan.items.find((item) => item.key === `project:${project.id}`)?.status
    if (status === 'levelProgram' && c === 'replace' && remapped.level !== undefined) {
      // Replace means replace: the level's current program leaves, the imported one takes its place.
      const current = levelProjectFor(targets.projects.getState(), remapped.level.id)
      if (current !== undefined) targets.projects.getState().remove(current.id)
    }
    const target =
      c === 'copy'
        ? {
            ...remapped,
            id: nextProjectId(),
            title: t('levelEditor.copyTitle', { title: project.title }).slice(0, 80),
          }
        : remapped
    targets.projects.getState().upsert(target)
    targets.workspace.reloadProject(target.id)
    if (target.level !== undefined) targets.workspace.dropLevelSession(target.level.id)
    if (c === 'add') counts.added++
    else if (c === 'copy') counts.copied++
    else counts.replaced++
  }

  for (const record of plan.source.progress ?? []) {
    const entry = toEntry(record)
    if (entry === undefined) continue
    if (targets.progress.getState().merge(entry)) counts.progressChanged++
  }
  return counts
}
