import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allMessageKeys } from '../../src/i18n'
import { listSourceFiles } from '../support/source-files'

describe('i18n completeness (ADR-023)', () => {
  it('every dictionary entry is referenced as a literal key in src', () => {
    const sources = listSourceFiles('src')
      .filter((file) => !file.startsWith(join('src', 'i18n')))
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n')
    const unused = allMessageKeys()
      .map((key) => key.replace(/_(one|other)$/, ''))
      .filter((key) => !sources.includes(`'${key}'`))
    expect([...new Set(unused)]).toEqual([])
  })

  it('every plural message has an _other variant', () => {
    const keys = allMessageKeys()
    const missing = keys
      .filter((key) => key.endsWith('_one'))
      .map((key) => key.replace(/_one$/, '_other'))
      .filter((key) => !keys.includes(key))
    expect(missing).toEqual([])
  })
})
