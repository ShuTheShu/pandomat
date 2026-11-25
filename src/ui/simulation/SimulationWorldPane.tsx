// The world as the simulation sees it: the current immutable snapshot, animated step by step.
import { useState } from 'react'
import type { Cell } from '../../core/types'
import { t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { SPEED_INTERVAL } from '../../state/simulation'
import { Icon } from '../icons'
import { WorldDescription } from '../world-editor/WorldDescription'
import { WorldView } from '../world-editor/WorldView'

export function SimulationWorldPane({ simulation }: { readonly simulation: SimulationStoreApi }) {
  const snapshot = useSimulation(simulation, (s) => s.run?.snapshot)
  const animation = useSimulation(simulation, (s) => s.animation)
  const speed = useSimulation(simulation, (s) => s.speed)
  const [cursor, setCursor] = useState<Cell>({ x: 0, y: 0 })
  if (snapshot === undefined) return null
  const world = snapshot.world
  const currentAnimation = animation?.step === snapshot.step ? animation : undefined
  return (
    <section className="world-editor simulation-world" aria-labelledby="simulation-world-heading">
      <h2 id="simulation-world-heading">{t('sandbox.view.world')}</h2>
      <div className="notice simulation-banner" role="status">
        <p>{t('simulation.banner')}</p>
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
      <div className="world-editor-body">
        <WorldView
          world={world}
          gridVisible
          cursor={{ x: Math.min(cursor.x, world.width - 1), y: Math.min(cursor.y, world.height - 1) }}
          label={t('simulation.worldLabel', { width: world.width, height: world.height })}
          onCursorChange={setCursor}
          animation={currentAnimation}
          animationMs={Math.round(SPEED_INTERVAL[speed] * 0.8)}
        />
        <aside className="world-side">
          <WorldDescription world={world} />
        </aside>
      </div>
    </section>
  )
}
