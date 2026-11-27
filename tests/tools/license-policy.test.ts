// ADR-027 negative tests: forbidden or unknown licenses must be reported.
import { describe, expect, it } from 'vitest'
import {
  DEV_ALLOWED,
  SHIPPED_ALLOWED,
  findViolations,
  licenseAllowed,
  parseExceptions,
} from '../../tools/license-policy.mjs'

const pkg = (name: string, license: string, scope: 'shipped' | 'development') => ({
  name,
  version: '1.0.0',
  license,
  scope,
})

describe('ADR-027 license policy', () => {
  it('evaluates SPDX OR/AND expressions', () => {
    expect(licenseAllowed('(MIT OR CC0-1.0)', SHIPPED_ALLOWED)).toBe(true)
    expect(licenseAllowed('MIT AND GPL-3.0-only', SHIPPED_ALLOWED)).toBe(false)
    expect(licenseAllowed('(GPL-2.0-only OR MIT)', SHIPPED_ALLOWED)).toBe(true)
  })

  it('rejects copyleft, unknown and dev-only licenses in shipped packages', () => {
    const violations = findViolations([
      pkg('ok', 'MIT', 'shipped'),
      pkg('gpl', 'GPL-3.0-only', 'shipped'),
      pkg('unknown', 'UNKNOWN', 'shipped'),
      pkg('mpl-shipped', 'MPL-2.0', 'shipped'),
      pkg('mpl-dev', 'MPL-2.0', 'development'),
      pkg('nc-dev', 'CC-BY-NC-4.0', 'development'),
    ])
    expect(violations.map((v) => v.name)).toEqual(['gpl', 'unknown', 'mpl-shipped', 'nc-dev'])
    expect(DEV_ALLOWED.has('MPL-2.0')).toBe(true)
    expect(SHIPPED_ALLOWED.has('MPL-2.0')).toBe(false)
    // The bundled display font (ADR-111).
    expect(SHIPPED_ALLOWED.has('OFL-1.1')).toBe(true)
  })

  it('honours documented exceptions by exact name and version', () => {
    const md = [
      '| Paket | Version | Lizenz |',
      '|---|---|---|',
      '| `gpl` | `1.0.0` | GPL-3.0-only |',
      '| – | – | – |',
    ].join('\n')
    const exceptions = parseExceptions(md)
    expect([...exceptions]).toEqual(['gpl@1.0.0'])
    expect(findViolations([pkg('gpl', 'GPL-3.0-only', 'shipped')], exceptions)).toEqual([])
  })
})
