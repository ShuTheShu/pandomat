import { describe, expect, it } from 'vitest'
import { validateWorld } from '../core/world'
import { RENDER_LAB_ANIMATIONS, RENDER_LAB_CASES } from './render-lab-cases'

describe('render lab fixtures', () => {
  it.each(Object.entries(RENDER_LAB_CASES))('%s is a valid world', (_name, world) => {
    expect(validateWorld(world)).toEqual([])
  })

  it('the large fixtures contain every object kind', () => {
    for (const name of ['world-8', 'world-12', 'world-20']) {
      const w = RENDER_LAB_CASES[name]!
      expect(w.rocks.length * w.bonsais.length * w.blossoms.length, name).toBeGreaterThan(0)
    }
  })
})

describe('render lab animation fixtures', () => {
  it.each(Object.entries(RENDER_LAB_ANIMATIONS))(
    '%s has valid worlds of equal size',
    (_name, { prev, next }) => {
      expect(validateWorld(prev)).toEqual([])
      expect(validateWorld(next)).toEqual([])
      expect([prev.width, prev.height]).toEqual([next.width, next.height])
    },
  )
})
