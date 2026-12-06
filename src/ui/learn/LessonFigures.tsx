// Pictures and small worlds of the introductions (owner feedback 26.11.2026, ADR-049): the garden,
// its things and the buttons are shown with the real pictures and icons of the game, and a small
// world lets learners steer the panda before the level – with exactly the buttons of the level.
import { useState, type CSSProperties } from 'react'
import {
  worldTaskDone,
  type LessonControl,
  type LessonFigure,
  type LessonObject,
  type LessonPlay,
  type LessonTask,
} from '../../core/lesson'
import { ACTIONS, type ActionId } from '../../core/types'
import type { PandaSpriteId } from '../../render/sprites'
import { formatDiagnostic, t, tPlural, type MessageKey } from '../../i18n'
import { useSimulation } from '../../state/hooks'
import { createLessonPlay } from '../../state/lessons'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { usePandaSprite } from '../panda-sprite'
import { ACTION_ICONS, Icon, type IconName } from '../icons'
import { symbolLabel, wordText } from '../program/acceptor-labels'
import { SymbolGlyph } from '../simulation/WordBar'
import { actionLabel, sensorLabel } from '../program/labels'
import { ConditionChip, ReadMoveTile } from '../program/AcceptorTable'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import '../styles/world-editor.css'
import '../styles/acceptor.css'

/** Objects as pictures; the panda wears the chosen outfit (PD-042) and is filled in by `Figure`. */
const OBJECT_SPRITES = {
  panda: '',
  blossom: SPRITE_URLS.blossom,
  rock: SPRITE_URLS.rock,
  bonsai: SPRITE_URLS.bonsai,
} as const satisfies Record<LessonObject, string>

const OBJECT_TEXT = {
  panda: { name: 'lesson.figure.object.panda', text: 'lesson.figure.object.pandaText' },
  blossom: { name: 'lesson.figure.object.blossom', text: 'lesson.figure.object.blossomText' },
  rock: { name: 'lesson.figure.object.rock', text: 'lesson.figure.object.rockText' },
  bonsai: { name: 'lesson.figure.object.bonsai', text: 'lesson.figure.object.bonsaiText' },
} as const satisfies Record<LessonObject, { name: MessageKey; text: MessageKey }>

const CONTROL_TEXT = {
  move: 'lesson.figure.control.move',
  turnLeft: 'lesson.figure.control.turnLeft',
  turnRight: 'lesson.figure.control.turnRight',
  pickBlossom: 'lesson.figure.control.pickBlossom',
  placeBlossom: 'lesson.figure.control.placeBlossom',
  finish: 'lesson.figure.control.finish',
  undo: 'lesson.figure.control.undo',
  restart: 'lesson.figure.control.restart',
} as const satisfies Record<LessonControl, MessageKey>

const isAction = (c: LessonControl): c is ActionId => !['finish', 'undo', 'restart'].includes(c)

function controlIcon(c: LessonControl): IconName {
  if (isAction(c)) return ACTION_ICONS[c]
  return c === 'finish' ? 'flag' : c === 'undo' ? 'undo' : 'reset'
}

function controlLabel(c: LessonControl): string {
  if (isAction(c)) return actionLabel(c)
  return t(
    c === 'finish' ? 'learn.direct.finish' : c === 'undo' ? 'learn.direct.undo' : 'learn.direct.restart',
  )
}

/** The panda in its four directions; west is the east picture mirrored, as in the game. */
const FACING = [
  { sprite: 'panda-north', label: 'lesson.figure.facing.north', mirror: false },
  { sprite: 'panda-east', label: 'lesson.figure.facing.east', mirror: false },
  { sprite: 'panda-south', label: 'lesson.figure.facing.south', mirror: false },
  { sprite: 'panda-east', label: 'lesson.figure.facing.west', mirror: true },
] as const satisfies readonly { sprite: PandaSpriteId; label: MessageKey; mirror: boolean }[]

/**
 * The state „Suchen“ of „Irgendwo ein Bambus“ as pictures with the classes of the real table, so the
 * figures look like the editor: on bamboo on to „Gefunden“, on a gap stay, at the end „Nein“.
 */
function searchRules() {
  const state = t('lesson.figure.layoutsState')
  return {
    state,
    rows: [
      { symbol: 'none', target: state },
      { symbol: 'pink', target: t('lesson.figure.layoutsFound') },
    ] as const,
  }
}

const figureFlag = (
  <img className="word-end-flag" src={SPRITE_URLS['end-flag']} alt="" width={12} height={20} />
)

