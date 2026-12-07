import { SOURCE_ROWS, TARGET_ROWS, TIMING } from './designTokens'

export type Multiplier = 1 | 2 | 10
export type GridPoint = { col: number; row: number }
export type Puzzle = {
  inputs: readonly [number, number, number]
  multipliers: readonly [Multiplier, Multiplier, Multiplier]
  target: number
  solution: readonly [number, number, number]
}
export type Connection = {
  source: number
  target: number
  path: GridPoint[]
  order: number
}
export type EditingConnection = {
  source: number
  path: GridPoint[]
}
export type Phase =
  'intro' | 'playing' | 'matched' | 'transition' | 'success' | 'failure'
export type VoltLabState = {
  phase: Phase
  phaseMs: number
  puzzle: Puzzle
  connections: Connection[]
  editing: EditingConnection | null
  selectedSource: number
  remainingMs: number
  penalizedSignature: string | null
  nextOrder: number
  wireFlash: { source: number; remainingMs: number } | null
}
export type Direction = 'left' | 'right' | 'up' | 'down'
export type VoltLabAction =
  | { type: 'advance'; elapsedMs: number }
  | { type: 'select-source'; source: number }
  | { type: 'begin' }
  | { type: 'move'; direction: Direction }
  | { type: 'select-target'; target: number }
  | { type: 'commit' }
  | { type: 'back' }

export const SAMPLE_PUZZLE: Puzzle = {
  inputs: [5, 6, 9],
  multipliers: [2, 1, 1],
  target: 29,
  solution: [1, 2, 0],
}

const multiplierPool = [1, 2, 10] as const

function randomIndex(length: number, random: () => number) {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)))
}

function shuffle<T>(values: readonly T[], random: () => number) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index--) {
    const other = randomIndex(index + 1, random)
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

export function generatePuzzle(random: () => number = Math.random): Puzzle {
  const inputs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, 3) as [
    number,
    number,
    number,
  ]
  const multipliers: [Multiplier, Multiplier, Multiplier] = [
    multiplierPool[randomIndex(3, random)],
    multiplierPool[randomIndex(3, random)],
    multiplierPool[randomIndex(3, random)],
  ]
  if (multipliers.every((value) => value === multipliers[0])) {
    const current = multiplierPool.indexOf(multipliers[2])
    multipliers[2] =
      multiplierPool[
        (current + 1 + randomIndex(2, random)) % multiplierPool.length
      ]
  }
  const solution = shuffle([0, 1, 2], random) as [number, number, number]
  const target = inputs.reduce(
    (sum, value, source) => sum + value * multipliers[solution[source]],
    0,
  )
  return { inputs, multipliers, target, solution }
}

export function createInitialState(
  puzzle = generatePuzzle(),
  phase: Phase = 'intro',
): VoltLabState {
  return {
    phase,
    phaseMs: 0,
    puzzle,
    connections: [],
    editing: null,
    selectedSource: 0,
    remainingMs: TIMING.batteryMs,
    penalizedSignature: null,
    nextOrder: 0,
    wireFlash: null,
  }
}

export function resultFor(puzzle: Puzzle, connections: readonly Connection[]) {
  return connections.reduce(
    (sum, connection) =>
      sum +
      puzzle.inputs[connection.source] * puzzle.multipliers[connection.target],
    0,
  )
}

export function connectionSignature(connections: readonly Connection[]) {
  return [...connections]
    .sort((a, b) => a.source - b.source)
    .map(({ source, target }) => `${source}:${target}`)
    .join('|')
}

export function isSolved(puzzle: Puzzle, connections: readonly Connection[]) {
  return (
    connections.length === 3 && resultFor(puzzle, connections) === puzzle.target
  )
}

export function pathTarget(path: readonly GridPoint[]) {
  const point = path.at(-1)
  if (!point || point.col !== 12) return -1
  return TARGET_ROWS.findIndex((row) => row === point.row)
}

