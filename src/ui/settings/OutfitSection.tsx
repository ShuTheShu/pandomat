// „Dein Panda“ (PD-042) in the settings; the start page offers the same choice.
import { t } from '../../i18n'
import { OutfitPicker } from '../OutfitPicker'

export function OutfitSection() {
  return (
    <section className="editor-card" aria-labelledby="outfit-heading">
      <h2 id="outfit-heading">{t('settings.outfit.heading')}</h2>
      <OutfitPicker />
      <p className="muted">{t('settings.outfit.note')}</p>
    </section>
  )
}
