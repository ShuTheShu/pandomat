// „Garten“ in the settings (PD-068): how varied rocks, bonsais, bamboo and the ground decoration
// look, with a small garden that shows the choice at once. Only pictures change, never the game.
import { useState } from 'react'
import type { Cell, World } from '../../core/types'
import {
  DECOR_LEVELS,
  OBJECT_VARIETIES,
  type DecorLevel,
  type GardenStyle,
  type ObjectVariety,
} from '../../core/garden-style'
import { t, type MessageKey } from '../../i18n'
import { gardenStyle, useGardenStyle } from '../../state/hooks'
import { WorldView } from '../world-editor/WorldView'
import '../styles/world-editor.css'

const VARIETY_LABELS: Readonly<Record<ObjectVariety, MessageKey>> = {
  1: 'settings.garden.variety1',
  2: 'settings.garden.variety2',
  3: 'settings.garden.variety3',
  4: 'settings.garden.variety4',
}

const DECOR_LABELS: Readonly<Record<DecorLevel, MessageKey>> = {
  1: 'settings.garden.decor1',
  2: 'settings.garden.decor2',
  3: 'settings.garden.decor3',
  4: 'settings.garden.decor4',
  5: 'settings.garden.decor5',
}

const CHOICE_HEADINGS: Readonly<Record<'rocks' | 'bonsais' | 'decor', MessageKey>> = {
  rocks: 'settings.garden.rocks',
  bonsais: 'settings.garden.bonsais',
  decor: 'settings.garden.decor',
}

const cells = (list: readonly (readonly [number, number])[]): Cell[] => list.map(([x, y]) => ({ x, y }))

/** A small garden with every object kind, several rocks and three bonsais. */
export const PREVIEW_WORLD: World = {
  width: 7,
  height: 4,
  topology: 'torus',
  panda: { x: 3, y: 2, direction: 'south' },
  rocks: cells([
    [0, 0],
    [4, 0],
    [6, 1],
    [1, 2],
    [5, 3],
    [2, 3],
  ]),
  bonsais: cells([
    [2, 0],
    [5, 2],
    [0, 3],
  ]),
  blossoms: [
    ...cells([
      [1, 0],
      [3, 1],
      [6, 3],
    ]),
    { x: 4, y: 1, kind: 'white' },
  ],
}

function Choice<T extends number>({
  id,
  values,
  chosen,
  label,
  onChoose,
}: {
  readonly id: keyof typeof CHOICE_HEADINGS
  readonly values: readonly T[]
  readonly chosen: T
  readonly label: (value: T) => string
  readonly onChoose: (value: T) => void
}) {
  return (
    <div className="garden-choice">
      <h3 id={id}>{t(CHOICE_HEADINGS[id])}</h3>
      <div className="level-actions" role="group" aria-labelledby={id}>
        {values.map((value) => (
          <button
            key={value}
            type="button"
            className={value === chosen ? 'button primary' : 'button'}
            aria-pressed={value === chosen}
            onClick={() => {
              onChoose(value)
            }}
          >
            {label(value)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function GardenSection() {
  const style = useGardenStyle((s) => s.style)
  const [example, setExample] = useState(1)
  const [cursor, setCursor] = useState<Cell>({ x: 3, y: 2 })
  const set = (change: Partial<GardenStyle>) => {
    gardenStyle().getState().setStyle(change)
  }
  return (
    <section className="editor-card" aria-labelledby="garden-heading">
      <h2 id="garden-heading">{t('settings.garden.heading')}</h2>
      <p>{t('settings.garden.intro')}</p>
      <Choice
        id="rocks"
        values={OBJECT_VARIETIES}
        chosen={style.rocks}
        label={(v) => t(VARIETY_LABELS[v])}
        onChoose={(rocks) => {
          set({ rocks })
        }}
      />
      <Choice
        id="bonsais"
        values={OBJECT_VARIETIES}
        chosen={style.bonsais}
        label={(v) => t(VARIETY_LABELS[v])}
        onChoose={(bonsais) => {
          set({ bonsais })
        }}
      />
      <Choice
        id="decor"
        values={DECOR_LEVELS}
        chosen={style.decor}
        label={(v) => t(DECOR_LABELS[v])}
        onChoose={(decor) => {
          set({ decor })
        }}
      />
      <label className="check-chip">
        <input
          type="checkbox"
          checked={style.mirrorBamboo}
          onChange={(e) => {
            set({ mirrorBamboo: e.target.checked })
          }}
        />
        <span>{t('settings.garden.mirrorBamboo')}</span>
      </label>
      <div className="garden-preview">
        <WorldView
          world={PREVIEW_WORLD}
          gridVisible
          cursor={cursor}
          onCursorChange={setCursor}
          label={t('settings.garden.previewLabel', { n: example })}
          gardenSeed={`settings-preview-${String(example)}`}
        />
      </div>
      <div className="level-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            setExample((n) => n + 1)
          }}
        >
          {t('settings.garden.otherExample')}
        </button>
      </div>
      <p className="muted">{t('settings.garden.note')}</p>
    </section>
  )
}
