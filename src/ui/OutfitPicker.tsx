// „Dein Panda“ (PD-042): the outfits as a radio group of pictures. Used on the start page and in the
// settings; every outfit is there from the start – nothing is unlocked by progress.
import { useId } from 'react'
import { PANDA_OUTFITS, type PandaOutfit } from '../core/outfits'
import { t, type MessageKey } from '../i18n'
import { spriteUrl } from '../render/sprite-urls'
import { outfit as outfitStore, useOutfit } from '../state/hooks'

const OUTFIT_NAMES = {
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
        <label key={outfit} className={`outfit-option${outfit === chosen ? ' is-chosen' : ''}`}>
          <input
            type="radio"
            name={name}
            value={outfit}
            checked={outfit === chosen}
            onChange={() => {
              outfitStore().getState().setOutfit(outfit)
            }}
          />
          <img src={spriteUrl('panda-south', outfit)} alt="" width="72" height="72" />
          <span>{t(OUTFIT_NAMES[outfit])}</span>
        </label>
      ))}
    </fieldset>
  )
}
