// Beds of acceptor levels (PD-012, concept §2.2): reading a word back from a world.
import { describe, expect, it } from 'vitest'
import { BED_ROW, readWord, wordsUpTo, wordWorld } from './acceptor'
import type { World } from './types'
import { createWorld } from './world-commands'

describe('readWord', () => {
  it('reads back every word up to length 3 from its generated bed', () => {
    for (const word of wordsUpTo(['none', 'pink', 'white'], 3))
      expect(readWord(wordWorld(word))).toEqual(word)
  })

  it('finds no word in a world that is not a bed', () => {
    const bed = wordWorld(['pink', 'none'])
    const rock = bed.rocks[0]!
    expect(readWord(createWorld(5, 3))).toBeUndefined()
    const twoRocks: World = { ...bed, rocks: [...bed.rocks, { x: 0, y: 0 }] }
    expect(readWord(twoRocks)).toBeUndefined()
    const taller: World = { ...bed, height: 4 }
    expect(readWord(taller)).toBeUndefined()
    const rockOffRow: World = { ...bed, rocks: [{ x: rock.x, y: BED_ROW + 1 }] }
    expect(readWord(rockOffRow)).toBeUndefined()
  })
})