function samePoint(a: GridPoint, b: GridPoint) {
  return a.col === b.col && a.row === b.row
}
// Routing affects presentation only. Stable endpoint/puzzle seeds avoid flicker on ticks.
// This is a video-informed approximation, not a recovered Rockstar algorithm.
export function automaticPath(
  source: number,
  target: number,
  connections: readonly Connection[] = [],
  seed = 0,
): GridPoint[] {
  const start = SOURCE_ROWS[source]
  const end = TARGET_ROWS[target]
  const variant = Math.abs(seed + source * 7 + target * 11)
  const preferredBends = start === end ? 0 : Math.abs(start - end) === 8 || variant % 3 === 0 ? 4 : 2
  const candidates: { path: GridPoint[]; bends: number }[] = []
  const add = (points: GridPoint[], bends: number) => candidates.push({ path: expandPath(points), bends })
  if (start === end) add([{ col: 0, row: start }, { col: 12, row: end }], 0)
  for (let offset = 0; offset < 7; offset++) {
    const lane = 3 + (variant + offset) % 7
    if (start !== end) add([
      { col: 0, row: start }, { col: lane, row: start },
      { col: lane, row: end }, { col: 12, row: end },
    ], 2)
  }
  for (const middle of [2, 6, 1, 7]) {
    if (middle === start || middle === end) continue
    const first = 3 + variant % 3
    const last = 8 + variant % 3
    add([
      { col: 0, row: start }, { col: first, row: start },
      { col: first, row: middle }, { col: last, row: middle },
      { col: last, row: end }, { col: 12, row: end },
    ], 4)
  }
  const edge = (a: GridPoint, b: GridPoint) =>
    [a, b].map(p => `${p.col}:${p.row}`).sort().join('|')
  const occupied = new Set(connections.flatMap(c =>
    c.path.slice(1).map((p, i) => edge(c.path[i], p))))
  const score = ({ path, bends }: typeof candidates[number]) => {
    const overlap = path.slice(1).reduce((sum, p, i) => sum + Number(occupied.has(edge(path[i], p))), 0)
    return overlap * 20 + Math.abs(bends - preferredBends) * 3 + path.length * 0.02
  }
  return candidates.reduce((best, candidate) => score(candidate) < score(best) ? candidate : best).path
}

// The live meter includes the current trial link; completion and penalties use committed links.
export function previewResultFor(state: VoltLabState) {
  const confirmed = resultFor(state.puzzle, state.connections)
  const target = state.editing ? pathTarget(state.editing.path) : -1
  return target < 0 || !state.editing ? confirmed :
    confirmed + state.puzzle.inputs[state.editing.source] * state.puzzle.multipliers[target]
}

function begin(state: VoltLabState): VoltLabState {
  if (state.editing) return state
  const existing = state.connections.find(
    (c) => c.source === state.selectedSource,
  )
  const connections = state.connections.filter(
    (c) => c.source !== state.selectedSource,
  )
  const target =
    existing?.target ??
    [0, 1, 2].find((t) => !connections.some((c) => c.target === t))
  if (target === undefined) return state
  return {
    ...state,
    connections,
    wireFlash: state.wireFlash?.source === state.selectedSource ? null : state.wireFlash,
    editing: {
      source: state.selectedSource,
      path: automaticPath(state.selectedSource, target, connections, state.puzzle.target),
    },
  }
}
function selectTarget(state: VoltLabState, target: number): VoltLabState {
  if (
    !state.editing ||
    target < 0 ||
    target > 2 ||
    state.connections.some((c) => c.target === target)
  )
    return state
  if (pathTarget(state.editing.path) === target) return state
  return {
    ...state,
    editing: {
      source: state.editing.source,
      path: automaticPath(state.editing.source, target, state.connections, state.puzzle.target),
    },
  }
}
function commit(state: VoltLabState): VoltLabState {
  const editing = state.editing
  if (!editing) return begin(state)
  const target = pathTarget(editing.path)
  if (
    target < 0 ||
    state.connections.some((connection) => connection.target === target)
  )
    return state
  if (
    state.connections.some((connection) => connection.source === editing.source)
  )
    return state

  const connections = [
    ...state.connections,
    {
      source: editing.source,
      target,
      path: editing.path,
      order: state.nextOrder,
    },
  ]
  const nextSource =
    [0, 1, 2].find(
      (source) =>
        !connections.some((connection) => connection.source === source),
    ) ?? editing.source
  const base: VoltLabState = {
    ...state,
    connections,
    editing: null,
    selectedSource: nextSource,
    nextOrder: state.nextOrder + 1,
    wireFlash: { source: editing.source, remainingMs: TIMING.wireFlashMs },
  }
  if (connections.length < 3) return base
  if (isSolved(state.puzzle, connections))
    return { ...base, phase: 'matched', phaseMs: 0 }

  const signature = connectionSignature(connections)
  if (signature === state.penalizedSignature) return base
  const remainingMs = Math.max(
    0,
    state.remainingMs - TIMING.invalidSumPenaltyMs,
  )
  return {
    ...base,
    remainingMs,
    penalizedSignature: signature,
    phase: remainingMs === 0 ? 'failure' : 'playing',
    phaseMs: remainingMs === 0 ? 0 : state.phaseMs,
  }
}

