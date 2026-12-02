// The app language (PD-066, ADR-128): a device preference like "Bewegung reduzieren", because it
// must be known before any profile or stored data is loaded. Unset means "like the browser".
import { activateLocale, isLocale, resolveLocale, type Locale } from '../i18n'
import { setContentOverlays, type ContentFile } from '../content/overlays'
import type { ContentOverlay } from '../content/localize'
import { readText, writeText } from '../platform/preferences'

const PREFERENCE = 'locale'

export type LanguageChoice = Locale | 'auto'

export function languageChoice(): LanguageChoice {
  const stored = readText(PREFERENCE, 'device')
  return isLocale(stored) ? stored : 'auto'
}

/** The locale the app starts in: the stored choice, else the browser's languages (PD-066). */
export function startLocale(browserLanguages: readonly string[] = globalThis.navigator.languages): Locale {
  return resolveLocale(readText(PREFERENCE, 'device'), browserLanguages)
}

/** Stores the choice; the caller reloads the app, because the locale is fixed while it runs. */
export function storeLanguageChoice(choice: LanguageChoice): void {
  writeText(PREFERENCE, choice === 'auto' ? '' : choice, 'device')
}

/**
 * Loads and activates the locale before the rest of the app is imported (ADR-128): German is built
 * in; English messages and content translations are separate chunks, loaded only when needed.
 */
export async function loadLocale(locale: Locale): Promise<void> {
  if (locale === 'en') {
    const [messages, levels, lessons, glossary, learnPath, retell] = await Promise.all([
      import('../i18n/locales/en.json'),
      import('../content/locales/en/levels.json'),
      import('../content/locales/en/lessons.json'),
      import('../content/locales/en/glossary.json'),
      import('../content/locales/en/learn-path.json'),
      import('../content/locales/en/task-retell.json'),
    ])
    activateLocale('en', messages.default)
    const overlays: Record<ContentFile, ContentOverlay> = {
      levels: levels.default,
      lessons: lessons.default,
      glossary: glossary.default,
      'learn-path': learnPath.default,
      'task-retell': retell.default,
    }
    setContentOverlays(overlays)
  } else {
    activateLocale('de')
    setContentOverlays({})
  }
  globalThis.document.documentElement.lang = locale
}
