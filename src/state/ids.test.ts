// Random ids also outside secure contexts (plain http in the local network).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { randomId } from '../platform/ids'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => {
  vi.restoreAllMocks()
})

describe('randomId', () => {
  it('uses crypto.randomUUID where it exists', () => {
    expect(randomId()).toMatch(UUID_V4)
  })

  it('builds a version 4 UUID from getRandomValues without randomUUID (insecure context)', () => {
    vi.spyOn(globalThis, 'crypto', 'get').mockReturnValue({
      getRandomValues: <T extends ArrayBufferView>(array: T): T => {
        new Uint8Array(array.buffer).fill(0xff)
        return array
      },
    } as unknown as Crypto)
    expect(randomId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
  })
})
