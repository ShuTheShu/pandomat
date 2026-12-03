import { describe, expect, it } from 'vitest'
import { DEFAULT_GARDEN_STYLE, parseGardenStyle } from './garden-style'

describe('garden style (PD-068)', () => {
  it('defaults to varied rocks, one bonsai shape, some decoration and mirrored bamboo', () => {
    expect(DEFAULT_GARDEN_STYLE).toEqual({ rocks: 3, bonsais: 1, decor: 3, mirrorBamboo: true })
    expect(parseGardenStyle(undefined)).toEqual(DEFAULT_GARDEN_STYLE)
  })

  it('reads a stored style', () => {
    const style = { rocks: 4, bonsais: 2, decor: 5, mirrorBamboo: false }
    expect(parseGardenStyle(JSON.stringify(style))).toEqual(style)
  })

  it('falls back part by part for damaged or unknown values', () => {
    expect(parseGardenStyle('not json')).toEqual(DEFAULT_GARDEN_STYLE)
    expect(parseGardenStyle('null')).toEqual(DEFAULT_GARDEN_STYLE)
    expect(parseGardenStyle('{"rocks":9,"bonsais":"4","decor":2,"mirrorBamboo":"yes"}')).toEqual({
      ...DEFAULT_GARDEN_STYLE,
      decor: 2,
    })
  })
})
