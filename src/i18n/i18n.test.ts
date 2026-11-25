import { describe, expect, it } from 'vitest'
import { formatNumber, t, tPlural } from './index'

describe('i18n (ADR-023)', () => {
  it('resolves keys and formats numbers in German', () => {
    expect(t('app.title')).toBe('Panda Garden')
    expect(formatNumber(1234567)).toBe('1.234.567')
  })

  it('selects German plural forms and interpolates count', () => {
    expect(tPlural('foundation.areaCount', 1)).toBe('1 Bereich ist geplant.')
    expect(tPlural('foundation.areaCount', 5)).toBe('5 Bereiche sind geplant.')
    expect(tPlural('foundation.areaCount', 0)).toBe('0 Bereiche sind geplant.')
    expect(tPlural('foundation.areaCount', 1000)).toBe('1.000 Bereiche sind geplant.')
  })

  it('throws for keys missing at runtime', () => {
    // Deliberately bypass the type system to test the runtime guard.
    expect(() => t('does.not.exist' as Parameters<typeof t>[0])).toThrow('Missing i18n key')
    expect(() => tPlural('app' as Parameters<typeof tPlural>[0], 2)).toThrow('Missing i18n plural key')
  })
})
