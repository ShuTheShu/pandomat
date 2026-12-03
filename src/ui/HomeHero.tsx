// The top of the start page (PD-044): a small garden with the four objects and the panda in the
// chosen outfit, the two-coloured name, the slogan and the subtitle. The garden is decoration only
// (aria-hidden); the heading carries the name. Small animations stop with „Bewegung reduzieren“.
// The garden looks like the gardens of the app (PD-067 to PD-069): sand tones and grain, the
// shapes and decoration of the chosen garden style.
import type { CSSProperties } from 'react'
import type { Cell } from '../core/types'
import { t } from '../i18n'
import {
  bambooMirrored,
  bonsaiShape,
  gardenSeed,
  groundDecor,
  rockShape,
  sandTone,
  type GardenLook,
} from '../render/garden'
import { SPRITE_URLS, urlOf } from '../render/sprite-urls'
import {
  groundedAnchorY,
  SAND_GRAIN_FILE,
  SAND_GRAIN_SIZE,
  SPRITE_METRICS,
  type SpriteId,
} from '../render/sprites'
import { useGardenStyle } from '../state/hooks'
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

export const HERO_SIZE = { width: 5, height: 2 } as const
/** The start page is its own "level": its shapes and decoration never change with the world size. */
export const HERO_SEED = gardenSeed('start-page')
/** Board units per cell of the ground picture. */
const UNIT = 100

const SPRITES = {
  panda: 'panda-south-happy',
  bamboo: 'blossom',
  golden: 'blossom-white',
  rock: 'rock',
  bonsai: 'bonsai',
} as const satisfies Record<NonNullable<GardenThing>, SpriteId>

interface Dressed {
  readonly sprite: SpriteId
  readonly mirrored: boolean
  /** Centre of the sprite as a fraction of the cell height. */
  readonly anchorY: number
}

/** The look of an object as the garden renderer gives it (`dressPlacement`). */
function dress(thing: NonNullable<GardenThing>, cell: Cell, look: GardenLook): Dressed {
  if (thing === 'rock' || thing === 'bonsai') {
    const { sprite, mirrored } = thing === 'rock' ? rockShape(cell, look) : bonsaiShape(0, look)
    return { sprite, mirrored, anchorY: groundedAnchorY(sprite) }
  }
  const mirrored = thing !== 'panda' && bambooMirrored(cell, look)
  return { sprite: SPRITES[thing], mirrored, anchorY: 0.5 }
}

/** Objects appear one after the other when the page opens: the n-th object waits n steps. */
const APPEAR_ORDER = HERO_GARDEN.map((thing, index) =>
  thing === undefined ? undefined : HERO_GARDEN.slice(0, index).filter((other) => other !== undefined).length,
)

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`

/** Sand tones, grain, grid lines and decoration as one picture under the cells. */
function HeroGround({ look }: { look: GardenLook }) {
  const { width, height } = HERO_SIZE
  const cells = Array.from({ length: width * height }, (_, i) => ({ x: i % width, y: Math.floor(i / width) }))
  return (
    <svg className="hero-ground" viewBox={`0 0 ${String(width * UNIT)} ${String(height * UNIT)}`}>
      <defs>
        <pattern
          id="hero-grain"
          patternUnits="userSpaceOnUse"
          width={SAND_GRAIN_SIZE}
          height={SAND_GRAIN_SIZE}
        >
          <image href={urlOf(SAND_GRAIN_FILE)} width={SAND_GRAIN_SIZE} height={SAND_GRAIN_SIZE} />
        </pattern>
      </defs>
      {cells.map((cell) => (
        <rect
          key={`${String(cell.x)},${String(cell.y)}`}
          x={cell.x * UNIT}
          y={cell.y * UNIT}
          width={UNIT}
          height={UNIT}
          fill={hex(sandTone(cell))}
        />
      ))}
      <rect width={width * UNIT} height={height * UNIT} fill="url(#hero-grain)" />
      {groundDecor(HERO_SIZE, UNIT, look).map((d, i) => (
        <image
          key={i}
          className="hero-decor"
          href={SPRITE_URLS[d.sprite]}
          x={-d.size / 2}
          y={-d.size / 2}
          width={d.size}
          height={d.size}
          transform={`translate(${String(d.cx)} ${String(d.cy)}) rotate(${String((d.rotation * 180) / Math.PI)}) scale(${d.mirrored ? -1 : 1} 1)`}
        />
      ))}
      <path
        className="hero-grid"
        d={[
          ...Array.from(
            { length: width - 1 },
            (_, i) => `M${String((i + 1) * UNIT)} 0V${String(height * UNIT)}`,
          ),
          ...Array.from(
            { length: height - 1 },
            (_, i) => `M0 ${String((i + 1) * UNIT)}H${String(width * UNIT)}`,
          ),
        ].join('')}
      />
    </svg>
  )
}

export function HomeHero() {
  const pandaSprite = usePandaSprite()
  const style = useGardenStyle((s) => s.style)
  const look: GardenLook = { style, seed: HERO_SEED }
  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-garden" aria-hidden="true">
        <HeroGround look={look} />
        {HERO_GARDEN.map((thing, index) => {
          const order = APPEAR_ORDER[index]
          const style = order === undefined ? undefined : ({ '--hero-i': order } as CSSProperties)
          const cell = { x: index % HERO_SIZE.width, y: Math.floor(index / HERO_SIZE.width) }
          const dressed = thing === undefined ? undefined : dress(thing, cell, look)
          return (
            <div key={index} className="hero-cell" style={style}>
              {thing !== undefined && dressed !== undefined && (
                <span
                  className={`hero-place${dressed.mirrored ? ' is-mirrored' : ''}`}
                  style={{
                    width: `${String(Math.round(SPRITE_METRICS[dressed.sprite].widthOfCell * 100))}%`,
                    top: `${String(dressed.anchorY * 100)}%`,
                  }}
                  data-sprite={dressed.sprite}
                >
                  <img
                    className={`hero-thing is-${thing}`}
                    src={thing === 'panda' ? pandaSprite(SPRITES.panda) : SPRITE_URLS[dressed.sprite]}
                    alt=""
                  />
                </span>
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
