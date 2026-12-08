// The debugger part for acceptors: the Lauf-Tabelle (every acceptor, PD-086) and, with several runs
// (PD-079, concept §2.2 and §4), the switch between „Selbst wählen“ and „Alle Läufe“, what the last
// step did and the choice of the next step. The engine decides; this only shows and passes the
// learner's choice on. With one run the toggle of the table sits in the debugger's control row
// (PD-092), so the dock needs no row of its own for it.
import { useEffect, useId, useState } from 'react'
import type { WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { isTerminal } from '../../state/simulation'
import { Icon } from '../icons'
import { choiceLabel, choiceQuestion, stepLogText } from './run-texts'
import { RunTable } from './RunTable'
import '../styles/runs.css'

interface Props {
  readonly simulation: SimulationStoreApi
  readonly alphabet: readonly WordSymbol[]
  /** „Was passiert?“ with `tryRuns`: the other view opens only after „Prüfen“ (PD-079). */
  readonly viewLocked?: boolean
  /** Several next states or jumps: the view switch and the choices; otherwise only the table. */
  readonly severalRuns?: boolean
  /** Whether the Lauf-Tabelle is open; the debugger keeps it, as its toggle may sit in the bar. */
  readonly tableOpen: boolean
  readonly onTableOpen: (open: boolean) => void
  /** The id of the table's container, for the toggle's `aria-controls`. */
  readonly tableId: string
}

interface ToggleProps {
  readonly open: boolean
  readonly onOpen: (open: boolean) => void
  readonly tableId: string
  readonly className?: string
}

/** „Lauf-Tabelle“: opens and closes the table of runs. */
export function RunTableToggle({ open, onOpen, tableId, className }: ToggleProps) {
  return (
    <button
      type="button"
      className={className === undefined ? 'tool-button' : `tool-button ${className}`}
      aria-expanded={open}
      aria-controls={tableId}
      data-guide="run-table"
      onClick={() => {
        onOpen(!open)
      }}
    >
      <Icon name={open ? 'arrowUp' : 'arrowDown'} />
      <span>{t('runs.table.toggle')}</span>
    </button>
  )
}

export function RunsControls({
  simulation,
  alphabet,
  viewLocked = false,
  severalRuns = true,
  tableOpen,
  onTableOpen,
  tableId,
}: Props) {
  const run = useSimulation(simulation, (s) => s.run)
  const tried = useSimulation(simulation, (s) => s.tried)
  // Reading `runView` makes the switch follow the learner's choice before a run exists.
  useSimulation(simulation, (s) => s.runView)
  const view = run?.config.runView ?? simulation.getState().startView()
  // „Ganzer Lauf“ (PD-086): the whole word at once instead of up to the current step.
  const [whole, setWhole] = useState(false)
  const lockedId = useId()
  const sim = () => simulation.getState()
  const choices = run === undefined || isTerminal(run.snapshot.status) ? undefined : run.snapshot.choices
  const log = run === undefined ? undefined : stepLogText(run)
  const discarded = useSimulation(simulation, (s) => s.discarded)
  // An open table keeps a run at step 0 to read from, also after switching the view or resetting.
  useEffect(() => {
    if (tableOpen && run === undefined && !discarded) simulation.getState().prepare()
  }, [tableOpen, run, discarded, simulation])
  return (
    // With one run and the table closed there is nothing to show: no empty row in the dock.
    <div className="runs-controls" hidden={!severalRuns && !tableOpen}>
      {severalRuns && (
        <div className="runs-bar">
          <div className="run-view-switch" role="group" aria-label={t('runs.view.label')}>
            {(['choose', 'all'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className="tool-button"
                aria-pressed={view === v}
                disabled={viewLocked && view !== v}
                {...(viewLocked && view !== v ? { 'aria-describedby': lockedId } : {})}
                data-guide={`run-view-${v}`}
                onClick={() => {
                  if (view !== v) sim().setRunView(v)
                }}
              >
                {t(v === 'choose' ? 'runs.view.choose' : 'runs.view.all')}
              </button>
            ))}
          </div>
          <RunTableToggle open={tableOpen} onOpen={onTableOpen} tableId={tableId} />
        </div>
      )}
      {viewLocked && (
        <p className="muted run-view-locked" id={lockedId}>
          {t(view === 'choose' ? 'runs.view.lockedChoose' : 'runs.view.lockedAll')}
        </p>
      )}
      {log !== undefined && (
        <p className="run-log" aria-live="polite">
          {log}
        </p>
      )}
      {run !== undefined && choices !== undefined && (
        <div className="run-choice" role="group" aria-label={t('runs.choice.label')} data-guide="choice">
          <p>
            <strong>{choiceQuestion(run, choices)}</strong>
          </p>
          <div className="run-choice-buttons">
            {choices.map((c) => {
              const id = c.kind === 'end' ? 'end' : c.transition.id
              return (
                <button
                  key={id}
                  type="button"
                  className="tool-button"
                  data-guide={`choice-${id}`}
                  onClick={() => {
                    sim().choose(id)
                  }}
                >
                  {choiceLabel(run.config.automaton, c)}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div id={tableId} hidden={!tableOpen}>
        {tableOpen && run !== undefined && (
          <RunTable
            run={run}
            tried={tried}
            alphabet={alphabet}
            whole={whole}
            onWhole={setWhole}
            onColumn={(column) => {
              sim().seek(column)
            }}
          />
        )}
      </div>
    </div>
  )
}
