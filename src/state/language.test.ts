import { afterEach, describe, expect, it } from 'vitest'
import { activateLocale, currentLocale, t } from '../i18n'
import { contentOverlay, setContentOverlays } from '../content/overlays'
import { languageChoice, loadLocale, startLocale, storeLanguageChoice } from './language'

describe('the app language (PD-066)', () => {
  afterEach(() => {
    storeLanguageChoice('auto')
    activateLocale('de')
    setContentOverlays({})
  })

  it('follows the browser until a language is chosen, and back again on „like the browser“', () => {
    expect(languageChoice()).toBe('auto')
    expect(startLocale(['de-DE', 'en'])).toBe('de')
    expect(startLocale(['en-GB'])).toBe('en')
    storeLanguageChoice('en')
    expect(languageChoice()).toBe('en')
    expect(startLocale(['de-DE'])).toBe('en')
    storeLanguageChoice('de')
    expect(startLocale(['en-GB'])).toBe('de')
    storeLanguageChoice('auto')
    expect(languageChoice()).toBe('auto')
    expect(startLocale(['en-GB'])).toBe('en')
  })

  it('loads English messages and content translations, and German again without them (ADR-128)', async () => {
    await loadLocale('en')
    expect(currentLocale()).toBe('en')
    expect(t('app.tagline')).toBe('Programming with automata')
    expect(contentOverlay('levels')?.['levels/L10-erste-schritte/metadata/title']?.text).toBe('First steps')
    expect(document.documentElement.lang).toBe('en')
    await loadLocale('de')
    expect(t('app.tagline')).toBe('Programmieren mit Automaten')
    expect(contentOverlay('levels')).toBeUndefined()
    expect(document.documentElement.lang).toBe('de')
  })

  it('is a device preference: the same for every profile', () => {
    storeLanguageChoice('en')
    expect(globalThis.localStorage.getItem('pandomat:locale')).toBe('en')
  })
})
