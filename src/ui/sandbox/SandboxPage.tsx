// Sandbox workspace (ui-and-interactions.md, ADR-010, ADR-024): on wide screens world, debugger and
// program side by side; on narrow screens one view per page with the transition table first.
import { t, type MessageKey } from '../../i18n'
import { useSandbox, useSimulation, useWorldEditor, workspace } from '../../state/hooks'
import { currentWorld } from '../../state/world-editor'
import { formatRoute, SANDBOX_VIEWS, type SandboxView } from '../../state/navigation'
import { ProgramPane } from '../program/ProgramPane'
import { DebuggerPanel } from '../simulation/DebuggerPanel'
import { DirectControl } from '../simulation/DirectControl'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import { useMediaQuery } from '../useMediaQuery'
import { useScrollTopOnViewChange } from '../useScrollTopOnViewChange'
import { WorldEditorPane } from '../world-editor/WorldEditorPane'
import { BedPanel, NewSandboxButtons } from './BedPanel'
import '../styles/world-editor.css'
import '../styles/sandbox.css'

const VIEW_LABELS = {
  world: 'sandbox.view.world',
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
  debugger: 'sandbox.view.debugger',
} as const satisfies Record<SandboxView, MessageKey>

function ViewTabs({
  views,
  current,
  label,
}: {
  views: readonly SandboxView[]
  current: SandboxView
  label: MessageKey
}) {
  return (
    <nav className="view-tabs" aria-label={t(label)}>
      <ul>
        {views.map((view) => (
          <li key={view}>
            <a
              href={formatRoute({ area: 'sandbox', view })}
              aria-current={view === current ? 'page' : undefined}
            >
              {t(VIEW_LABELS[view])}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function SandboxPage({ view }: { readonly view: SandboxView }) {
  const { world, program, simulation, bed } = useSandbox((s) => s.sandbox)
  const wide = useMediaQuery('(min-width: 1024px)')
  useScrollTopOnViewChange(view, !wide)
  const simulating = useSimulation(simulation, (s) => s.run !== undefined || s.practice !== undefined)
  const worldPane =
    bed !== undefined ? (
      <BedPanel bed={bed} program={program} simulation={simulation} />
    ) : simulating ? (
      <SimulationWorldPane simulation={simulation} />
    ) : (
      <WorldEditorPane store={world} />
    )
  const newButtons = (
    <NewSandboxButtons
      onNew={(kind) => {
        workspace().newSandboxProject(kind)
      }}
    />
  )
  const programView = view === 'graph' ? 'graph' : 'table'
  const baseWorld = useWorldEditor(world, currentWorld)

  if (wide) {
    return (
      <main className="sandbox sandbox-wide" id="main">
        <h1>{t('sandbox.heading')}</h1>
        {newButtons}
        <div className="sandbox-grid">
          <div className="sandbox-column">
            {worldPane}
            {bed === undefined && <DirectControl simulation={simulation} />}
          </div>
          <section className="sandbox-program" aria-labelledby="program-heading">
            <h2 id="program-heading">{t('sandbox.programHeading')}</h2>
            <ViewTabs views={['table', 'graph']} current={programView} label="sandbox.programViews" />
            <ProgramPane store={program} simulation={simulation} view={programView} />
          </section>
        </div>
        <DebuggerPanel simulation={simulation} program={program} limitEditable={bed === undefined} dock />
      </main>
    )
  }

  return (
    <main className="sandbox sandbox-narrow" id="main">
      <h1>{t('sandbox.heading')}</h1>
      {newButtons}
      <ViewTabs views={SANDBOX_VIEWS} current={view} label="sandbox.views" />
      {view === 'world' && worldPane}
      {(view === 'table' || view === 'graph') && (
        <section className="sandbox-program" aria-labelledby="program-heading">
          <h2 id="program-heading">{t(VIEW_LABELS[view])}</h2>
          <ProgramPane store={program} simulation={simulation} view={view} />
        </section>
      )}
      {view === 'debugger' && (
        <div className="debugger-view">
          {bed === undefined ? (
            <SimulationWorldPane simulation={simulation} baseWorld={baseWorld} foldDetails />
          ) : (
            <BedPanel bed={bed} program={program} simulation={simulation} foldDetails />
          )}
          <DebuggerPanel simulation={simulation} program={program} limitEditable={bed === undefined} dock />
          <section className="debugger-program" aria-labelledby="debugger-program-heading">
            <h2 id="debugger-program-heading">{t('sandbox.programHeading')}</h2>
            <ProgramPane store={program} simulation={simulation} view="table" />
          </section>
          {bed === undefined && <DirectControl simulation={simulation} />}
        </div>
      )}
    </main>
  )
}
