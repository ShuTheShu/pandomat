import type { Cell, World } from '../../core/types'
import { t, tPlural, type PluralKey } from '../../i18n'
import { cellList, DIRECTION_KEYS } from './describe'

function Group({ label, count, cells }: { label: PluralKey; count: number; cells: readonly Cell[] }) {
  return (
    <li>
      {tPlural(label, count)}
      {count > 0 && <span className="cells">{t('worldEditor.cellList', { cells: cellList(cells) })}</span>}
    </li>
  )
}

/** Complete textual alternative of the world (PD-010). */
export function WorldDescription({ world }: { readonly world: World }) {
  const white = world.blossoms.filter((b) => b.kind === 'white')
  return (
    <section className="world-description" aria-labelledby="world-objects-heading">
      <h3 id="world-objects-heading">{t('worldEditor.objectsHeading')}</h3>
      <p>{t('worldEditor.size', { width: world.width, height: world.height })}</p>
      <ul>
        <li>
          {t('worldEditor.objectsPanda', {
            x: world.panda.x,
            y: world.panda.y,
            direction: t(DIRECTION_KEYS[world.panda.direction]),
          })}
        </li>
        <Group label="worldEditor.objectsRocks" count={world.rocks.length} cells={world.rocks} />
        <Group label="worldEditor.objectsBonsais" count={world.bonsais.length} cells={world.bonsais} />
        <Group label="worldEditor.objectsBlossoms" count={world.blossoms.length} cells={world.blossoms} />
        {white.length > 0 && (
          <Group label="worldEditor.objectsWhiteBlossoms" count={white.length} cells={white} />
        )}
      </ul>
    </section>
  )
}
