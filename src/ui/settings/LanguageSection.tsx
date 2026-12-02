// "Sprache · Language" (PD-066): German, English or like the browser. The heading names both
// languages so that someone who cannot read the current one still finds it. Switching reloads the
// app, because the locale is fixed while it runs (ADR-128).
import { currentLocale, t, type Locale } from '../../i18n'
import { languageChoice, storeLanguageChoice, type LanguageChoice } from '../../state/language'

/** Each language is named in itself, never translated. */
const AUTONYM: Readonly<Record<Locale, string>> = { de: 'Deutsch', en: 'English' }

const reloadPage = (): void => {
  globalThis.location.reload()
}

export function LanguageSection({ reload = reloadPage }: { readonly reload?: () => void }) {
  const choice = languageChoice()
  const options: readonly {
    readonly value: LanguageChoice
    readonly label: string
    readonly lang?: Locale
  }[] = [
    { value: 'auto', label: t('settings.languageAuto') },
    { value: 'de', label: AUTONYM.de, lang: 'de' },
    { value: 'en', label: AUTONYM.en, lang: 'en' },
  ]
  return (
    <section className="editor-card" aria-labelledby="language-heading">
      <h2 id="language-heading">{t('settings.languageHeading')}</h2>
      <p>{t('settings.languageIntro')}</p>
      <div className="level-actions" role="group" aria-labelledby="language-heading">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={option.value === choice ? 'button primary' : 'button'}
            aria-pressed={option.value === choice}
            lang={option.lang}
            onClick={() => {
              if (option.value === choice) return
              storeLanguageChoice(option.value)
              reload()
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="muted">{t('settings.languageCurrent', { language: AUTONYM[currentLocale()] })}</p>
    </section>
  )
}
