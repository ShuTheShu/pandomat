import { describe, expect, it } from 'vitest'
import { validateWorld } from '../core/world'
import { layoutWorld } from '../render/layout'
import { BONSAI_SPRITES, ROCK_SPRITES } from '../render/sprites'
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

  it('the shapes fixture shows every rock and every bonsai shape (PD-067)', () => {
    const shown = new Set(layoutWorld(RENDER_LAB_CASES.shapes!, 64).map((p) => p.sprite))
    for (const id of [...ROCK_SPRITES, ...BONSAI_SPRITES]) expect(shown.has(id), id).toBe(true)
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