/** „Ausführlich“ in help stage 1 (PD-075): the sensors „Auf Bambus“ and „Felsen vorne“. */
function FigureSensorTable() {
  const { rows } = searchRules()
  const ordered = [rows[1], rows[0]]
  return (
    <table className="rules-table acceptor-rule-table acceptor-sensor-table">
      <thead>
        <tr>
          <th scope="col">{t('program.columnRule')}</th>
          <th scope="col">{sensorLabel('onBlossom')}</th>
          <th scope="col">{sensorLabel('rockFront')}</th>
          <th scope="col">{t('program.columnActions')}</th>
          <th scope="col">{t('program.columnTarget')}</th>
        </tr>
      </thead>
      <tbody>
        {ordered.map((r, i) => (
          <tr key={r.symbol}>
            <th scope="row">{t('program.rule', { n: i + 1 })}</th>
            <td>
              <ConditionChip value={r.symbol !== 'none'} />
            </td>
            <td>
              <ConditionChip value={false} />
            </td>
            <td>
              <ReadMoveTile />
            </td>
            <td>{r.target}</td>
          </tr>
        ))}
        <tr>
          <th scope="row">
            {t('program.rule', { n: 3 })}
            <span className="end-row-note">
              {figureFlag}
              {t('acceptor.layout.endRow')}
            </span>
          </th>
          <td>
            <ConditionChip value="any" />
          </td>
          <td>
            <ConditionChip value={true} />
          </td>
          <td className="no-action">{t('acceptor.layout.noAction')}</td>
          <td>{t('acceptor.end.no')}</td>
        </tr>
      </tbody>
    </table>
  )
}

/** „Ausführlich“ from help stage 2 (PD-073): the symbol instead of the sensors, „Vorwärts“ implied. */
function FigureSymbolTable() {
  const { rows } = searchRules()
  return (
    <table className="rules-table acceptor-rule-table">
      <thead>
        <tr>
          <th scope="col">{t('program.columnRule')}</th>
          <th scope="col">{t('acceptor.layout.symbolColumn')}</th>
          <th scope="col">{t('program.columnTarget')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.symbol}>
            <th scope="row">{t('program.rule', { n: i + 1 })}</th>
            <td>
              <span className="acceptor-rule-symbol">
                <SymbolGlyph symbol={r.symbol} />
                {symbolLabel(r.symbol, BED_ALPHABET)}
              </span>
            </td>
            <td>{r.target}</td>
          </tr>
        ))}
        <tr>
          <th scope="row">{t('acceptor.layout.endRow')}</th>
          <td>
            <span className="acceptor-rule-symbol">
              {figureFlag}
              {t('acceptor.layout.endSymbol')}
            </span>
          </td>
          <td>{t('acceptor.end.no')}</td>
        </tr>
      </tbody>
    </table>
  )
}

/** „Ausführlich“ and „Kurz“ side by side (PD-073), in help stage 1 with sensors (PD-075). */
function RuleLayouts() {
  const { state, rows } = searchRules()
  return (
    <figure className="lesson-layouts">
      <figcaption className="lesson-controls-caption">{t('lesson.figure.layoutsCaption')}</figcaption>
      <p className="rules-layout" aria-hidden="true">
        <span className="rules-layout-label">{t('acceptor.layout.label')}</span>
        <span className="segment is-current">{t('acceptor.layout.long')}</span>
        <span className="segment">{t('acceptor.layout.short')}</span>
      </p>
      <div className="lesson-layouts-pair">
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.layout.long')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSensorTable />
        </div>
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.layout.short')}</p>
          <p className="lesson-layout-state">{state}</p>
          <div className="acceptor-rules">
            {rows.map((r) => (
              <div key={r.symbol} className="acceptor-rule symbol-cell">
                <span className="acceptor-rule-label">
                  <SymbolGlyph symbol={r.symbol} />
                  {t('acceptor.table.onSymbol', { symbol: symbolLabel(r.symbol, BED_ALPHABET) })}
                </span>
                <span className="read-move">
                  <Icon name="lock" />
                  {t('acceptor.readMove')}
                </span>
                <span>{t('acceptor.table.goTo', { state: r.target })}</span>
              </div>
            ))}
            <div className="acceptor-rule end-cell">
              <span className="acceptor-rule-label">
                <Icon name="flag" />
                {t('acceptor.table.atEnd')}
              </span>
              <span>{t('acceptor.end.no')}</span>
            </div>
          </div>
        </div>
      </div>
    </figure>
  )
}

/**
 * From help stage 2 on (PD-075): the same state before with the two sensors, now with the symbol
 * alone – „Felsen vorne“ is „nein“ while reading, so „Felsen vorne: ja“ becomes the row „Wortende“.
 */
function SensorsToSymbol() {
  const { state } = searchRules()
  return (
    <figure className="lesson-layouts">
      <figcaption className="lesson-controls-caption">{t('lesson.figure.sensorsToSymbolCaption')}</figcaption>
      <div className="lesson-layouts-pair">
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('lesson.figure.before')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSensorTable />
        </div>
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('lesson.figure.now')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSymbolTable />
        </div>
      </div>
    </figure>
  )
}

