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
