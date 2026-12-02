// Entry point. The locale must be active before any module that shows text or reads content is
// evaluated (ADR-128), so the rest of the app is imported only after it is loaded.
import { loadLocale, startLocale } from '../state/language'
import '../ui/styles/fonts.css'
import '../ui/styles/tokens.css'
import '../ui/styles/base.css'
import '../ui/styles/controls.css'

async function start(): Promise<void> {
  try {
    await loadLocale(startLocale())
  } catch (error) {
    // A missing English chunk (e.g. an interrupted update) must not leave a blank page: German is
    // built in.
    console.error('Pandomat: could not load the language, starting in German', error)
    await loadLocale('de')
  }
  await import('./start')
}

void start()
