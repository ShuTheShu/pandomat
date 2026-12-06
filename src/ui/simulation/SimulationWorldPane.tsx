// The world as the simulation sees it: the running snapshot (animated), otherwise the practice copy
// of direct control, otherwise a read-only base world (e.g. the selected test world of a level).
import { useId, useState } from 'react'
import { BED_ROW, readWord } from '../../core/acceptor'
import type { Diagnostic } from '../../core/diagnostics'
import type { Cell, World, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { actionAnimationMs, simulationTrail } from '../../state/simulation'
import { Icon } from '../icons'
import { describePickCell } from '../world-editor/describe'
import { WorldDescription } from '../world-editor/WorldDescription'
import { WorldView } from '../world-editor/WorldView'
import { stateLineText } from './run-texts'
import { WordBar } from './WordBar'
import '../styles/acceptor.css'

interface Props {
  readonly simulation: SimulationStoreApi
  /** Shown read-only while neither a run nor a practice copy exists. */
  readonly baseWorld?: World
  readonly heading?: string
  /** Level stage: heading and object list only for screen readers. */
  readonly compact?: boolean
  /** Object list only for screen readers (narrow debugger view, ADR-038; tester feedback #2). */
  readonly foldDetails?: boolean
  /** Acceptors (PD-012): the word bar above the bed, with the names of the states. */
  readonly acceptor?: {
    readonly alphabet: readonly WordSymbol[]
    readonly stateName: (id: string) => string
  }
  /**
   * „Was passiert?“ (ADR-098, ADR-104): a tap, a click or Enter on a cell picks it as the answer;
   * the chosen cell stays marked. `label` names the question the pick answers.
   */
  readonly pick?: {
    readonly cell: Cell | undefined
    readonly label: string
    readonly onPick: (cell: Cell) => void
  }
  /**
   * How the panda takes a normal halt (PD-056): `happy` jumps for joy (the default, e.g. in the
   * sandbox), `sad` hangs its head (a level's goal was missed), `wait` shows neither while the
   * result is not known yet.
   */
  readonly haltMood?: 'happy' | 'sad' | 'wait'
}

/** The cell a failed action ran into (rock, bonsai, missing or present bamboo), if the error names one. */
function blockedCell(d: Diagnostic | undefined): Cell | undefined {
  if (d?.params.transitionId === undefined) return undefined
  const { x, y } = d.params
  return typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined
}

export function SimulationWorldPane({
  simulation,
  baseWorld,
  heading,
  compact = false,
  foldDetails = compact,
  acceptor,
  pick,
  haltMood = 'happy',
}: Props) {
  // Several worlds on one page (the examples of an introduction): each heading needs its own id.
  const headingId = useId()
  const run = useSimulation(simulation, (s) => s.run)
  const snapshot = run?.snapshot
  const practice = useSimulation(simulation, (s) => s.practice)
  const animation = useSimulation(simulation, (s) => s.animation)
  const speed = useSimulation(simulation, (s) => s.speed)
  const trail = useSimulation(simulation, simulationTrail)
  const practiceFailed = useSimulation(simulation, (s) => s.practiceError !== undefined)
  // The keyboard cursor starts on the chosen cell; arrow keys move it freely from there.
  const [cursor, setCursor] = useState<Cell>(pick?.cell ?? { x: 0, y: 0 })
  // A failed step (PD-049) shows the panda where it got stuck, not back at the start of the step.
  const world = snapshot?.failedStep?.world ?? snapshot?.world ?? practice ?? baseWorld
  const blocked = blockedCell(snapshot?.diagnostic)
  if (world === undefined) return null
  const word = acceptor === undefined || baseWorld === undefined ? undefined : readWord(baseWorld)
  const currentAnimation =
    snapshot !== undefined
      ? animation?.step === snapshot.step
        ? animation
        : undefined
      : practice !== undefined && animation?.step === -1
        ? animation
        : undefined
  const banner =
    snapshot !== undefined
      ? t('simulation.banner')
      : practice !== undefined
        ? t('simulation.practiceBanner')
        : undefined
  return (
    <section className="world-editor simulation-world" aria-labelledby={headingId}>
      <h2 id={headingId} className={compact ? 'visually-hidden' : undefined}>
        {heading ?? t('sandbox.view.world')}
      </h2>
      {banner !== undefined && !compact && (
        <div className="notice simulation-banner" role="status">
          <p>{banner}</p>
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              simulation.getState().reset()
            }}
          >
            <Icon name="reset" />
            <span>{t('simulation.reset')}</span>
          </button>
        </div>
      )}
      {acceptor !== undefined && word !== undefined && (
        <WordBar
          word={word}
          alphabet={acceptor.alphabet}
          read={world.panda.x}
          stateName={snapshot === undefined ? undefined : acceptor.stateName(snapshot.stateId)}
          stateLine={run === undefined ? undefined : stateLineText(run)}
        />
      )}
      <div className="world-editor-body">
        <WorldView
          world={world}
          // A bed shows its symbols as soil beds (PD-072); grid lines would only blur them.
          gridVisible={word === undefined}
          bed={word === undefined ? undefined : { row: BED_ROW, symbols: word.length }}
          cursor={{ x: Math.min(cursor.x, world.width - 1), y: Math.min(cursor.y, world.height - 1) }}
          label={
            pick === undefined
              ? t('simulation.worldLabel', { width: world.width, height: world.height })
              : pick.label
          }
          onCursorChange={setCursor}
          {...(pick === undefined
            ? blocked === undefined
              ? {}
              : { mark: blocked }
            : {
                mark: pick.cell,
                describe: (w: World, cell: Cell) => describePickCell(w, cell, pick.cell),
                editing: {
                  panTool: false,
                  apply: (cell: Cell) => {
                    setCursor(cell)
                    pick.onPick(cell)
                  },
                },
              })}
          animation={currentAnimation}
          animationMs={actionAnimationMs(speed)}
          celebrate={
            snapshot?.status === 'haltedNormally' && haltMood === 'happy'
              ? `halt-${String(snapshot.step)}`
              : undefined
          }
          trail={trail}
          emote={
            snapshot?.status === 'error' || (snapshot === undefined && practiceFailed)
              ? 'bump'
              : snapshot?.status === 'stepLimitExceeded'
                ? 'sleep'
                : snapshot?.status === 'haltedNormally' && haltMood === 'sad'
                  ? 'sad'
                  : undefined
          }
        />
        {foldDetails ? (
          // Only for screen readers (tester feedback 2026-11-27, #2): children opened the list by
          // accident below the garden and were confused by it. PD-010 needs the text alternative.
          <div className="world-details visually-hidden">
            <WorldDescription world={world} />
          </div>
        ) : (
          <aside className="world-side">
            <WorldDescription world={world} />
          </aside>
        )}
      </div>
    </section>
  )
}
