// The sensors (game-semantics §3, PD-012). All read the same snapshot before any action.
import type { SensorId, SensorValue, SensorValues, World } from './types'
import { containsCell, neighbor, sameCell, turnLeft, turnRight } from './world'

/** Possible answers per sensor, in a fixed order (coverage, tables, condition selects). */
export const SENSOR_DOMAINS = {
  rockFront: [true, false],
  rockLeft: [true, false],
  rockRight: [true, false],
  bonsaiFront: [true, false],
  onBlossom: [true, false],
  blossomKind: ['none', 'pink', 'white'],
} as const satisfies Readonly<Record<SensorId, readonly SensorValue[]>>

export function sensorDomain(sensor: SensorId): readonly SensorValue[] {
  return SENSOR_DOMAINS[sensor]
}

/**
 * Sensors a state never selects together: "Auf Bambus" (`onBlossom`) and "Bambus?" (`blossomKind`)
 * ask the same question, one with two and one with three answers (owner decision 2026-11-26).
 * Without this rule a state could select all six sensors, and coverage would count impossible
 * combinations such as "no blossom, but a white one".
 */
const EXCLUSIVE_SENSORS: Readonly<Partial<Record<SensorId, SensorId>>> = {
  onBlossom: 'blossomKind',
  blossomKind: 'onBlossom',
}

/** The sensor that may not be selected together with `sensor`, if any. */
export function exclusiveSensorOf(sensor: SensorId): SensorId | undefined {
  return EXCLUSIVE_SENSORS[sensor]
}

/** True if a selection contains a pair of mutually exclusive sensors. */
export function hasExclusiveSensors(selected: readonly SensorId[]): boolean {
  return selected.some((s) => {
    const other = exclusiveSensorOf(s)
    return other !== undefined && selected.includes(other)
  })
}

export function readSensor(world: World, sensor: SensorId): SensorValue {
  const { panda } = world
  switch (sensor) {
    case 'rockFront':
      return containsCell(world.rocks, neighbor(world, panda, panda.direction))
    case 'rockLeft':
      return containsCell(world.rocks, neighbor(world, panda, turnLeft(panda.direction)))
    case 'rockRight':
      return containsCell(world.rocks, neighbor(world, panda, turnRight(panda.direction)))
    case 'bonsaiFront':
      return containsCell(world.bonsais, neighbor(world, panda, panda.direction))
    case 'onBlossom':
      return containsCell(world.blossoms, panda)
    case 'blossomKind': {
      const blossom = world.blossoms.find((b) => sameCell(b, panda))
      return blossom === undefined ? 'none' : (blossom.kind ?? 'pink')
    }
  }
}

/** Reads each listed sensor exactly once. */
export function readSensors(world: World, sensors: readonly SensorId[]): SensorValues {
  const values: Partial<Record<SensorId, SensorValue>> = {}
  for (const sensor of sensors) values[sensor] = readSensor(world, sensor)
  return values
}
