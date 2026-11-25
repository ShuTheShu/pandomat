// Playback speed (PD-006); one setting per simulation, adjustable while a run plays.
import { useId } from 'react'
import { t, type MessageKey } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { SPEEDS, type Speed } from '../../state/simulation'

const SPEED_LABELS = {
  slow: 'simulation.speeds.slow',
  normal: 'simulation.speeds.normal',
  fast: 'simulation.speeds.fast',
  veryFast: 'simulation.speeds.veryFast',
  max: 'simulation.speeds.max',
} as const satisfies Record<Speed, MessageKey>

export function SpeedSelect({ simulation }: { readonly simulation: SimulationStoreApi }) {
  const speed = useSimulation(simulation, (s) => s.speed)
  const id = useId()
  return (
    <span className="speed-select">
      <label htmlFor={id}>{t('simulation.speed')}</label>
      <select
        id={id}
        value={speed}
        onChange={(e) => {
          const next = SPEEDS.find((x) => x === e.target.value)
          if (next !== undefined) simulation.getState().setSpeed(next)
        }}
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {t(SPEED_LABELS[s])}
          </option>
        ))}
      </select>
    </span>
  )
}
