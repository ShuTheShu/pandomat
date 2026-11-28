// Sprite files match their metadata (ADR-014 provenance, visual guidelines).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPRITE_FILES, SPRITE_METRICS, type SpriteId } from '../../src/render/sprites'

const svg = (id: SpriteId) => readFileSync(`src/assets/sprites/${SPRITE_FILES[id]}.svg`, 'utf8')

describe('sprite files', () => {
  it.each(Object.keys(SPRITE_FILES) as SpriteId[])('%s has the documented aspect and a title', (id) => {
    const source = svg(id)
    const viewBox = /viewBox="([\d.\s-]+)"/.exec(source)?.[1]?.trim().split(/\s+/).map(Number)
    expect(viewBox).toHaveLength(4)
    const [, , w = 0, h = 0] = viewBox ?? []
    expect(h / w).toBeCloseTo(SPRITE_METRICS[id].aspect, 6)
    expect(source).toMatch(/<title>[^<]+<\/title>/)
    // No external references, scripts or embedded raster images.
    expect(source).not.toMatch(/<script|<image|xlink:href="http|href="http/)
  })

  it('all panda directions and poses share one viewBox (no size jumps while animating)', () => {
    const ids = (Object.keys(SPRITE_FILES) as SpriteId[]).filter((id) => id.startsWith('panda-'))
    expect(ids).toHaveLength(18)
    const boxes = ids.map((id) => /viewBox="([^"]+)"/.exec(svg(id))?.[1])
    expect(new Set(boxes).size).toBe(1)
  })

  it('only the south view shows eyes (AGENTS.md: "Süden mit Augen")', () => {
    // Eyes are drawn as white circles with a dark pupil; north views have no face at all.
    for (const pose of ['', '-stepA', '-stepB', '-bend', '-happy']) {
      const north = readFileSync(`src/assets/sprites/panda-north${pose}.svg`, 'utf8')
      expect(north).not.toMatch(/fill="#ffffff"/)
    }
    expect(svg('panda-south')).toMatch(/fill="#ffffff"/)
  })

  it('every production sprite is listed with provenance in the asset manifest', () => {
    const manifest = JSON.parse(readFileSync('assets-manifest.json', 'utf8')) as {
      assets: { path: string; role: string }[]
    }
    const production = manifest.assets.filter((a) => a.role === 'production').map((a) => a.path)
    for (const file of Object.values(SPRITE_FILES))
      expect(production).toContain(`src/assets/sprites/${file}.svg`)
  })
})