function back(state: VoltLabState): VoltLabState {
  if (state.editing) {
    return { ...state, editing: null }
  }
  const latest = state.connections.reduce<Connection | null>(
    (found, connection) =>
      !found || connection.order > found.order ? connection : found,
    null,
  )
  if (!latest) return state
  return {
    ...state,
    connections: state.connections.filter(
      (connection) => connection !== latest,
    ),
    editing: { source: latest.source, path: latest.path },
    selectedSource: latest.source,
    wireFlash: state.wireFlash?.source === latest.source ? null : state.wireFlash,
  }
}

function advance(state: VoltLabState, elapsedMs: number): VoltLabState {
  if (
    !Number.isFinite(elapsedMs) ||
    elapsedMs <= 0
  )
    return state
  if (state.phase === 'success' || state.phase === 'failure')
    return { ...state, phaseMs: Math.min(TIMING.introMs, state.phaseMs + elapsedMs) }
  let next = state
  let remaining = elapsedMs
  while (remaining > 0) {
    if (next.phase === 'intro') {
      const step = Math.min(remaining, TIMING.introMs - next.phaseMs)
      next = { ...next, phaseMs: next.phaseMs + step }
      remaining -= step
      if (next.phaseMs >= TIMING.introMs)
        next = { ...next, phase: 'playing', phaseMs: 0 }
    } else if (next.phase === 'playing') {
      const step = Math.min(remaining, next.remainingMs)
      const flashMs = Math.max(0, (next.wireFlash?.remainingMs ?? 0) - step)
      next = {
        ...next,
        phaseMs: next.phaseMs + step,
        remainingMs: next.remainingMs - step,
        wireFlash: next.wireFlash && flashMs > 0
          ? { ...next.wireFlash, remainingMs: flashMs } : null,
      }
      remaining -= step
      if (next.remainingMs === 0)
        return { ...next, phase: 'failure', phaseMs: 0 }
    } else if (next.phase === 'matched') {
      const step = Math.min(remaining, TIMING.matchedHoldMs - next.phaseMs)
      next = { ...next, phaseMs: next.phaseMs + step }
      remaining -= step
      if (next.phaseMs >= TIMING.matchedHoldMs)
        next = { ...next, phase: 'transition', phaseMs: 0 }
    } else if (next.phase === 'transition') {
      const step = Math.min(remaining, TIMING.transitionMs - next.phaseMs)
      next = { ...next, phaseMs: next.phaseMs + step }
      remaining -= step
      if (next.phaseMs >= TIMING.transitionMs)
        return { ...next, phase: 'success', phaseMs: 0 }
    }
  }
  return next
}

export function voltLabReducer(
  state: VoltLabState,
  action: VoltLabAction,
): VoltLabState {
  if (action.type === 'advance') return advance(state, action.elapsedMs)
  if (state.phase !== 'playing') return state
  switch (action.type) {
    case 'select-source':
      return action.source >= 0 && action.source < 3 && !state.editing
        ? { ...state, selectedSource: action.source }
        : state
    case 'begin':
      return begin(state)
    case 'move': {
      if (action.direction !== 'up' && action.direction !== 'down') return state
      const delta = action.direction === 'up' ? -1 : 1
      if (!state.editing)
        return {
          ...state,
          selectedSource: (state.selectedSource + delta + 3) % 3,
        }
      const current = pathTarget(state.editing.path)
      for (let step = 1; step <= 3; step++) {
        const target = (current + delta * step + 6) % 3
        if (!state.connections.some((c) => c.target === target))
          return selectTarget(state, target)
      }
      return state
    }
    case 'select-target':
      return selectTarget(state, action.target)
    case 'commit':
      return commit(state)
    case 'back':
      return back(state)
  }
}

export function expandPath(points: readonly GridPoint[]) {
  if (points.length < 2) return [...points]
  const result: GridPoint[] = [{ ...points[0] }]
  for (let index = 1; index < points.length; index++) {
    const target = points[index]
    let current = result.at(-1)!
    if (current.col !== target.col && current.row !== target.row)
      throw new Error('VOLTlab path segments must be orthogonal')
    while (!samePoint(current, target)) {
      current = {
        col: current.col + Math.sign(target.col - current.col),
        row: current.row + Math.sign(target.row - current.row),
      }
      result.push(current)
    }
  }
  return result
}
