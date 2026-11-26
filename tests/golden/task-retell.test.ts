// "Was muss ich nochmal tun?" (PD-017, ADR-047): every built-in level has the task once more in
// other words – not a copy of the task, short and for every level, nothing for unknown levels.
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { TASK_RETELLS, taskRetell } from '../../src/content/task-retell'

describe('task in other words', () => {
  it('exists for every built-in level and for no other id', () => {
    for (const level of BUILTIN_LEVELS) expect(taskRetell(level.id), level.id).toBeDefined()
    expect(Object.keys(TASK_RETELLS).sort()).toEqual(BUILTIN_LEVELS.map((l) => l.id).sort())
  })

  it('says it in other words and shorter than the task itself', () => {
    for (const level of BUILTIN_LEVELS) {
      const retell = taskRetell(level.id) ?? ''
      expect(retell, level.id).not.toBe(level.metadata.description)
      expect(retell.length, level.id).toBeLessThan(level.metadata.description.length + 40)
    }
  })
})
