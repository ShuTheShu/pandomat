// "Projekte" (level-and-project-model.md §1, security-and-recovery.md): sandbox projects and the
// working states of levels; open, rename, export, import, restore earlier versions, delete.
import { useMemo, useState } from 'react'
import { formatDateTime, t } from '../../i18n'
import { exportDocument, type ProjectDocument } from '../../state/files'
import {
  navigationStore,
  projectLibrary,
  useLevelLibrary,
  useProjects,
  useSandbox,
  workspace,
} from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { emptyProgram, newProjectId, projectDocument, sortedProjects } from '../../state/projects'
import { DraftField } from '../create/DraftField'
import { FileImportButton } from '../files/FileImportButton'
import { ImportFlow } from '../files/ImportFlow'
import { VersionList } from '../files/VersionList'
import { Icon } from '../icons'
import '../styles/levels.css'

function ProjectCard({ project, active }: { project: ProjectDocument; active: boolean }) {
  const [showVersions, setShowVersions] = useState(false)
  const level = useLevelLibrary((s) =>
    project.level === undefined ? undefined : findLevel(s, project.level.id)?.level,
  )
  const levelTitle = level?.metadata.title
  const kindText =
    project.level === undefined
      ? t('projects.kindSandbox')
      : levelTitle === undefined
        ? t('projects.kindLevelMissing')
        : t('projects.kindLevel', { title: levelTitle })
  const open = () => {
    if (project.level === undefined) {
      workspace().openSandboxProject(project.id)
      navigationStore().getState().navigate({ area: 'sandbox', view: 'table' })
    } else if (level !== undefined) {
      navigationStore().getState().navigate({ area: 'level', levelId: level.id, view: 'task' })
    }
  }
  return (
    <li className={`level-card project-card${active ? ' is-active' : ''}`}>
      <h3>{project.title}</h3>
      <p className="level-meta">
        <span>{kindText}</span>
        {active && <span className="badge start-badge">{t('projects.active')}</span>}
        {project.updatedAt !== undefined && (
          <span className="muted">
            {t('projects.updatedAt', { time: formatDateTime(project.updatedAt) })}
          </span>
        )}
      </p>
      <DraftField
        label={t('projects.title')}
        value={project.title}
        maxLength={80}
        onCommit={(title) => {
          projectLibrary().getState().rename(project.id, title)
        }}
      />
      <div className="level-actions">
        <button
          type="button"
          className="button primary"
          disabled={project.level !== undefined && level === undefined}
          onClick={open}
        >
          <Icon name="open" /> {t('projects.open', { title: project.title })}
        </button>
        <button
          type="button"
          className="tool-button"
          onClick={() => {
            void exportDocument({ kind: 'project', document: project }, project.title)
          }}
        >
          <Icon name="download" />
          <span>{t('projects.export', { title: project.title })}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          aria-expanded={showVersions}
          onClick={() => {
            setShowVersions(!showVersions)
          }}
        >
          <Icon name="history" />
          <span>{t('projects.versions', { title: project.title })}</span>
        </button>
        <button
          type="button"
          className="tool-button danger"
          onClick={() => {
            if (window.confirm(t('projects.confirmDelete', { title: project.title })))
              projectLibrary().getState().remove(project.id)
          }}
        >
          <Icon name="trash" />
          <span>{t('projects.delete', { title: project.title })}</span>
        </button>
      </div>
      {showVersions && (
        <VersionList
          kind="project"
          id={project.id}
          onRestore={(version) => {
            if (!('automaton' in version)) return
            projectLibrary().getState().upsert(version)
            workspace().reloadProject(project.id)
          }}
        />
      )}
    </li>
  )
}

export function ProjectsPage() {
  // Select the stable record; sorting in the selector would create a new array on every call.
  const byId = useProjects((s) => s.projects)
  const projects = useMemo(() => sortedProjects({ projects: byId, activeSandboxId: undefined }), [byId])
  const activeSandbox = useSandbox((s) => s.projectId)
  return (
    <main className="levels-page" id="main">
      <h1>{t('projects.heading')}</h1>
      <p>{t('projects.intro')}</p>
      <div className="level-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            workspace().newSandboxProject()
            navigationStore().getState().navigate({ area: 'sandbox', view: 'table' })
          }}
        >
          <Icon name="plus" /> {t('projects.newSandbox')}
        </button>
        <ImportFlow label={t('projects.import')} expected={['project']} />
        <FileImportButton
          label={t('projects.importWorld')}
          expected={['world']}
          onDocument={(doc) => {
            if (doc.kind !== 'world') return
            const id = newProjectId()
            projectLibrary()
              .getState()
              .upsert(
                projectDocument({
                  id,
                  title: doc.document.title ?? t('projects.importedWorldTitle'),
                  program: emptyProgram(),
                  world: doc.document.world,
                }),
              )
            workspace().openSandboxProject(id)
            navigationStore().getState().navigate({ area: 'sandbox', view: 'world' })
          }}
        />
      </div>
      {projects.length === 0 ? (
        <p className="muted">
          {t('projects.none')}{' '}
          <a href={formatRoute({ area: 'sandbox', view: 'table' })}>{t('projects.toSandbox')}</a>
        </p>
      ) : (
        <ul className="level-list">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} active={project.id === activeSandbox} />
          ))}
        </ul>
      )}
    </main>
  )
}
