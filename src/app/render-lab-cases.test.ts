import { describe, expect, it } from 'vitest'
import { validateWorld } from '../core/world'
import { layoutWorld } from '../render/layout'
import { BONSAI_SPRITES, ROCK_SPRITES } from '../render/sprites'
import { dressPlacement, gardenSeed } from '../render/garden'
import { readWord } from '../core/acceptor'
import { RENDER_LAB_BEDS, SHAPES_STYLE } from './render-lab-cases'
import { RENDER_LAB_ANIMATIONS, RENDER_LAB_CASES } from './render-lab-cases'

describe('render lab fixtures', () => {
  it.each(Object.entries(RENDER_LAB_CASES))('%s is a valid world', (_name, world) => {
    expect(validateWorld(world)).toEqual([])
  })

  it('the bed fixtures are the beds of their words (PD-072)', () => {
    expect(RENDER_LAB_BEDS).toEqual({ 'bed-empty': 0, 'bed-bamboo-gap': 2 })
    expect(readWord(RENDER_LAB_CASES['bed-bamboo-gap']!)).toEqual(['pink', 'none'])
  })

  it('the large fixtures contain every object kind', () => {
    for (const name of ['world-8', 'world-12', 'world-20']) {
      const w = RENDER_LAB_CASES[name]!
      expect(w.rocks.length * w.bonsais.length * w.blossoms.length, name).toBeGreaterThan(0)
    }
  })

  it('the shapes fixture shows every rock and every bonsai shape in the most varied style (PD-068)', () => {
    const look = { style: SHAPES_STYLE, seed: gardenSeed('shapes') }
    const shown = new Set(
      layoutWorld(RENDER_LAB_CASES.shapes!, 64).map((p) => dressPlacement(p, look, 64).sprite),
    )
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
