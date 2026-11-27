import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DIAGNOSTIC_CODES } from '../../src/core/diagnostics'
import { allMessageKeys } from '../../src/i18n'
import { listSourceFiles } from '../support/source-files'

describe('i18n completeness (ADR-023)', () => {
  it('every dictionary entry is referenced as a literal key in src', () => {
    const sources = listSourceFiles('src')
      // The dictionaries themselves do not count; `src/i18n/index.ts` does (it names „runError.at“).
      .filter((file) => !file.startsWith(join('src', 'i18n', 'locales')) && !file.endsWith('.test.ts'))
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n')
    const unused = allMessageKeys()
      .filter((key) => !key.startsWith('diagnostic.'))
      .map((key) => key.replace(/_(one|other)$/, ''))
      .filter((key) => !sources.includes(`'${key}'`) && !sources.includes(`"${key}"`))
    expect([...new Set(unused)]).toEqual([])
  })

  it('diagnostic texts exist exactly for the catalogued codes, each with title and detail', () => {
    const diagnosticKeys = allMessageKeys().filter((key) => key.startsWith('diagnostic.'))
    const expected = DIAGNOSTIC_CODES.flatMap((code) => [
      `diagnostic.${code}.title`,
      `diagnostic.${code}.detail`,
    ])
    expect([...diagnosticKeys].sort()).toEqual([...expected].sort())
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
