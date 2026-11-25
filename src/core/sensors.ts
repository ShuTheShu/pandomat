// The five boolean sensors (game-semantics §3). All read the same snapshot before any action.
import type { SensorId, SensorValues, World } from './types'
import { containsCell, neighbor, turnLeft, turnRight } from './world'

export function readSensor(world: World, sensor: SensorId): boolean {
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
  }
}

/** Reads each listed sensor exactly once. */
export function readSensors(world: World, sensors: readonly SensorId[]): SensorValues {
  const values: Partial<Record<SensorId, boolean>> = {}
  for (const sensor of sensors) values[sensor] = readSensor(world, sensor)
  return values
}
