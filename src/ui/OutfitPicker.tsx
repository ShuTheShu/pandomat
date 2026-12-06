// „Dein Panda“ (PD-042, PD-077): the outfits as a radio group of pictures without visible names. Each
// picture says what it shows („Panda mit Strohhut“) for screen readers and as a tooltip. Used on the
// start page and in the settings; every outfit is there from the start – nothing is unlocked by
// progress.
import { useId } from 'react'
import { PANDA_OUTFITS, type PandaOutfit } from '../core/outfits'
import { t, type MessageKey } from '../i18n'
import { spriteUrl } from '../render/sprite-urls'
import { outfit as outfitStore, useOutfit } from '../state/hooks'

/** What each picture shows; never a name of its own (PD-077). */
const OUTFIT_PICTURES = {
  classic: 'settings.outfit.classic',
  ninja: 'settings.outfit.ninja',
  karate: 'settings.outfit.karate',
  girl: 'settings.outfit.girl',
  ballerina: 'settings.outfit.ballerina',
  farmer: 'settings.outfit.farmer',
  knight: 'settings.outfit.knight',
  football: 'settings.outfit.football',
  longhair: 'settings.outfit.longhair',
} as const satisfies Record<PandaOutfit, MessageKey>

export function OutfitPicker() {
  const chosen = useOutfit((s) => s.outfit)
  const name = useId()
  return (
    <fieldset className="outfit-choice">
      <legend>{t('settings.outfit.intro')}</legend>
      {PANDA_OUTFITS.map((outfit) => (
        <label
          key={outfit}
          className={`outfit-option${outfit === chosen ? ' is-chosen' : ''}`}
          title={t(OUTFIT_PICTURES[outfit])}
        >
          <input
            type="radio"
            name={name}
            value={outfit}
            checked={outfit === chosen}
            onChange={() => {
              outfitStore().getState().setOutfit(outfit)
            }}
          />
          <img
            src={spriteUrl('panda-south', outfit)}
            alt={t(OUTFIT_PICTURES[outfit])}
            width="88"
            height="88"
          />
        </label>
      ))}
    </fieldset>
  )
}