const BED_ALPHABET = ['none', 'pink'] as const

export function Figure({ figure }: { readonly figure: LessonFigure }) {
  const pandaSprite = usePandaSprite()
  switch (figure.kind) {
    case 'objects':
      return (
        <dl className="lesson-figure lesson-objects">
          {figure.objects.map((o) => (
            <div key={o} className="lesson-figure-item">
              <dt>
                <img
                  src={o === 'panda' ? pandaSprite('panda-south') : OBJECT_SPRITES[o]}
                  alt=""
                  width="56"
                  height="56"
                />
                <span>{t(OBJECT_TEXT[o].name)}</span>
              </dt>
              <dd>{t(OBJECT_TEXT[o].text)}</dd>
            </div>
          ))}
        </dl>
      )
    case 'controls':
      // Pictures of the buttons, not buttons (tester feedback, ADR-102): a green "Fertig" that
      // looked pressable but did nothing confused. The icon sits on a round tile like the pictures
      // of the things in the garden, the name is plain text, and the caption says they are pictures.
      return (
        <figure className="lesson-controls-figure">
          <figcaption className="lesson-controls-caption">{t('lesson.figure.controlsCaption')}</figcaption>
          <dl className="lesson-figure lesson-controls">
            {figure.controls.map((c) => (
              <div key={c} className="lesson-figure-item">
                <dt>
                  <span className="lesson-control-picture" aria-hidden="true">
                    <Icon name={controlIcon(c)} />
                  </span>
                  <span>{t('lesson.figure.controlName', { name: controlLabel(c) })}</span>
                </dt>
                <dd>{t(CONTROL_TEXT[c])}</dd>
              </div>
            ))}
          </dl>
        </figure>
      )
    case 'buttonsToRule':
      // The buttons the learner pressed so far, and the same actions written into a rule. The
      // actions of the rule appear one after the other; „Bewegung reduzieren“ shows them at once.
      return (
        <figure className="lesson-buttons-to-rule">
          <figcaption className="lesson-controls-caption">{t('lesson.figure.buttonsCaption')}</figcaption>
          <div className="buttons-to-rule">
            <div className="buttons-before">
              <p className="buttons-to-rule-label">{t('lesson.figure.buttonsBefore')}</p>
              <ul className="buttons-before-list">
                {ACTIONS.map((a) => (
                  <li key={a}>
                    <span className="lesson-control-picture" aria-hidden="true">
                      <Icon name={ACTION_ICONS[a]} />
                    </span>
                    <span>{actionLabel(a)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <span className="buttons-to-rule-arrow" aria-hidden="true">
              <Icon name="arrowRight" />
            </span>
            <div className="buttons-after">
              <p className="buttons-to-rule-label">{t('lesson.figure.buttonsAfter')}</p>
              <div className="rule-picture">
                <p className="rule-picture-head">{t('program.rule', { n: 1 })}</p>
                <ol className="rule-picture-actions">
                  {figure.actions.map((a, i) => (
                    <li key={`${a}-${String(i)}`} style={{ '--i': i } as CSSProperties}>
                      <Icon name={ACTION_ICONS[a]} />
                      <span>{actionLabel(a)}</span>
                    </li>
                  ))}
                </ol>
                <p className="rule-picture-add">{t('program.addAction')}</p>
                <p className="rule-picture-target">
                  {t('program.columnTarget')}: {t('program.stop')}
                </p>
              </div>
            </div>
          </div>
        </figure>
      )
    case 'renameState':
      // Three pictures, lit one after the other (tester feedback on L49): watching shows how to
      // rename, without a program to edit. „Bewegung reduzieren“ shows them side by side, unlit.
      return (
        <figure className="lesson-rename">
          <figcaption className="lesson-controls-caption">{t('lesson.figure.renameCaption')}</figcaption>
          <ol className="rename-steps">
            <li style={{ '--i': 0 } as CSSProperties}>
              <span className="rename-field" aria-hidden="true">
                {figure.from}
                <span className="rename-pointer">
                  <Icon name="pointer" />
                </span>
              </span>
              <span>{t('lesson.figure.renameClick', { name: figure.from })}</span>
            </li>
            <li style={{ '--i': 1 } as CSSProperties}>
              <span className="rename-field is-editing" aria-hidden="true">
                <span className="rename-typed">{figure.to}</span>
                <span className="rename-caret" />
              </span>
              <span>{t('lesson.figure.renameType', { name: figure.to })}</span>
            </li>
            <li style={{ '--i': 2 } as CSSProperties}>
              <span className="rename-field is-saved" aria-hidden="true">
                {figure.to}
                <kbd>⏎</kbd>
              </span>
              <span>{t('lesson.figure.renameEnter')}</span>
            </li>
          </ol>
        </figure>
      )
    case 'beds':
      // The beds of the garden as pictures (PD-072): the empty word has no soil at all, a gap is an
      // empty bed, and the flag marks the end of every word.
      return (
        <figure className="lesson-beds">
          <figcaption className="lesson-controls-caption">{t('lesson.figure.bedsCaption')}</figcaption>
          <ul className="lesson-beds-list">
            {figure.words.map((word, i) => (
              <li key={i}>
                <p className="lesson-bed-name">
                  <strong>{wordText(word, BED_ALPHABET)}</strong>{' '}
                  <span className="muted">{tPlural('lesson.figure.symbolCount', word.length)}</span>
                </p>
                <div className="lesson-bed" aria-hidden="true">
                  {word.map((symbol, x) => (
                    <span key={x} className="lesson-bed-cell is-soil">
                      {symbol !== 'none' && (
                        <img className="lesson-bed-bamboo" src={SPRITE_URLS.blossom} alt="" />
                      )}
                      {x === 0 && <img className="lesson-bed-panda" src={pandaSprite('panda-east')} alt="" />}
                    </span>
                  ))}
                  <span className="lesson-bed-cell is-end">
                    <img className="lesson-bed-flag" src={SPRITE_URLS['end-flag']} alt="" />
                    {word.length === 0 && (
                      <img className="lesson-bed-panda" src={pandaSprite('panda-east')} alt="" />
                    )}
                  </span>
                  <span className="lesson-bed-cell">
                    <img className="lesson-bed-rock" src={SPRITE_URLS.rock} alt="" />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </figure>
      )
    case 'ruleLayouts':
      return <RuleLayouts />
    case 'sensorsToSymbol':
      return <SensorsToSymbol />
    case 'facing':
      return (
        <ul className="lesson-figure lesson-facing">
          {FACING.map((f) => (
            <li key={f.label}>
              <img
                src={pandaSprite(f.sprite)}
                alt=""
                width="56"
                height="56"
                style={f.mirror ? { transform: 'scaleX(-1)' } : undefined}
              />
              <span>{t(f.label)}</span>
            </li>
          ))}
        </ul>
      )
  }
}

/** A small world to steer with the buttons of the level; nothing is saved (ADR-049). */
export function Play({
  play,
  task,
  label,
}: {
  readonly play: LessonPlay
  readonly task: LessonTask | undefined
  readonly label: string
}) {
  const [simulation] = useState(() => createLessonPlay(play))
  const practice = useSimulation(simulation, (s) => s.practice)
  const steps = useSimulation(simulation, (s) => s.practiceActions)
  const error = useSimulation(simulation, (s) => s.practiceError)
  const world = practice ?? play.world
  const done = task !== undefined && worldTaskDone(task.done, world)
  const sim = () => simulation.getState()
  return (
    <>
      <figure className="lesson-example lesson-play">
        <figcaption>
          <span className="lesson-example-label">
            <Icon name="puzzle" />
            {t('lesson.playLabel')}
          </span>
          <button
            type="button"
            className="tool-button lesson-reset"
            disabled={steps === 0}
            onClick={() => {
              sim().reset()
            }}
          >
            <Icon name="reset" />
            <span>{t('learn.direct.restart')}</span>
          </button>
        </figcaption>
        <div className="lesson-example-body" role="region" aria-label={label}>
          <SimulationWorldPane simulation={simulation} baseWorld={play.world} heading={label} compact />
          <div className="direct-play" role="group" aria-label={t('learn.direct.controls')}>
            <div className="direct-play-actions">
              {play.actions.map((action) => (
                <button
                  key={action}
                  type="button"
                  className="button direct-action"
                  onClick={() => {
                    sim().directAction(action)
                  }}
                >
                  <Icon name={ACTION_ICONS[action]} />
                  <span>{actionLabel(action)}</span>
                </button>
              ))}
              <button
                type="button"
                className="tool-button"
                disabled={steps === 0}
                onClick={() => {
                  sim().undoDirectAction()
                }}
              >
                <Icon name="undo" />
                <span>{t('learn.direct.undo')}</span>
              </button>
            </div>
            {error !== undefined && (
              <p className="error-text" role="alert">
                {formatDiagnostic(error).title}: {formatDiagnostic(error).detail}
              </p>
            )}
          </div>
        </div>
      </figure>
      {task !== undefined && (
        <div className={`lesson-task${done ? ' is-done' : ''}`}>
          <p>
            <strong>{t('lesson.task')}</strong> {task.text}
          </p>
          <p className="lesson-task-status" role="status">
            {done && (
              <>
                <Icon name="check" /> {t('lesson.taskDone')}
              </>
            )}
          </p>
        </div>
      )}
    </>
  )
}
