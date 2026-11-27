// „Dein Panda“ (PD-042): every outfit has every panda sprite, with the box of the classic panda, so
// size, anchor and animation never depend on the outfit (visual guidelines).
import { describe, expect, it } from 'vitest'
import { spriteUrl } from './sprite-urls'
import { PANDA_OUTFITS } from '../core/outfits'
import { PANDA_IDS, spriteFileFor, type SpriteId } from './sprites'

const SOURCES = import.meta.glob<string>('../assets/sprites/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const svg = (file: string) => SOURCES[`../assets/sprites/${file}.svg`] ?? ''
const box = (text: string) => /<svg[^>]*viewBox="([^"]+)"/.exec(text)?.[1]

describe('panda outfits (PD-042)', () => {
  it('names the files of an outfit after the logical sprite id', () => {
    expect(spriteFileFor('panda-south', 'classic')).toBe('panda-south')
    expect(spriteFileFor('panda-south-happy', 'ninja')).toBe('panda-ninja-south-happy')
    expect(spriteFileFor('panda-east-stepA', 'karate')).toBe('panda-karate-east-stepA')
  })

  it('leaves the objects alone', () => {
    for (const id of ['blossom', 'blossom-white', 'rock', 'bonsai'] as const satisfies readonly SpriteId[]) {
      expect(spriteFileFor(id, 'ninja')).toBe(id)
      expect(spriteUrl(id, 'karate')).toBe(spriteUrl(id, 'classic'))
    }
  })

  it('has every view and pose in every outfit, in the box of the classic panda', () => {
    for (const outfit of PANDA_OUTFITS) {
      for (const id of PANDA_IDS) {
        const text = svg(spriteFileFor(id, outfit))
        expect(box(text), `${outfit} ${id}`).toBe(box(svg(id)))
        expect(spriteUrl(id, outfit)).toBeTruthy()
      }
    }
  })

  it('keeps the face and eyes in the south view of every outfit (AGENTS.md)', () => {
    for (const outfit of PANDA_OUTFITS) {
      const text = svg(spriteFileFor('panda-south', outfit))
      // The open eyes: white circles with a black pupil, as in the classic panda.
      expect(text, outfit).toContain('<circle cx="39.3" cy="43.3" r="2.7" fill="#2d2b31"/>')
      expect(text, outfit).toContain('<circle cx="60.7" cy="43.3" r="2.7" fill="#2d2b31"/>')
    }
  })
})
