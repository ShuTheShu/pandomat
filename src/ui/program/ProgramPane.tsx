// Program area: diagnostics summary, undo/redo, add state, and either the table or the graph.
import { lazy, Suspense, useMemo, type KeyboardEvent } from 'react'
import type { Diagnostic } from '../../core/diagnostics'
import { t, tPlural, type MessageKey } from '../../i18n'
import { WORD_SYMBOLS } from '../../core/acceptor'
import { acceptorView, type RulesLayout } from '../../state/acceptor-help'
import {
  acceptorHelp,
  useAcceptorHelp,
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
import { doesNothingYet } from '../../core/rule-cases'
import { Icon } from '../icons'
import { useEditAccess } from './edit-access'
import { describeDiagnostic } from './labels'
import { AcceptorDetails, AcceptorTable } from './AcceptorTable'
import { AcceptorHelp, ProgramHelp } from './ProgramHelp'
import { SelectionDetails } from './SelectionDetails'
import { TransitionTable, type ActiveMarks } from './TransitionTable'
import '../styles/acceptor.css'

const RULES_LAYOUTS = ['long', 'short'] as const satisfies readonly RulesLayout[]
const LAYOUT_TEXT = {
  long: 'acceptor.layout.long',
  short: 'acceptor.layout.short',
} as const satisfies Record<RulesLayout, MessageKey>

const ProgramGraph = lazy(() => import('./ProgramGraph').then((m) => ({ default: m.ProgramGraph })))

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly view: 'table' | 'graph'
  /** The help opens by itself on an empty program, except where a tutorial leads (PD-013). */
  readonly helpAtStart?: boolean
  /** Example of an introduction (ADR-046): the editor only, without notes and help. */
  readonly example?: boolean
  /** Levels answer "Wie baue ich ein Programm?" in "Hilfe" instead (ADR-048). */
  readonly showHelp?: boolean
  /**
   * The switch „Ausführlich“ / „Kurz“ for acceptor rules (PD-073); levels of the path before the one
   * that introduces it always write the rules out in full.
   */
  readonly ruleViews?: boolean
}

function targetOf(d: Diagnostic): { kind: 'state' | 'transition'; id: string } | undefined {
  if ((d.target.kind === 'state' || d.target.kind === 'transition') && d.target.id !== undefined) {
    return { kind: d.target.kind, id: d.target.id }
  }
  return undefined
}

