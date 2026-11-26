// „Sensoren in diesem Level“ (PD-037, ADR-105): a program level may withhold sensors, so that a
// task cannot be solved with a sensor of an earlier one. An unchecked sensor is not offered.
import { setAllowedSensors, type LevelEdit } from '../../core/level-commands'
import { SENSORS, type Level } from '../../core/types'
import { t } from '../../i18n'
import { sensorLabel } from '../program/labels'

export function AllowedSensorsField({
  level,
  edit,
}: {
  level: Level
  edit: (fn: (level: Level) => LevelEdit) => void
}) {
  const allowed = level.allowedSensors ?? SENSORS
  return (
    <fieldset className="field check-group">
      <legend>{t('levelEditor.allowedSensors')}</legend>
      {SENSORS.map((sensor) => (
        <label key={sensor} className="check-chip">
          <input
            type="checkbox"
            checked={allowed.includes(sensor)}
            onChange={(e) => {
              const next = e.target.checked ? [...allowed, sensor] : allowed.filter((s) => s !== sensor)
              edit((l) => setAllowedSensors(l, next))
            }}
          />
          <span>{sensorLabel(sensor)}</span>
        </label>
      ))}
    </fieldset>
  )
}
