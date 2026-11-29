import { describe, expect, it } from 'vitest'
import { formatDateTime, formatNumber, formatTime, t, tPlural } from './index'

describe('i18n (ADR-023)', () => {
  it('resolves keys and formats numbers in German', () => {
    expect(t('app.title')).toBe('Pandomat')
    expect(formatNumber(1234567)).toBe('1.234.567')
  })

  it('selects German plural forms and interpolates count', () => {
    expect(tPlural('learn.steps', 1)).toBe('nach 1 Schritt')
    expect(tPlural('learn.steps', 5)).toBe('nach 5 Schritten')
    expect(tPlural('learn.steps', 0)).toBe('nach 0 Schritten')
    expect(tPlural('learn.steps', 1000)).toBe('nach 1.000 Schritten')
  })

  it('interpolates text and German numbers and keeps a placeholder without a value', () => {
    expect(t('home.start', { n: 3, title: 'Erste Schritte' })).toBe("Los geht's: Level 3 „Erste Schritte“")
    expect(t('worldEditor.size', { width: 1000, height: 4 })).toBe('Größe: 1.000 × 4')
    expect(t('home.start', { n: 3 })).toBe("Los geht's: Level 3 „{title}“")
  })

  it('formats date and time for German readers and gives an empty text for invalid input', () => {
    // A local time without zone, so the result does not depend on the machine's time zone.
    expect(formatDateTime('2026-11-25T14:05:00')).toBe('25.11.2026, 14:05')
    expect(formatTime('2026-11-25T09:05:00')).toBe('09:05')
    expect(formatDateTime('kein Datum')).toBe('')
    expect(formatTime('')).toBe('')
  })

  it('throws for keys missing at runtime', () => {
    // Deliberately bypass the type system to test the runtime guard.
    expect(() => t('does.not.exist' as Parameters<typeof t>[0])).toThrow('Missing i18n key')
    expect(() => tPlural('app' as Parameters<typeof tPlural>[0], 2)).toThrow('Missing i18n plural key')
  })
})
