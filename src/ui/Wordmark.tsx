// The name in two colours (PD-044): „Pando“ in moss, „mat“ in terracotta, in the display font.
// The two halves sit in one text node pair without a space, so the name is read as one word.
import { t } from '../i18n'

export function Wordmark() {
  return (
    <>
      {t('app.wordmarkStart')}
      <span className="wordmark-accent">{t('app.wordmarkEnd')}</span>
    </>
  )
}
