// Program area: diagnostics summary, undo/redo, add state, and either the table or the graph.
import { lazy, Suspense, useMemo, type KeyboardEvent } from 'react'
import type { Diagnostic } from '../../core/diagnostics'
import { t, tPlural } from '../../i18n'
import {
  useProgramEditor,
  useSimulation,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import {
  currentAutomaton,
  currentProgram,
  isAutoLayout,
  layoutOf,
  programRedoAvailable,
  programReport,
  programUndoAvailable,
} from '../../state/program-editor'
import { Icon } from '../icons'
import { describeDiagnostic } from './labels'
import { ProgramHelp } from './ProgramHelp'
import { SelectionDetails } from './SelectionDetails'
import { TransitionTable, type ActiveMarks } from './TransitionTable'

const ProgramGraph = lazy(() => import('./ProgramGraph').then((m) => ({ default: m.ProgramGraph })))

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly view: 'table' | 'graph'
}

function targetOf(d: Diagnostic): { kind: 'state' | 'transition'; id: string } | undefined {
  if ((d.target.kind === 'state' || d.target.kind === 'transition') && d.target.id !== undefined) {
    return { kind: d.target.kind, id: d.target.id }
  }
  return undefined
}

export function ProgramPane({ store, simulation, view }: Props) {
  const doc = useProgramEditor(store, currentProgram)
  const automaton = useProgramEditor(store, currentAutomaton)
  const report = useProgramEditor(store, programReport)
  const selection = useProgramEditor(store, (s) => s.selection)
  const rejection = useProgramEditor(store, (s) => s.rejection)
  const canUndo = useProgramEditor(store, programUndoAvailable)
  const canRedo = useProgramEditor(store, programRedoAvailable)
  const activeStateId = useSimulation(simulation, (s) => s.run?.snapshot.stateId)
  const activeTransitionId = useSimulation(simulation, (s) => s.run?.snapshot.lastStep?.transitionId)
  const active: ActiveMarks = { stateId: activeStateId, transitionId: activeTransitionId }
  const diagnostics = useMemo(() => [...report.errors, ...report.warnings], [report])
  // Stable layout object: the graph keeps a drag in progress across unrelated re-renders.
  const layout = useMemo(() => layoutOf(doc), [doc])
  const s = () => store.getState()

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).tagName === 'INPUT') return
    const key = e.key.toLowerCase()
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault()
      s().undo()
    } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault()
      s().redo()
    }
  }

  return (
    <div className="program-pane" onKeyDown={onKeyDown}>
      <div className="program-toolbar">
        <button
          type="button"
          className="tool-button"
          title={t('program.addStateHint')}
          onClick={() => {
            s().addState()
          }}
        >
          <Icon name="plus" />
          <span>{t('program.addState')}</span>
        </button>
        {view === 'graph' && (
          <button
            type="button"
            className="tool-button"
            disabled={isAutoLayout(doc)}
            title={t('program.arrangeHint')}
            onClick={() => {
              s().arrange()
            }}
          >
            <Icon name="arrange" />
            <span>{t('program.arrange')}</span>
          </button>
        )}
        <button
          type="button"
          className="tool-button"
          disabled={!canUndo}
          title={t('worldEditor.undo')}
          onClick={() => {
            s().undo()
          }}
        >
          <Icon name="undo" />
          <span>{t('worldEditor.undo')}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          disabled={!canRedo}
          title={t('worldEditor.redo')}
          onClick={() => {
            s().redo()
          }}
        >
          <Icon name="redo" />
          <span>{t('worldEditor.redo')}</span>
        </button>
      </div>
      <ProgramHelp view={view} openAtStart={automaton.transitions.length === 0} />
      {rejection !== undefined && (
        <div className="rejection" role="alert">
          <p>
            <strong>{describeDiagnostic(automaton, rejection).title}</strong>
          </p>
          <p>{describeDiagnostic(automaton, rejection).detail}</p>
          <button
            type="button"
            className="icon-button"
            aria-label={t('worldEditor.dismiss')}
            title={t('worldEditor.dismiss')}
            onClick={() => {
              s().dismissRejection()
            }}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      <details className="diagnostics-summary" open={report.errors.length > 0}>
        <summary>
          {t('program.diagnosticsHeading')}: {tPlural('program.errors', report.errors.length)},{' '}
          {tPlural('program.warnings', report.warnings.length)}
        </summary>
        {diagnostics.length === 0 ? (
          <p className="muted">{t('program.noDiagnostics')}</p>
        ) : (
          <ul>
            {diagnostics.map((d, i) => {
              const text = describeDiagnostic(automaton, d)
              const target = targetOf(d)
              return (
                <li
                  key={`${d.code}-${String(i)}`}
                  className={d.severity === 'error' ? 'is-error' : 'is-warning'}
                >
                  <strong>
                    {d.severity === 'error' ? t('program.error') : t('program.warning')}: {text.title}
                  </strong>{' '}
                  {text.detail}{' '}
                  {target !== undefined && (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        s().select(target)
                      }}
                    >
                      {t('program.show')}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </details>
      {view === 'table' ? (
        <TransitionTable store={store} automaton={automaton} diagnostics={diagnostics} active={active} />
      ) : (
        <div className="graph-layout">
          <Suspense fallback={<p className="loading">{t('worldEditor.loading')}</p>}>
            <ProgramGraph
              store={store}
              automaton={automaton}
              layout={layout}
              diagnostics={diagnostics}
              active={active}
              selection={selection}
            />
          </Suspense>
          <SelectionDetails store={store} automaton={automaton} selection={selection} />
        </div>
      )}
    </div>
  )
}
