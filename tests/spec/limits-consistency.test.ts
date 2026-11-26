// PD-007: core limits and the normative JSON schemas must agree.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ID_PATTERN, LIMITS, STOP_STATE_ID } from '../../src/core/limits'

type Json = Record<string, unknown>
const schema = (name: string): Json => JSON.parse(readFileSync(`fixtures/schemas/${name}`, 'utf8')) as Json

function at(node: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => (current as Json | undefined)?.[key], node)
}

describe('PD-007 limits match fixtures/schemas', () => {
  const common = schema('common-v1.schema.json')
  const world = schema('world-v1.schema.json')
  const automaton = schema('automaton-v1.schema.json')
  const level = schema('level-v1.schema.json')
  const pack = schema('pack-v1.schema.json')
  const backup = schema('backup-v1.schema.json')

  it.each([
    [world, 'properties.width.minimum', LIMITS.worldMinSize],
    [world, 'properties.width.maximum', LIMITS.worldMaxSize],
    [world, 'properties.height.maximum', LIMITS.worldMaxSize],
    [common, '$defs.coordinate.maximum', LIMITS.worldMaxSize - 1],
    [world, 'properties.decoration.maxItems', LIMITS.decorationMax],
    [automaton, 'properties.states.maxItems', LIMITS.statesMax],
    [automaton, 'properties.states.items.properties.name.maxLength', LIMITS.stateNameMaxLength],
    [automaton, 'properties.transitions.maxItems', LIMITS.statesMax * LIMITS.transitionsPerStateMax],
    [
      automaton,
      'properties.transitions.items.properties.actions.maxItems',
      LIMITS.actionsPerTransitionFileMax,
    ],
    [level, 'properties.testCases.maxItems', LIMITS.testCasesMax],
    [level, 'properties.acceptor.properties.words.maxItems', LIMITS.wordsMax],
    [common, '$defs.word.maxItems', LIMITS.wordLengthMax],
    [level, 'properties.metadata.properties.languageNotation.maxLength', LIMITS.languageNotationMaxLength],
    [level, 'properties.testCases.items.properties.maxSteps.minimum', LIMITS.maxStepsMin],
    [level, 'properties.testCases.items.properties.maxSteps.maximum', LIMITS.maxStepsMax],
    [level, 'properties.hints.maxItems', LIMITS.hintsMax],
    [level, 'properties.hints.items.maxLength', LIMITS.hintMaxLength],
    [common, '$defs.title.maxLength', LIMITS.titleMaxLength],
    [level, 'properties.metadata.properties.description.maxLength', LIMITS.descriptionMaxLength],
    [level, 'properties.metadata.properties.tags.maxItems', LIMITS.tagsMax],
    [level, 'properties.metadata.properties.tags.items.maxLength', LIMITS.tagMaxLength],
    [pack, 'properties.levels.maxItems', LIMITS.levelsPerPackMax],
    [backup, 'properties.projects.maxItems', LIMITS.backupProjectsMax],
    [backup, 'properties.customLevels.maxItems', LIMITS.backupCustomLevelsMax],
    [backup, 'properties.progress.maxItems', LIMITS.backupProgressMax],
  ] as const)('%#: schema %s equals core limit', (doc, path, expected) => {
    expect(at(doc, path)).toBe(expected)
  })

  it('uses the same id pattern and reserves STOP', () => {
    expect(at(common, '$defs.id.pattern')).toBe(ID_PATTERN.source)
    expect(at(common, '$defs.stateId.allOf')).toContainEqual({ not: { const: STOP_STATE_ID } })
    expect(ID_PATTERN.test('custom-3f2b1c9e-7a7d-4c1e-9f0a-2b6f9f1d2e3a')).toBe(true)
    expect(ID_PATTERN.test('-leading-dash')).toBe(false)
  })

  it('rejects names of Object.prototype, which would shadow inherited members in id-keyed records', () => {
    for (const name of Object.getOwnPropertyNames(Object.prototype)) {
      expect(ID_PATTERN.test(name), name).toBe(false)
    }
    expect(ID_PATTERN.test('constructor-2')).toBe(true)
    expect(ID_PATTERN.test('Constructor')).toBe(true)
  })

  it('keeps editor defaults within the allowed step range', () => {
    for (const value of [LIMITS.defaultTestCaseMaxSteps, LIMITS.defaultSandboxMaxSteps]) {
      expect(value).toBeGreaterThanOrEqual(LIMITS.maxStepsMin)
      expect(value).toBeLessThanOrEqual(LIMITS.maxStepsMax)
    }
  })
})
