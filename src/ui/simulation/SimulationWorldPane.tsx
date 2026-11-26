// The world as the simulation sees it: the running snapshot (animated), otherwise the practice copy
// of direct control, otherwise a read-only base world (e.g. the selected test world of a level).
import { useState } from 'react'
import { readWord } from '../../core/acceptor'
import type { Cell, World, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { SPEED_INTERVAL, simulationTrail } from '../../state/simulation'
import { Icon } from '../icons'
import { WorldDescription } from '../world-editor/WorldDescription'
import { WorldView } from '../world-editor/WorldView'
import { WordBar } from './WordBar'
import '../styles/acceptor.css'

interface Props {
  readonly simulation: SimulationStoreApi
  /** Shown read-only while neither a run nor a practice copy exists. */
  readonly baseWorld?: World
  readonly heading?: string
  /** Level stage: heading only for screen readers, object list folded away below the world. */
  readonly compact?: boolean
  /** Object list folded away below the world (narrow debugger view, ADR-038). */
  readonly foldDetails?: boolean
  /** Acceptors (PD-012): the word bar above the bed, with the names of the states. */
  readonly acceptor?: {
    readonly alphabet: readonly WordSymbol[]
    readonly stateName: (id: string) => string
  }
  /** „Was passiert?“ (ADR-098): a tap, a click or Enter on a cell picks it as the answer. */
  readonly pick?: { readonly cell: Cell | undefined; readonly onPick: (cell: Cell) => void }
}

export function SimulationWorldPane({
  simulation,
  baseWorld,
  heading,
  compact = false,
  foldDetails = compact,
  acceptor,
  pick,
}: Props) {
  const snapshot = useSimulation(simulation, (s) => s.run?.snapshot)
  const practice = useSimulation(simulation, (s) => s.practice)
  const animation = useSimulation(simulation, (s) => s.animation)
  const speed = useSimulation(simulation, (s) => s.speed)
  const trail = useSimulation(simulation, simulationTrail)
  const practiceFailed = useSimulation(simulation, (s) => s.practiceError !== undefined)
  const [ownCursor, setCursor] = useState<Cell>({ x: 0, y: 0 })
  const cursor = pick?.cell ?? ownCursor
  const world = snapshot?.world ?? practice ?? baseWorld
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
    <section className="world-editor simulation-world" aria-labelledby="simulation-world-heading">
      <h2 id="simulation-world-heading" className={compact ? 'visually-hidden' : undefined}>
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
        />
      )}
      <div className="world-editor-body">
        <WorldView
          world={world}
          gridVisible
          cursor={{ x: Math.min(cursor.x, world.width - 1), y: Math.min(cursor.y, world.height - 1) }}
          label={t('simulation.worldLabel', { width: world.width, height: world.height })}
          onCursorChange={setCursor}
          {...(pick === undefined
            ? {}
            : {
                editing: {
                  panTool: false,
                  apply: (cell: Cell) => {
                    setCursor(cell)
                    pick.onPick(cell)
                  },
                },
              })}
          animation={currentAnimation}
          animationMs={Math.round(SPEED_INTERVAL[speed] * 0.8)}
          celebrate={snapshot?.status === 'haltedNormally' ? `halt-${String(snapshot.step)}` : undefined}
          trail={trail}
          emote={
            snapshot?.status === 'error' || (snapshot === undefined && practiceFailed)
              ? 'bump'
              : snapshot?.status === 'stepLimitExceeded'
                ? 'sleep'
                : undefined
          }
        />
        {foldDetails ? (
          <details className="world-details">
            <summary>{t('level.worldDetails')}</summary>
            <WorldDescription world={world} />
          </details>
        ) : (
          <aside className="world-side">
            <WorldDescription world={world} />
          </aside>
        )}
      </div>
    </section>
  )
}
