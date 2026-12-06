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
import { ACTIONS, type ActionId, type Automaton, type Word } from '../../core/types'
import { allRuns } from '../../state/runs'
import { cellText } from '../simulation/RunTable'
import { stateName } from '../program/labels'
import '../styles/runs.css'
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
import { VIEW_TEXT } from '../program/ProgramPane'
import { RULE_VIEWS, type RuleView } from '../../state/rule-views'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import '../styles/world-editor.css'
import '../styles/acceptor.css'
import { PatternFigure } from '../pattern/PatternFigure'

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

/** „Mit Sensoren“ (PD-075): the sensors „Auf Bambus“ and „Felsen vorne“. */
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

/** „Mit Zeichen“ (PD-076): the symbol instead of the sensors, „Vorwärts“ implied; bamboo first. */
function FigureSymbolTable() {
  const { rows } = searchRules()
  const ordered = [rows[1], rows[0]]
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
        {ordered.map((r, i) => (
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

/** The switch above the table as a picture, with the view of the picture marked. */
function FigureViews({ current }: { readonly current: RuleView }) {
  return (
    <p className="rules-layout" aria-hidden="true">
      <span className="rules-layout-label">{t('acceptor.views.label')}</span>
      {RULE_VIEWS.map((v) => (
        <span key={v} className={`segment${v === current ? ' is-current' : ''}`}>
          {t(VIEW_TEXT[v])}
        </span>
      ))}
    </p>
  )
}

/** „Mit Zeichen“ and „Kurz“ side by side (PD-076); both leave „Vorwärts“ out. */
function RuleLayouts() {
  const { state, rows } = searchRules()
  const ordered = [rows[1], rows[0]]
  return (
    <figure className="lesson-layouts">
      <figcaption className="lesson-controls-caption">{t('lesson.figure.layoutsCaption')}</figcaption>
      <FigureViews current="short" />
      <div className="lesson-layouts-pair">
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.views.symbols')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSymbolTable />
        </div>
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.views.short')}</p>
          <p className="lesson-layout-state">{state}</p>
          <div className="acceptor-rules">
            {ordered.map((r) => (
              <div key={r.symbol} className="acceptor-rule symbol-cell">
                <span className="acceptor-rule-label">
                  <SymbolGlyph symbol={r.symbol} />
                  {t('acceptor.table.onSymbol', { symbol: symbolLabel(r.symbol, BED_ALPHABET) })}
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
 * „Mit Sensoren“ and „Mit Zeichen“ side by side (PD-075, PD-076): „Felsen vorne“ is „nein“ while
 * reading, so „Felsen vorne: ja“ becomes the row „Wortende“, and „Vorwärts“ happens by itself.
 */
function SensorsToSymbol() {
  const { state } = searchRules()
  return (
    <figure className="lesson-layouts">
      <figcaption className="lesson-controls-caption">{t('lesson.figure.sensorsToSymbolCaption')}</figcaption>
      <FigureViews current="symbols" />
      <div className="lesson-layouts-pair">
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.views.sensors')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSensorTable />
        </div>
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('acceptor.views.symbols')}</p>
          <p className="lesson-layout-state">{state}</p>
          <FigureSymbolTable />
        </div>
      </div>
    </figure>
  )
}

/** One row of the L39 figure: state, symbol and next state (or the end of the word). */
interface TrapRow {
  readonly state: string
  readonly symbol: 'pink' | 'none' | 'end'
  readonly target: string
  readonly no?: boolean
}

function FigureTrapTable({ label, rows }: { readonly label: string; readonly rows: readonly TrapRow[] }) {
  return (
    <table className="rules-table acceptor-rule-table" aria-label={label}>
      <thead>
        <tr>
          <th scope="col">{t('lesson.figure.noTrap.stateColumn')}</th>
          <th scope="col">{t('acceptor.layout.symbolColumn')}</th>
          <th scope="col">{t('program.columnTarget')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.state}-${r.symbol}`}>
            <th scope="row">{r.state}</th>
            <td>
              <span className="acceptor-rule-symbol">
                {r.symbol === 'end' ? figureFlag : <SymbolGlyph symbol={r.symbol} />}
                {r.symbol === 'end' ? t('acceptor.layout.endSymbol') : symbolLabel(r.symbol, BED_ALPHABET)}
              </span>
            </td>
            <td className={r.no === true ? 'figure-no' : undefined}>{r.target}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * The introduction of „Nur Bambus“ (L39, PD-076): the language once with a trap and once with
 * „Nein“, as tables and as graph sketches – „Nein“ is a red dot, no circle, because the panda reads
 * no further there. The sketches only repeat the tables, so screen readers skip them.
 */
function NoInsteadOfTrap() {
  const good = t('lesson.figure.noTrap.good')
  const trap = t('lesson.figure.noTrap.trap')
  const pink = symbolLabel('pink', BED_ALPHABET)
  const gap = symbolLabel('none', BED_ALPHABET)
  const withTrap: TrapRow[] = [
    { state: good, symbol: 'pink', target: good },
    { state: good, symbol: 'none', target: trap },
    { state: good, symbol: 'end', target: t('acceptor.end.yes') },
    { state: trap, symbol: 'pink', target: trap },
    { state: trap, symbol: 'none', target: trap },
    { state: trap, symbol: 'end', target: t('acceptor.end.no') },
  ]
  const withoutTrap: TrapRow[] = [
    { state: good, symbol: 'pink', target: good },
    { state: good, symbol: 'none', target: t('acceptor.table.no'), no: true },
    { state: good, symbol: 'end', target: t('acceptor.end.yes') },
  ]
  return (
    <figure className="lesson-layouts lesson-no-trap">
      <figcaption className="lesson-controls-caption">{t('lesson.figure.noTrap.caption')}</figcaption>
      <div className="lesson-layouts-pair">
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('lesson.figure.noTrap.with')}</p>
          <FigureTrapTable label={t('lesson.figure.noTrap.with')} rows={withTrap} />
          <p className="figure-graph" aria-hidden="true">
            <span className="figure-node is-accepting">{good}</span>
            <span className="figure-arrow">
              <span>{gap}</span>→
            </span>
            <span className="figure-node">{trap}</span>
            <span className="figure-loop">↺ {[pink, gap].join(', ')}</span>
          </p>
        </div>
        <div className="lesson-layout">
          <p className="buttons-to-rule-label">{t('lesson.figure.noTrap.without')}</p>
          <FigureTrapTable label={t('lesson.figure.noTrap.without')} rows={withoutTrap} />
          <p className="figure-graph" aria-hidden="true">
            <span className="figure-node is-accepting">{good}</span>
            <span className="figure-arrow">
              <span>{gap}</span>→
            </span>
            <span className="graph-no-node">
              <span className="graph-no-dot" />
              <strong>{t('acceptor.graph.no')}</strong>
            </span>
          </p>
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
    case 'noInsteadOfTrap':
      return <NoInsteadOfTrap />
    case 'runTable':
      return <RunsFigure automaton={figure.automaton} word={figure.word} />
    case 'pattern':
      return (
        <PatternFigure
          pattern={figure.pattern}
          {...(figure.word === undefined ? {} : { word: figure.word })}
        />
      )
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

/**
 * The Lauf-Tabelle of an introduction (PD-079, concept §4.5): every run of the word as a row, and as
 * the last row the states of each column, merged into a set.
 */
function RunsFigure({ automaton, word }: { readonly automaton: Automaton; readonly word: Word }) {
  const all = allRuns(automaton, word)
  const columns = [
    t('runs.table.start'),
    ...word.map((s, i) => t('runs.table.column', { n: i + 1, symbol: symbolLabel(s, BED_ALPHABET) })),
  ]
  return (
    <figure className="lesson-figure run-table lesson-run-table">
      <figcaption className="lesson-controls-caption">
        {t('lesson.figure.runsCaption', { word: wordText(word, BED_ALPHABET) })}
      </figcaption>
      <div className="run-table-scroll" role="region" aria-label={t('runs.table.region')} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('runs.table.run')}</th>
              {columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {all.rows.map((row, r) => (
              <tr key={r} className={row.accepted ? 'is-yes' : undefined}>
                <th scope="row">{r + 1}</th>
                {columns.map((_, i) => (
                  <td key={i}>{cellText(automaton, row, i, word.length)}</td>
                ))}
              </tr>
            ))}
            <tr className="run-table-sets">
              <th scope="row">{t('runs.table.sets')}</th>
              {columns.map((_, i) => {
                const set = all.sets[i]
                return (
                  <td key={i}>
                    {set === undefined
                      ? ''
                      : set.length === 0
                        ? t('runs.table.noState')
                        : set.map((s) => stateName(automaton, s)).join(', ')}
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </figure>
  )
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
