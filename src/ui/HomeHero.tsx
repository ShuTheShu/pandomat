// The top of the start page (PD-044): a small garden with the four objects and the panda in the
// chosen outfit, the two-coloured name, the slogan and the subtitle. The garden is decoration only
// (aria-hidden); the heading carries the name. Small animations stop with „Bewegung reduzieren“.
import type { CSSProperties } from 'react'
import { t } from '../i18n'
import { SPRITE_URLS } from '../render/sprite-urls'
import { SPRITE_METRICS, type SpriteId } from '../render/sprites'
import { ContinueButton } from './ContinueButton'
import { usePandaSprite } from './panda-sprite'
import { Wordmark } from './Wordmark'

type GardenThing = 'panda' | 'bamboo' | 'golden' | 'rock' | 'bonsai' | undefined

/** Two rows of five cells, as on the name test page the owner chose from. */
export const HERO_GARDEN: readonly GardenThing[] = [
  'bamboo',
  undefined,
  'rock',
  undefined,
  'bonsai',
  undefined,
  'panda',
  undefined,
  'golden',
  undefined,
]

const SPRITES = {
  panda: 'panda-south-happy',
  bamboo: 'blossom',
  golden: 'blossom-white',
  rock: 'rock',
  bonsai: 'bonsai',
} as const satisfies Record<NonNullable<GardenThing>, SpriteId>

/** Each object keeps its size relative to the cell, as in the garden (visual-guidelines.md). */
const widthOf = (thing: NonNullable<GardenThing>): string =>
  `${String(Math.round(SPRITE_METRICS[SPRITES[thing]].widthOfCell * 100))}%`

/** Objects appear one after the other when the page opens: the n-th object waits n steps. */
const APPEAR_ORDER = HERO_GARDEN.map((thing, index) =>
  thing === undefined ? undefined : HERO_GARDEN.slice(0, index).filter((other) => other !== undefined).length,
)

export function HomeHero() {
  const pandaSprite = usePandaSprite()
  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-garden" aria-hidden="true">
        {HERO_GARDEN.map((thing, index) => {
          const order = APPEAR_ORDER[index]
          const style = order === undefined ? undefined : ({ '--hero-i': order } as CSSProperties)
          return (
            <div key={index} className="hero-cell" style={style}>
              {thing !== undefined && (
                <img
                  className={`hero-thing is-${thing}`}
                  src={thing === 'panda' ? pandaSprite(SPRITES.panda) : SPRITE_URLS[SPRITES[thing]]}
                  style={{ width: widthOf(thing) }}
                  alt=""
                />
              )}
            </div>
          )
        })}
      </div>
      <h1 id="home-title" className="wordmark hero-title">
        <Wordmark />
      </h1>
      <p className="hero-slogan">{t('app.slogan')}</p>
      <p className="hero-subtitle">{t('app.tagline')}</p>
      <ContinueButton />
    </section>
  )
}
