// Program area: diagnostics summary, undo/redo, add state, and either the table or the graph.
import { lazy, Suspense, useCallback, useId, useMemo, type KeyboardEvent } from 'react'
import type { Diagnostic } from '../../core/diagnostics'
import { t, tPlural, type MessageKey } from '../../i18n'
import { WORD_SYMBOLS } from '../../core/acceptor'
import { runMarks } from '../../state/runs'
import { acceptorView, RULE_VIEWS, shownViews, type RuleView } from '../../state/rule-views'
import {
  ruleViews,
  useProgramEditor,
  useRuleViews,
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
import { usePandaSprite } from '../panda-sprite'
import { useEditAccess } from './edit-access'
import { describeDiagnostic } from './labels'
import { AcceptorDetails, AcceptorTable } from './AcceptorTable'
import { AcceptorHelp, ProgramHelp, ruleHelpOf } from './ProgramHelp'
import { SelectionDetails } from './SelectionDetails'
import { TransitionTable, type ActiveMarks } from './TransitionTable'
import '../styles/acceptor.css'

export const VIEW_TEXT = {
  sensors: 'acceptor.views.sensors',
  symbols: 'acceptor.views.symbols',
  short: 'acceptor.views.short',
} as const satisfies Record<RuleView, MessageKey>

const INVITE_TEXT = {
  sensors: 'acceptor.views.invite.sensors',
  symbols: 'acceptor.views.invite.symbols',
  short: 'acceptor.views.invite.short',
} as const satisfies Record<RuleView, MessageKey>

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
   * The views of acceptor rules this place offers (PD-076): on the learning path they are introduced
   * one by one (`ruleViewsAt`), elsewhere all three.
   */
  readonly views?: readonly RuleView[]
  /**
   * „Mitlaufen“ (PD-085): the arrows lit as a hint, and a tap on a state that ticks it in the open
   * column of the table.
   */
  readonly follow?: { readonly hintIds: readonly string[]; readonly pick: (stateId: string) => void }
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
  views = RULE_VIEWS,
  follow,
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
  const noRule = useSimulation(simulation, (s) => s.run?.snapshot.haltReason === 'noRule')
  const run = useSimulation(simulation, (s) => s.run)
  const runs = useMemo(() => (run === undefined ? undefined : runMarks(run)), [run])
  const choose = useCallback(
    (id: string) => {
      simulation.getState().choose(id)
    },
    [simulation],
  )
  const acceptor = useProgramEditor(store, (s) => s.acceptor)
  const access = useEditAccess(store, automaton)
  const editable = !access.readOnly
  const viewState = useRuleViews((s) => s)
  const shown = shownViews(viewState, views)
  const invitationTitle = useId()
  const view_ = acceptor === undefined ? undefined : acceptorView(acceptor, shown.current)
  const pandaSprite = usePandaSprite()
  const active: ActiveMarks = {
    stateId: activeStateId,
    transitionId: failedTransitionId ?? activeTransitionId,
    failed:
      failedTransitionId === undefined || failedActionIndex === undefined
        ? undefined
        : { transitionId: failedTransitionId, actionIndex: failedActionIndex },
    symbol: WORD_SYMBOLS.find((x) => x === readSymbol),
    endOfWord,
    noRule,
    runs,
    choose,
    ...(follow === undefined ? {} : { hintIds: follow.hintIds, pick: follow.pick }),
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
        {acceptor !== undefined && view === 'table' && shown.views.length > 1 && (
          <div
            className="rules-layout"
            role="group"
            aria-label={t('acceptor.views.label')}
            data-guide="ruleViews"
          >
            <span className="rules-layout-label" aria-hidden="true">
              {t('acceptor.views.label')}
            </span>
            {shown.views.map((v) => (
              <button
                key={v}
                type="button"
                className={`segment${shown.current === v ? ' is-current' : ''}`}
                aria-pressed={shown.current === v}
                onClick={() => {
                  ruleViews().getState().choose(v)
                }}
              >
                {t(VIEW_TEXT[v])}
                {shown.fresh.includes(v) && (
                  <span className="badge new-badge">{t('acceptor.views.new')}</span>
                )}
              </button>
            ))}
            {/* Hiding is reversible only in the settings (PD-076); with one view left the switch goes. */}
            <details className="rules-layout-menu">
              <summary aria-label={t('acceptor.views.more')} title={t('acceptor.views.more')}>
                <Icon name="more" />
              </summary>
              <div className="rules-layout-menu-body">
                <button
                  type="button"
                  className="tool-button"
                  onClick={(e) => {
                    e.currentTarget.closest('details')?.removeAttribute('open')
                    ruleViews().getState().hide(shown.current)
                  }}
                >
                  {t('acceptor.views.hide', { view: t(VIEW_TEXT[shown.current]) })}
                </button>
                <p className="muted">{t('acceptor.views.hideNote')}</p>
              </div>
            </details>
          </div>
        )}
      </div>
      {/* The invitation is shared by all panes: an example (or a given automaton) does not repeat it. */}
      {acceptor !== undefined && view === 'table' && !example && shown.invitation !== undefined && (
        <aside className="view-invitation" aria-labelledby={invitationTitle}>
          <img src={pandaSprite('panda-south-happy')} alt="" width="56" height="56" />
          <div className="view-invitation-text">
            <p>
              <strong id={invitationTitle}>
                {t('acceptor.views.inviteTitle', { view: t(VIEW_TEXT[shown.invitation]) })}
              </strong>{' '}
              {t(INVITE_TEXT[shown.invitation])}
            </p>
            <p className="view-invitation-actions">
              <button
                type="button"
                className="tool-button primary"
                onClick={() => {
                  if (shown.invitation !== undefined) ruleViews().getState().choose(shown.invitation)
                }}
              >
                {t('acceptor.views.tryIt')}
              </button>
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  if (shown.invitation !== undefined) ruleViews().getState().postpone(shown.invitation)
                }}
              >
                {t('acceptor.views.later')}
              </button>
            </p>
          </div>
        </aside>
      )}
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
        <AcceptorTable store={store} automaton={automaton} context={acceptor} view={view_} active={active} />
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
          trap={ruleHelpOf(acceptor)}
          openAtStart={helpAtStart && automaton.transitions.length === 0}
        />
      )}
    </div>
  )
}