export function ProgramPane({
  store,
  simulation,
  view,
  helpAtStart = true,
  example = false,
  showHelp = true,
  ruleViews = true,
}: Props) {
  const doc = useProgramEditor(store, currentProgram)
  const automaton = useProgramEditor(store, currentAutomaton)
  const report = useProgramEditor(store, programReport)
  const selection = useProgramEditor(store, (s) => s.selection)
  const rejection = useProgramEditor(store, (s) => s.rejection)
  const canUndo = useProgramEditor(store, programUndoAvailable)
  const canRedo = useProgramEditor(store, programRedoAvailable)
  const activeStateId = useSimulation(simulation, (s) => s.run?.snapshot.stateId)
  const activeTransitionId = useSimulation(simulation, (s) => s.run?.snapshot.lastStep?.transitionId)
  // A failed step (PD-049) marks its own rule, not the last one that worked.
  const failedTransitionId = useSimulation(simulation, (s) => s.run?.snapshot.failedStep?.transitionId)
  const failedActionIndex = useSimulation(simulation, (s) => s.run?.snapshot.failedStep?.actionIndex)
  const readSymbol = useSimulation(simulation, (s) => s.run?.snapshot.lastStep?.sensorValues.blossomKind)
  const endOfWord = useSimulation(simulation, (s) => s.run?.snapshot.haltReason === 'endOfWord')
  const acceptor = useProgramEditor(store, (s) => s.acceptor)
  const access = useEditAccess(store, automaton)
  const editable = !access.readOnly
  const moreHelp = useAcceptorHelp((s) => s.moreHelp)
  const view_ = acceptor === undefined ? undefined : acceptorView(acceptor, moreHelp)
  const shownLayout = useAcceptorHelp((s) => s.layout)
  const standardLayout = useAcceptorHelp((s) => s.standardLayout)
  const rulesLayout = ruleViews ? shownLayout : 'long'
  const active: ActiveMarks = {
    stateId: activeStateId,
    transitionId: failedTransitionId ?? activeTransitionId,
    failed:
      failedTransitionId === undefined || failedActionIndex === undefined
        ? undefined
        : { transitionId: failedTransitionId, actionIndex: failedActionIndex },
    symbol: WORD_SYMBOLS.find((x) => x === readSymbol),
    endOfWord,
  }
  const diagnostics = useMemo(() => [...report.errors, ...report.warnings], [report])
  // Stable layout object: the graph keeps a drag in progress across unrelated re-renders.
  const layout = useMemo(() => layoutOf(doc), [doc])
  const s = () => store.getState()

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).tagName === 'INPUT') return
    if (access.readOnly) return
    const key = e.key.toLowerCase()
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault()
      s().undo()
    } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault()
      s().redo()
    }
  }

  const addStateButton = (
    <button
      type="button"
      className="tool-button add-state-button"
      data-guide="addState"
      title={t('program.addStateHint')}
      onClick={() => {
        s().addState()
      }}
    >
      <Icon name="plus" />
      <span>{t('program.addState')}</span>
    </button>
  )

  return (
    <div className="program-pane" onKeyDown={onKeyDown}>
      <div className="program-toolbar">
        {/* In the table "Zustand hinzufügen" sits below the states, where the next one appears. */}
        {access.readOnly && <p className="muted read-only-note">{t('programLocks.readOnlyNote')}</p>}
        {view === 'graph' && access.kind('addStates') && addStateButton}
        {view === 'graph' && editable && (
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
        {editable && (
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
        )}
        {editable && (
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
        )}
        {acceptor !== undefined && view === 'table' && ruleViews && (
          <div
            className="rules-layout"
            role="group"
            aria-label={t('acceptor.layout.label')}
            data-guide="rulesLayout"
          >
            <span className="rules-layout-label" aria-hidden="true">
              {t('acceptor.layout.label')}
            </span>
            {RULES_LAYOUTS.map((l) => (
              <button
                key={l}
                type="button"
                className={`segment${rulesLayout === l ? ' is-current' : ''}`}
                aria-pressed={rulesLayout === l}
                onClick={() => {
                  acceptorHelp().getState().showLayout(l)
                }}
              >
                {t(LAYOUT_TEXT[l])}
              </button>
            ))}
            {rulesLayout !== standardLayout && (
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  acceptorHelp().getState().setStandardLayout(rulesLayout)
                }}
              >
                {t('acceptor.layout.makeStandard')}
              </button>
            )}
          </div>
        )}
        {acceptor !== undefined && acceptor.stage !== 'explicit' && (
          <label className="check-chip more-help">
            <input
              type="checkbox"
              checked={moreHelp}
              onChange={(e) => {
                acceptorHelp().getState().setMoreHelp(e.target.checked)
              }}
            />
            <span>{t('acceptor.moreHelp')}</span>
          </label>
        )}
      </div>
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
      {view === 'table' && acceptor !== undefined && view_ !== undefined ? (
        <AcceptorTable
          store={store}
          automaton={automaton}
          context={acceptor}
          view={view_}
          active={active}
          layout={rulesLayout}
        />
      ) : view === 'table' ? (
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
              {...(acceptor === undefined || view_ === undefined
                ? {}
                : { acceptor: { context: acceptor, view: view_ } })}
            />
          </Suspense>
          {acceptor !== undefined && view_ !== undefined ? (
            <AcceptorDetails
              store={store}
              automaton={automaton}
              context={acceptor}
              view={view_}
              selection={selection}
            />
          ) : (
            <SelectionDetails store={store} automaton={automaton} selection={selection} />
          )}
        </div>
      )}
      {view === 'table' && access.kind('addStates') && addStateButton}
      {!example && (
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
      )}
      {/* Below the program (owner feedback, ADR-044): the table or graph comes first. */}
      {example || !showHelp ? null : acceptor === undefined ? (
        // A new program already has its rule that stops (PD-046): it still counts as new.
        <ProgramHelp view={view} openAtStart={helpAtStart && doesNothingYet(automaton)} />
      ) : (
        <AcceptorHelp
          view={view}
          stage={acceptor.stage}
          openAtStart={helpAtStart && automaton.transitions.length === 0}
        />
      )}
    </div>
  )
}
