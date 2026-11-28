// State diagram with React Flow (ADR-009): a view of the same automaton as the table. Only the
// MIT-licensed library is used; no Pro templates. Errors and the active state are marked with
// text badges and line styles, not by colour alone.
import {
  BaseEdge,
  Background,
  ControlButton,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useInternalNode,
  useEdges,
  useNodes,
  useNodesInitialized,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type InternalNode,
  type Node,
  type NodeChangeset,
  type NodeProps,
  type Rect,
  type ReactFlowInstance,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import type { AcceptorContext } from '../../core/acceptor'
import { missingCases } from '../../core/automaton-commands'
import type { Diagnostic } from '../../core/diagnostics'
import { STOP_STATE_ID } from '../../core/limits'
import type { ActionId, Automaton, ConditionValue, Transition, WordSymbol } from '../../core/types'
import type { AcceptorView } from '../../state/acceptor-help'
import { t, tPlural } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import type { NodePosition, Selection } from '../../state/program-editor'
import { isZoomWheel, useWheelHint, WheelHint } from '../wheel-hint'
import {
  actionSummary,
  conditionLabel,
  conditionSummary,
  diagnosticsFor,
  overlappingRules,
  ruleNumber,
  sensorLabel,
} from './labels'
import { ACTION_ICONS, Icon } from '../icons'
import { ACTION_SHORT, ChangedBadge, LockedBadge } from './controls'
import { useEditAccess, type EditAccess } from './edit-access'
import { symbolLabel } from './acceptor-labels'
import {
  edgeLanes,
  ESTIMATED_LABEL,
  innerLoops,
  layoutEdges,
  type Box,
  type LabelSize,
} from './edge-geometry'
import type { ActiveMarks } from './TransitionTable'

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- React Flow data needs a type alias (index signature)
type StateNodeData = {
  name: string
  isStart: boolean
  sensors: string
  errors: number
  warnings: number
  active: boolean
  /** Acceptors: Ja-Zustand shown as a double border (help stages 3-4). */
  accepting?: boolean
  /** Acceptors: end-of-word flag (help stages 1-2 or more help). */
  endFlag?: 'yes' | 'no' | 'open'
  /** Acceptors: the end of the word decided in this state just now. */
  endUsed?: boolean
  /** Acceptors, help stage 4 with more help: symbols without a rule (silent "no"). */
  silentNo?: string
  /** Missing where the end of the word cannot be changed (read-only program or locked). */
  onEndToggle?: () => void
  /** Start programs (ADR-096): locked as a whole, or different from the start program. */
  locked?: boolean
  changed?: boolean
}
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- React Flow data needs a type alias (index signature)
type StopNodeData = {
  active: boolean
}
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- React Flow data needs a type alias (index signature)
type RuleEdgeData = {
  title: string
  summary: string
  error: boolean
  last: boolean
  /** Lane within the group of edges between the same two states (centred around 0). */
  lane: number
  /** Edges of a group share one orientation, so lanes of opposite edges never coincide. */
  flip: boolean
  /** Index among the self-loops of one state. */
  loop: number
  selfLoop: boolean
  /** Self-loops: ids of the loops of the same state that this loop arches over. */
  innerLoops: readonly string[]
  onSelect: () => void
  locked?: boolean
  changed?: boolean
  /** Mealy rules: the label as chips (condition badges, action tiles); acceptors keep plain text. */
  chips?: EdgeChips
}

interface EdgeChips {
  /** One chip per sensor chosen in the source state (empty: the rule applies always). */
  readonly conditions: readonly { readonly sensor: string; readonly value: ConditionValue }[]
  readonly actions: readonly ActionId[]
}

type StateNode = Node<StateNodeData, 'state'>
type StopNode = Node<StopNodeData, 'stop'>
type GraphNode = StateNode | StopNode
type RuleEdge = Edge<RuleEdgeData, 'rule'>

function StateNodeView({ data, selected }: NodeProps<StateNode>) {
  return (
    <div
      className={`graph-node${data.active ? ' is-active' : ''}${selected ? ' is-selected' : ''}${data.errors > 0 ? ' has-error' : ''}${data.accepting === true ? ' is-accepting' : ''}`}
    >
      <Handle type="target" position={Position.Left} />
      <div className="graph-node-badges">
        {data.isStart && <span className="badge start-badge">{t('program.start')}</span>}
        {data.accepting === true && <span className="badge accepting-badge">{t('acceptor.yesBadge')}</span>}
        {data.active && <span className="badge active-badge">{t('program.active')}</span>}
        {data.errors > 0 && (
          <span className="badge error-badge">{tPlural('program.errors', data.errors)}</span>
        )}
        {data.warnings > 0 && (
          <span className="badge warning-badge">{tPlural('program.warnings', data.warnings)}</span>
        )}
        {data.locked === true && <LockedBadge />}
        {data.changed === true && <ChangedBadge />}
      </div>
      <strong className="graph-node-name">{data.name}</strong>
      {data.sensors !== '' && <span className="graph-node-sensors">{data.sensors}</span>}
      {data.silentNo !== undefined && <span className="graph-node-silent">{data.silentNo}</span>}
      {data.endFlag !== undefined && data.onEndToggle === undefined && (
        <span className={`end-flag value-${data.endFlag}${data.endUsed === true ? ' is-last' : ''}`}>
          <Icon name="flag" />
          <span>{t(END_FLAG_TEXT[data.endFlag])}</span>
        </span>
      )}
      {data.endFlag !== undefined && data.onEndToggle !== undefined && (
        <button
          type="button"
          className={`end-flag nodrag value-${data.endFlag}${data.endUsed === true ? ' is-last' : ''}`}
          aria-label={t('acceptor.graph.endToggle', {
            state: data.name,
            value: t(END_FLAG_TEXT[data.endFlag]),
          })}
          onClick={(e) => {
            e.stopPropagation()
            data.onEndToggle?.()
          }}
        >
          <Icon name="flag" />
          <span>{t(END_FLAG_TEXT[data.endFlag])}</span>
        </button>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

const END_FLAG_TEXT = {
  yes: 'acceptor.end.yes',
  no: 'acceptor.end.no',
  open: 'acceptor.end.open',
} as const

function StopNodeView({ data, selected }: NodeProps<StopNode>) {
  return (
    <div
      className={`graph-node stop-node${data.active ? ' is-active' : ''}${selected ? ' is-selected' : ''}`}
    >
      <Handle type="target" position={Position.Left} />
      {data.active && <span className="badge active-badge">{t('program.active')}</span>}
      <strong className="graph-node-name">{t('program.stop')}</strong>
    </div>
  )
}

function nodeBox(node: InternalNode | undefined): Box | undefined {
  if (node === undefined) return undefined
  const { x, y } = node.internals.positionAbsolute
  return { x, y, width: node.measured.width ?? 0, height: node.measured.height ?? 0 }
}

/**
 * Measured sizes of the self-loop labels of one diagram: an outer loop arches around the labels of
 * the inner ones, whose height depends on the text (ADR-107).
 */
class LabelSizes {
  private readonly sizes = new Map<string, LabelSize>()
  private readonly listeners = new Set<() => void>()
  get(id: string): LabelSize | undefined {
    return this.sizes.get(id)
  }
  set(id: string, size: LabelSize): void {
    const old = this.sizes.get(id)
    if (old?.width === size.width && old.height === size.height) return
    this.sizes.set(id, size)
    for (const listener of this.listeners) listener()
  }
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

const LabelSizeContext = createContext<LabelSizes | undefined>(undefined)

/** Sizes of the given labels; re-renders only when one of them changes. */
function useLabelSizes(ids: readonly string[]): LabelSize[] {
  const sizes = useContext(LabelSizeContext)
  // A string snapshot compares by value, so unrelated label changes do not re-render.
  useSyncExternalStore(sizes?.subscribe ?? NO_SUBSCRIPTION, () =>
    ids
      .map((id) => {
        const s = sizes?.get(id)
        return s === undefined ? '' : `${String(s.width)}x${String(s.height)}`
      })
      .join(';'),
  )
  return ids.map((id) => sizes?.get(id) ?? ESTIMATED_LABEL)
}

const NO_SUBSCRIPTION = () => () => undefined
const NO_LOOPS: readonly string[] = []

/** Reports the size of a rule label (layout size, independent of the diagram zoom). */
function useMeasuredLabel(id: string, active: boolean): RefObject<HTMLButtonElement | null> {
  const ref = useRef<HTMLButtonElement>(null)
  const sizes = useContext(LabelSizeContext)
  useLayoutEffect(() => {
    const element = ref.current
    if (!active || element === null || sizes === undefined) return
    const report = () => {
      sizes.set(id, { width: element.offsetWidth, height: element.offsetHeight })
    }
    report()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(report)
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [id, active, sizes])
  return ref
}

function RuleEdgeView(props: EdgeProps<RuleEdge>) {
  const { id, source, target, data, markerEnd, selected } = props
  const sourceBox = nodeBox(useInternalNode(source))
  const targetBox = nodeBox(useInternalNode(target))
  // The other states and the labels of the other rules: edges bend around them instead of running
  // through (ADR-039; PD-061 added the labels). Every edge computes the same layout.
  const nodes = useNodes<GraphNode>()
  const edges = useEdges<RuleEdge>()
  const ids = edges.map((e) => e.id)
  const sizes = useLabelSizes(ids)
  // Measured once the label is drawn (it is not while a node is unmeasured).
  const labelRef = useMeasuredLabel(
    id,
    data !== undefined && sourceBox !== undefined && targetBox !== undefined,
  )
  if (data === undefined || sourceBox === undefined || targetBox === undefined) return null
  const selfLoop = data.selfLoop
  const boxes = new Map(
    nodes.flatMap((n): [string, Box][] =>
      n.measured?.width === undefined
        ? []
        : [
            [
              n.id,
              { x: n.position.x, y: n.position.y, width: n.measured.width, height: n.measured.height ?? 0 },
            ],
          ],
    ),
  )
  boxes.set(source, sourceBox)
  boxes.set(target, targetBox)
  const sizeOf = (edgeId: string) => sizes[ids.indexOf(edgeId)] ?? ESTIMATED_LABEL
  const specs = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    lane: e.data?.lane ?? 0,
    flip: e.data?.flip ?? false,
    innerLoops: e.data?.innerLoops ?? NO_LOOPS,
  }))
  const geometry = layoutEdges(specs, boxes, sizeOf).get(id)
  if (geometry === undefined) return null
  const { path, labelX, labelY } = geometry
  // A self-loop's label stands on top of the loop; other labels sit centred on their edge.
  const anchor = selfLoop ? 'translate(-50%, -100%)' : 'translate(-50%, -50%)'
  const className = `rule-edge${data.error ? ' has-error' : ''}${data.last ? ' is-last' : ''}${selected ? ' is-selected' : ''}`
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={className}
        interactionWidth={18}
        {...(markerEnd === undefined ? {} : { markerEnd })}
      />
      <EdgeLabelRenderer>
        <button
          ref={labelRef}
          type="button"
          className={`edge-label nodrag nopan${data.error ? ' has-error' : ''}${data.last ? ' is-last' : ''}${selected ? ' is-selected' : ''}`}
          style={{ transform: `${anchor} translate(${String(labelX)}px, ${String(labelY)}px)` }}
          onClick={data.onSelect}
        >
          <span className="edge-title">
            {data.title}
            {data.error && <span className="badge error-badge">{t('program.error')}</span>}
            {data.last && <span className="badge active-badge">{t('program.lastRule')}</span>}
            {data.locked === true && <LockedBadge />}
            {data.changed === true && <ChangedBadge />}
          </span>
          {data.chips === undefined ? (
            data.summary !== '' && <span className="edge-summary">{data.summary}</span>
          ) : (
            <>
              {/* Screen readers keep the sentence; the chips repeat it for the eyes. */}
              <span className="visually-hidden">{data.summary}</span>
              <EdgeChipsView chips={data.chips} />
            </>
          )}
        </button>
      </EdgeLabelRenderer>
    </>
  )
}

const VALUE_ICONS: Partial<Record<string, 'check' | 'cross'>> = { true: 'check', false: 'cross' }

/**
 * A rule's label as chips (PD-061): the condition as ja/nein/egal badges next to the sensor name,
 * below it the actions as the same symbol tiles as in the table. Hidden from screen readers, which
 * read the text summary instead.
 */
function EdgeChipsView({ chips }: { readonly chips: EdgeChips }) {
  return (
    <span className="edge-chips" aria-hidden="true">
      <span className="edge-conditions">
        {chips.conditions.length === 0 ? (
          <span className="edge-chip is-muted">{t('program.always')}</span>
        ) : (
          chips.conditions.map((c) => {
            const icon = VALUE_ICONS[String(c.value)]
            return (
              <span key={c.sensor} className={`edge-chip edge-condition value-${String(c.value)}`}>
                <span className="edge-chip-sensor">{c.sensor}</span>
                <span className="edge-value">
                  {icon !== undefined && <Icon name={icon} />}
                  {conditionLabel(c.value)}
                </span>
              </span>
            )
          })
        )}
      </span>
      {/* No arrow and no „keine Aktion“ chip: the tiles below the condition are the actions (PD-061). */}
      {chips.actions.length > 0 && (
        <span className="edge-actions">
          {chips.actions.map((action, index) => (
            <span key={index} className="edge-action-tile">
              <Icon name={ACTION_ICONS[action]} />
              <span className="edge-action-word">{t(ACTION_SHORT[action])}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

// Fallback without measured content (tests): room for HTML edge labels, which are not part of the
// node bounds; self-loop labels stand above their loop.
const FIT_OPTIONS = {
  maxZoom: 1,
  padding: { top: '140px', bottom: '40px', left: '70px', right: '70px' },
} as const

/** Screen pixels around the content when the diagram is fitted. */
const FIT_PADDING = 24
/**
 * PD-061: the diagram grows with the canvas (up to this zoom) and the first view never
 * shrinks it below a readable zoom; what does not fit is reached by moving the diagram or with
 * „Ganzes Diagramm zeigen“ („show the whole diagram“).
 */
const FIT_MAX_ZOOM = 1.6
const FIT_MIN_ZOOM = 0.65

/** Bounds of nodes, rule lines and labels in diagram units, measured in the page. */
function contentBounds(root: HTMLElement, flow: ReactFlowInstance<GraphNode, RuleEdge>): Rect | undefined {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const element of root.querySelectorAll('.react-flow__node, .react-flow__edge-path, .edge-label')) {
    const r = element.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    const a = flow.screenToFlowPosition({ x: r.left, y: r.top }, { snapToGrid: false })
    const b = flow.screenToFlowPosition({ x: r.right, y: r.bottom }, { snapToGrid: false })
    minX = Math.min(minX, a.x)
    minY = Math.min(minY, a.y)
    maxX = Math.max(maxX, b.x)
    maxY = Math.max(maxY, b.y)
  }
  if (!Number.isFinite(minX)) return undefined
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/**
 * Fits the measured content (labels included) into the canvas, between `minZoom` and the maximum.
 * Content larger than the canvas at `minZoom` starts at its top left corner, where the start state
 * usually is. False if nothing is measured yet.
 */
function fitContent(
  root: HTMLElement,
  flow: ReactFlowInstance<GraphNode, RuleEdge>,
  minZoom: number,
  duration = 0,
): boolean {
  const pane = root.querySelector('.react-flow')
  const bounds = contentBounds(root, flow)
  if (pane === null || bounds === undefined) return false
  const { width, height } = pane.getBoundingClientRect()
  const roomX = width - 2 * FIT_PADDING
  const roomY = height - 2 * FIT_PADDING
  if (roomX <= 0 || roomY <= 0 || bounds.width <= 0 || bounds.height <= 0) return false
  const zoom = Math.max(minZoom, Math.min(FIT_MAX_ZOOM, roomX / bounds.width, roomY / bounds.height))
  const place = (start: number, extent: number, size: number, room: number) =>
    extent * zoom <= room ? (size - extent * zoom) / 2 - start * zoom : FIT_PADDING - start * zoom
  void flow.setViewport(
    {
      x: place(bounds.x, bounds.width, width, roomX),
      y: place(bounds.y, bounds.height, height, roomY),
      zoom,
    },
    { duration },
  )
  return true
}

/**
 * Fits the diagram once nodes are measured, whenever states are added or removed and when the
 * canvas changes its size.
 */
function AutoFit({
  count,
  root,
}: {
  readonly count: number
  readonly root: RefObject<HTMLDivElement | null>
}) {
  const flow = useReactFlow<GraphNode, RuleEdge>()
  const initialized = useNodesInitialized()
  const [size, setSize] = useState('')
  useEffect(() => {
    const element = root.current
    if (element === null || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return
      const { width, height } = entry.contentRect
      setSize(`${String(Math.round(width))}x${String(Math.round(height))}`)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [root])
  useEffect(() => {
    if (!initialized) return
    // Two frames: the rule labels are placed after the nodes are measured.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const element = root.current
        if (element === null || !fitContent(element, flow, FIT_MIN_ZOOM)) void flow.fitView(FIT_OPTIONS)
      })
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [initialized, count, size, flow, root])
  return null
}

/** „Ganzes Diagramm zeigen“: everything, labels included, however small. */
function FitAllButton({ root }: { readonly root: RefObject<HTMLDivElement | null> }) {
  const flow = useReactFlow<GraphNode, RuleEdge>()
  return (
    <ControlButton
      className="react-flow__controls-fitview"
      aria-label={t('graph.fitView')}
      title={t('graph.fitView')}
      onClick={() => {
        const element = root.current
        if (element === null || !fitContent(element, flow, 0.2, 200)) void flow.fitView(FIT_OPTIONS)
      }}
    >
      <Icon name="zoomFit" />
    </ControlButton>
  )
}

const nodeTypes = { state: StateNodeView, stop: StopNodeView }
const edgeTypes = { rule: RuleEdgeView }

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly layout: Readonly<Record<string, NodePosition>>
  readonly diagnostics: readonly Diagnostic[]
  readonly active: ActiveMarks
  readonly selection: Selection
  /** Acceptors (PD-012): alphabet, help stage and what the view shows. */
  readonly acceptor?: { readonly context: AcceptorContext; readonly view: AcceptorView }
}

function endFlagOf(accepting: boolean | undefined, view: AcceptorView): 'yes' | 'no' | 'open' {
  if (accepting === true) return 'yes'
  if (accepting === false || !view.endOpenAllowed) return 'no'
  return 'open'
}

type BuildProps = Props & { readonly access: EditAccess }

/** Lock and change marks, only where they apply (same node data as before otherwise). */
function marks(locked: boolean, changed: boolean): { locked?: true; changed?: true } {
  return { ...(locked ? { locked: true } : {}), ...(changed ? { changed: true } : {}) }
}

function buildNodes(props: BuildProps): GraphNode[] {
  const { automaton, layout, diagnostics, active, selection, acceptor, store, access } = props
  const position = (id: string) => layout[id] ?? { x: 0, y: 0 }
  const missing = acceptor === undefined ? [] : missingCases(automaton, acceptor.context.alphabet)
  const states: StateNode[] = automaton.states.map((s) => {
    const own = diagnosticsFor(automaton, diagnostics, s.id)
    return {
      id: s.id,
      type: 'state',
      position: position(s.id),
      selected: selection?.kind === 'state' && selection.id === s.id,
      ariaLabel: s.name,
      data: {
        name: s.name,
        isStart: automaton.startStateId === s.id,
        sensors: s.selectedSensors.map(sensorLabel).join(', '),
        errors: own.filter((d) => d.severity === 'error').length,
        warnings: own.filter((d) => d.severity === 'warning').length,
        active: active.stateId === s.id,
        ...(acceptor === undefined
          ? {}
          : acceptorNodeData(
              s.id,
              s.accepting,
              acceptor,
              missing,
              active,
              access.state(s.id, 'accepting')
                ? () => {
                    const next = endFlagOf(s.accepting, acceptor.view) !== 'yes'
                    store.getState().setAccepting(s.id, next)
                  }
                : undefined,
            )),
        ...(acceptor === undefined ? {} : { sensors: '' }),
        ...marks(access.stateLocked(s.id) && !access.readOnly, access.stateChanged(s.id)),
      },
    }
  })
  if (acceptor !== undefined) return states
  const stop: StopNode = {
    id: STOP_STATE_ID,
    type: 'stop',
    position: position(STOP_STATE_ID),
    selectable: false,
    ariaLabel: t('graph.stopNode'),
    data: { active: active.stateId === STOP_STATE_ID },
  }
  return [...states, stop]
}

function acceptorNodeData(
  stateId: string,
  accepting: boolean | undefined,
  acceptor: NonNullable<Props['acceptor']>,
  missing: readonly { readonly stateId: string; readonly symbol: WordSymbol }[],
  active: ActiveMarks,
  onEndToggle: (() => void) | undefined,
): Partial<StateNodeData> {
  const { context, view } = acceptor
  const silent = missing
    .filter((m) => m.stateId === stateId)
    .map((m) => symbolLabel(m.symbol, context.alphabet))
  return {
    ...(view.endAsRule
      ? { endFlag: endFlagOf(accepting, view), ...(onEndToggle === undefined ? {} : { onEndToggle }) }
      : { accepting: accepting === true }),
    endUsed: active.endOfWord === true && active.stateId === stateId,
    ...(view.showSilentNo && silent.length > 0
      ? { silentNo: t('acceptor.graph.silentNo', { symbols: silent.join(', ') }) }
      : {}),
  }
}

/** Acceptors: all rules between the same two states become one arrow "Bambus, leer". */
function acceptorEdges(props: BuildProps, acceptor: NonNullable<Props['acceptor']>): RuleEdge[] {
  const { automaton, active, selection, store, access } = props
  const groups = new Map<string, Transition[]>()
  for (const tr of automaton.transitions) {
    const key = `${tr.from}\u0000${tr.to}`
    groups.set(key, [...(groups.get(key) ?? []), tr])
  }
  const representatives = [...groups.values()]
    .map((g) => g[0])
    .filter((x): x is Transition => x !== undefined)
  const lanes = edgeLanes(representatives)
  const loops = innerLoops(representatives)
  return [...groups.values()].flatMap((group) => {
    const first = group[0]
    if (first === undefined) return []
    const symbols = group.flatMap((tr) => {
      const c = tr.conditions.blossomKind
      return c === undefined || c === 'any' ? acceptor.context.alphabet : [c as WordSymbol]
    })
    const title = acceptor.context.alphabet
      .filter((s) => symbols.includes(s))
      .map((s) => symbolLabel(s, acceptor.context.alphabet))
      .join(', ')
    const ids = group.map((tr) => tr.id)
    return [
      {
        id: first.id,
        type: 'rule' as const,
        source: first.from,
        target: first.to,
        selected: selection?.kind === 'transition' && ids.includes(selection.id),
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        ariaLabel: t('acceptor.graph.edge', { symbols: title }),
        data: {
          title,
          summary: acceptor.view.showReadMove ? t('acceptor.graph.readMove') : '',
          error: false,
          last: active.transitionId !== undefined && ids.includes(active.transitionId),
          ...(lanes.get(first.id) ?? { lane: 0, flip: false, loop: 0 }),
          selfLoop: first.from === first.to,
          innerLoops: loops.get(first.id) ?? NO_LOOPS,
          onSelect: () => {
            store.getState().select({ kind: 'transition', id: first.id })
          },
          ...marks(
            !access.readOnly && group.some((tr) => access.ruleLocked(tr)),
            group.some((tr) => access.ruleChanged(tr.id)),
          ),
        },
      },
    ]
  })
}

function buildEdges(props: BuildProps): RuleEdge[] {
  const { automaton, diagnostics, active, selection, store, access } = props
  if (props.acceptor !== undefined) return acceptorEdges(props, props.acceptor)
  const overlaps = overlappingRules(diagnostics)
  const lanes = edgeLanes(automaton.transitions)
  const loops = innerLoops(automaton.transitions)
  return automaton.transitions.map((tr) => {
    const geometry = lanes.get(tr.id) ?? { lane: 0, flip: false, loop: 0 }
    const title = t('program.rule', { n: ruleNumber(automaton, tr) })
    const sensors = automaton.states.find((s) => s.id === tr.from)?.selectedSensors ?? []
    return {
      id: tr.id,
      type: 'rule',
      source: tr.from,
      target: tr.to,
      selected: selection?.kind === 'transition' && selection.id === tr.id,
      markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
      ariaLabel: `${title}: ${conditionSummary(automaton, tr)} – ${actionSummary(tr)}`,
      data: {
        title,
        summary: `${conditionSummary(automaton, tr)} → ${actionSummary(tr)}`,
        error: overlaps.has(tr.id),
        last: active.transitionId === tr.id,
        ...geometry,
        selfLoop: tr.from === tr.to,
        innerLoops: loops.get(tr.id) ?? NO_LOOPS,
        onSelect: () => {
          store.getState().select({ kind: 'transition', id: tr.id })
        },
        ...marks(!access.readOnly && access.ruleLocked(tr), access.ruleChanged(tr.id)),
        chips: {
          conditions: sensors.map((s) => ({ sensor: sensorLabel(s), value: tr.conditions[s] ?? 'any' })),
          actions: tr.actions,
        },
      },
    }
  })
}

export function ProgramGraph(props: Props) {
  const { store, automaton, layout, diagnostics, selection, acceptor } = props
  const { stateId, transitionId, endOfWord } = props.active
  const access = useEditAccess(store, automaton)
  // Rebuild only when the displayed data changes, so a drag in progress is not reset by unrelated renders.
  const derivedNodes = useMemo(
    () =>
      buildNodes({
        store,
        automaton,
        layout,
        diagnostics,
        selection,
        active: { stateId, transitionId, endOfWord },
        access,
        ...(acceptor === undefined ? {} : { acceptor }),
      }),
    [store, automaton, layout, diagnostics, selection, stateId, transitionId, endOfWord, acceptor, access],
  )
  const edges = useMemo(
    () =>
      buildEdges({
        store,
        automaton,
        layout,
        diagnostics,
        selection,
        active: { stateId, transitionId },
        access,
        ...(acceptor === undefined ? {} : { acceptor }),
      }),
    [store, automaton, layout, diagnostics, selection, stateId, transitionId, acceptor, access],
  )
  // Local copy for smooth dragging; replaced whenever the derived nodes change (reset during render).
  const [local, setLocal] = useState({ nodes: derivedNodes, source: derivedNodes })
  if (local.source !== derivedNodes) setLocal({ nodes: derivedNodes, source: derivedNodes })
  const nodes = local.nodes
  const [wheelHint, showWheelHint] = useWheelHint()
  const wrapper = useRef<HTMLDivElement>(null)
  const [labelSizes] = useState(() => new LabelSizes())
  useOneFingerScroll(wrapper)
  const setNodes = (update: (current: GraphNode[]) => GraphNode[]) => {
    setLocal((s) => ({ nodes: update(s.nodes), source: s.source }))
  }

  return (
    <div
      ref={wrapper}
      className={`program-graph${access.readOnly ? ' is-read-only' : ''}`}
      aria-label={t('program.graphLabel')}
      role="region"
      onWheel={(e) => {
        if (!isZoomWheel(e)) showWheelHint()
      }}
    >
      <LabelSizeContext.Provider value={labelSizes}>
        <ReactFlow<GraphNode, RuleEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          minZoom={0.2}
          maxZoom={2}
          // A plain wheel scrolls the page; Ctrl/⌘ + wheel or a pinch zooms (ADR-038).
          zoomOnScroll={false}
          panOnScroll={false}
          preventScrolling={false}
          zoomActivationKeyCode={['Control', 'Meta']}
          deleteKeyCode={null}
          // Read-only programs: nodes stay where they are; rules are drawn only where they may be added.
          nodesDraggable={!access.readOnly}
          nodesConnectable={access.kind('addRules')}
          nodesFocusable
          edgesFocusable
          ariaLabelConfig={{
            'node.a11yDescription.default': t('graph.nodeDescription'),
            'node.a11yDescription.keyboardDisabled': t('graph.nodeDescriptionKeyboardDisabled'),
            'node.a11yDescription.ariaLiveMessage': ({ direction }) => t('graph.nodeMoved', { direction }),
            'edge.a11yDescription.default': t('graph.edgeDescription'),
            'controls.ariaLabel': t('graph.controls'),
            'controls.zoomIn.ariaLabel': t('graph.zoomIn'),
            'controls.zoomOut.ariaLabel': t('graph.zoomOut'),
            'controls.fitView.ariaLabel': t('graph.fitView'),
            'controls.interactive.ariaLabel': t('graph.interactive'),
            'handle.ariaLabel': t('graph.handle'),
          }}
          onNodesChange={(changes: NodeChangeset<GraphNode>) => {
            setNodes((current) => changes.applyTo(current))
          }}
          onNodeDragStop={(_event, node) => {
            store.getState().moveNode(node.id, node.position)
          }}
          onNodeClick={(_event, node) => {
            if (node.type === 'state') store.getState().select({ kind: 'state', id: node.id })
          }}
          onEdgeClick={(_event, edge) => {
            store.getState().select({ kind: 'transition', id: edge.id })
          }}
          onPaneClick={() => {
            store.getState().select(undefined)
          }}
          onConnect={(connection) => {
            if (access.state(connection.source, 'addRules'))
              store.getState().addTransition(connection.source, connection.target)
          }}
        >
          <AutoFit count={nodes.length} root={wrapper} />
          <Background gap={24} size={1.5} />
          <Controls showInteractive={false} showFitView={false}>
            <FitAllButton root={wrapper} />
          </Controls>
        </ReactFlow>
      </LabelSizeContext.Provider>
      <WheelHint visible={wheelHint} />
    </div>
  )
}

/**
 * Touch (tester feedback, ADR-045): one finger on the empty diagram scrolls the page instead of
 * moving the diagram; two fingers still zoom and move it. A single finger never reaches the pan and
 * zoom handler (stopped while capturing); with the second finger that handler sees both touches,
 * because it reads all touches of the event. CSS lets the browser scroll the pane
 * (`touch-action: pan-x pan-y`). Nodes, rules and handles keep their own dragging.
 */
function useOneFingerScroll(wrapper: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const element = wrapper.current
    if (element === null) return
    const onTouchStart = (event: TouchEvent) => {
      const onPane = event.target instanceof Element && event.target.classList.contains('react-flow__pane')
      if (onPane && event.touches.length === 1) event.stopPropagation()
    }
    element.addEventListener('touchstart', onTouchStart, { capture: true, passive: true })
    return () => {
      element.removeEventListener('touchstart', onTouchStart, { capture: true })
    }
  }, [wrapper])
}
