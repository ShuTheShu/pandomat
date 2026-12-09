// Success criteria of one test world; "Programm endet normal" is fixed (PD-005).
import { useId } from 'react'
import { addCriterion, removeCriterion, updateCriterion } from '../../core/level-commands'
import { BLOSSOM_KINDS, DIRECTIONS, type SuccessCriterion, type TestCase } from '../../core/types'
import { t } from '../../i18n'
import { levelLibrary } from '../../state/hooks'
import { Icon } from '../icons'
import { CRITERION_TYPE_LABELS, criterionText } from '../learn/criteria'
import { DIRECTION_KEYS } from '../world-editor/describe'

const EDITABLE_TYPES = [
  'pandaAt',
  'pandaFacing',
  'blossomAt',
  'noBlossomAt',
  'bonsaiAt',
  'noBlossomsRemaining',
] as const
type EditableType = (typeof EDITABLE_TYPES)[number]

function withType(c: SuccessCriterion, type: EditableType): SuccessCriterion {
  const x = 'x' in c ? c.x : 0
  const y = 'y' in c ? c.y : 0
  switch (type) {
    case 'pandaFacing':
      return { type, direction: c.type === 'pandaFacing' ? c.direction : 'north' }
    case 'noBlossomsRemaining':
      return { type }
    default:
      return { type, x, y }
  }
}

function CriterionRow({ levelId, testCase, index }: { levelId: string; testCase: TestCase; index: number }) {
  const c = testCase.successCriteria.all[index]
  const id = useId()
  if (c === undefined) return null
  const edit = (next: SuccessCriterion) => {
    levelLibrary()
      .getState()
      .editCustom(levelId, (l) => updateCriterion(l, testCase.id, index, next))
  }
  if (c.type === 'haltedNormally') {
    return (
      <li className="criterion fixed">
        <span>{criterionText(c)}</span> <span className="muted">{t('levelEditor.fixedCriterion')}</span>
      </li>
    )
  }
  const coordinate = (axis: 'x' | 'y', max: number) =>
    'x' in c ? (
      <label className="field inline-field">
        <span>{axis === 'x' ? t('levelEditor.coordX') : t('levelEditor.coordY')}</span>
        <input
          type="number"
          min={0}
          max={max - 1}
          value={c[axis]}
          onChange={(e) => {
            const value = Number(e.target.value)
            if (Number.isInteger(value)) edit({ ...c, [axis]: value })
          }}
        />
      </label>
    ) : null
  return (
    <li className="criterion">
      <label htmlFor={id} className="visually-hidden">
        {t('levelEditor.criterionType', { n: index })}
      </label>
      <select
        id={id}
        value={c.type}
        onChange={(e) => {
          const type = EDITABLE_TYPES.find((x) => x === e.target.value)
          if (type !== undefined) edit(withType(c, type))
        }}
      >
        {EDITABLE_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(CRITERION_TYPE_LABELS[type])}
          </option>
        ))}
      </select>
      {coordinate('x', testCase.world.width)}
      {coordinate('y', testCase.world.height)}
      {(c.type === 'blossomAt' || c.type === 'noBlossomsRemaining') && (
        <label className="field inline-field">
          <span>{t('levelEditor.blossomKind')}</span>
          <select
            value={c.kind ?? 'any'}
            onChange={(e) => {
              const kind = BLOSSOM_KINDS.find((k) => k === e.target.value)
              const base: SuccessCriterion =
                c.type === 'blossomAt'
                  ? { type: 'blossomAt', x: c.x, y: c.y }
                  : { type: 'noBlossomsRemaining' }
              edit(kind === undefined ? base : { ...base, kind })
            }}
          >
            <option value="any">{t('levelEditor.anyBlossom')}</option>
            <option value="pink">{t('condition.pink')}</option>
            <option value="white">{t('condition.white')}</option>
          </select>
        </label>
      )}
      {c.type === 'pandaFacing' && (
        <label className="field inline-field">
          <span>{t('levelEditor.direction')}</span>
          <select
            value={c.direction}
            onChange={(e) => {
              const direction = DIRECTIONS.find((d) => d === e.target.value)
              if (direction !== undefined) edit({ type: 'pandaFacing', direction })
            }}
          >
            {DIRECTIONS.map((d) => (
              <option key={d} value={d}>
                {t(DIRECTION_KEYS[d])}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className="mini-button"
        aria-label={t('levelEditor.removeCriterion', { goal: criterionText(c) })}
        title={t('levelEditor.removeCriterion', { goal: criterionText(c) })}
        onClick={() => {
          levelLibrary()
            .getState()
            .editCustom(levelId, (l) => removeCriterion(l, testCase.id, index))
        }}
      >
        <Icon name="trash" />
      </button>
    </li>
  )
}

export function CriteriaEditor({
  levelId,
  testCase,
}: {
  readonly levelId: string
  readonly testCase: TestCase
}) {
  return (
    <section className="criteria-editor" aria-labelledby="criteria-heading">
      <h3 id="criteria-heading">{t('levelEditor.criteriaHeading', { world: testCase.name })}</h3>
      <ul>
        {testCase.successCriteria.all.map((c, i) => (
          <CriterionRow key={`${c.type}-${String(i)}`} levelId={levelId} testCase={testCase} index={i} />
        ))}
      </ul>
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          levelLibrary()
            .getState()
            .editCustom(levelId, (l) => addCriterion(l, testCase.id, { type: 'pandaAt', x: 0, y: 0 }))
        }}
      >
        <Icon name="plus" />
        <span>{t('levelEditor.addCriterion')}</span>
      </button>
    </section>
  )
}
