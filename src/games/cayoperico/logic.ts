export const PRINT_COUNT = 8
export const ROW_COUNT = 8
export const INITIAL_TIME_MS = 300_000
export const LOADING_MS = 2_500
export const PROCESSING_MS = 1_200
export const MATCH_MS = 1_950
export const EXIT_MS = 3_200

export type Phase = 'loading' | 'playing' | 'processing' | 'matched' | 'exit' | 'timeout'
export type Round = { target: number; initialSlices: number[]; scrambledRows: number[] }
export type CloneState = {
  rounds: [Round, Round]
  roundIndex: 0 | 1
  slices: number[]
  selectedRow: number
  phase: Phase
  phaseMs: number
  remainingMs: number
  moveVersion: number
  hitVersion: number
}
export type CloneAction =
  | { type: 'advance'; elapsedMs: number }
  | { type: 'select-row'; row: number }
  | { type: 'move-row'; direction: -1 | 1 }
  | { type: 'turn'; direction: -1 | 1 }

function pickIndex(rng: () => number, count: number) {
  return Math.min(count - 1, Math.max(0, Math.floor(rng() * count)))
}

function shuffle<T>(items: T[], rng: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = pickIndex(rng, i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function createRound(target: number, rng: () => number = Math.random): Round {
  const scrambledRows = shuffle(Array.from({ length: ROW_COUNT }, (_, i) => i), rng).slice(0, 3)
  const initialSlices = Array.from({ length: ROW_COUNT }, (_, row) => row)
  for (const row of scrambledRows) {
    const other = pickIndex(rng, PRINT_COUNT - 1)
    initialSlices[row] = other >= row ? other + 1 : other
  }
  return { target, initialSlices, scrambledRows }
}

export function createInitialState(rng: () => number = Math.random): CloneState {
  const candidates = shuffle(Array.from({ length: PRINT_COUNT }, (_, i) => i), rng)
  const rounds: [Round, Round] = [createRound(candidates[0], rng), createRound(candidates[1], rng)]
  return {
    rounds,
    roundIndex: 0,
    slices: [...rounds[0].initialSlices],
    selectedRow: 0,
    phase: 'loading',
    phaseMs: 0,
    remainingMs: INITIAL_TIME_MS,
    moveVersion: 0,
    hitVersion: 0,
  }
}

export function allRowsMatch(slices: readonly number[]) {
  return slices.length === ROW_COUNT && slices.every((slice, row) => slice === row)
}

export function formatClock(ms: number) {
  const centiseconds = Math.max(0, Math.ceil(ms / 10))
  const minutes = Math.floor(centiseconds / 6_000)
  const seconds = Math.floor(centiseconds / 100) % 60
  const fraction = centiseconds % 100
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(fraction).padStart(2, '0')}`
}

export function cloneReducer(state: CloneState, action: CloneAction): CloneState {
  if (action.type === 'advance') {
    const elapsedMs = Math.max(0, action.elapsedMs)
    if (state.phase === 'loading' && state.phaseMs + elapsedMs >= LOADING_MS)
      return { ...state, phase: 'playing', phaseMs: 0 }
    if (state.phase === 'playing') {
      const remainingMs = Math.max(0, state.remainingMs - elapsedMs)
      return remainingMs === 0
        ? { ...state, remainingMs, phase: 'timeout', phaseMs: 0 }
        : { ...state, remainingMs }
    }
    if (state.phase === 'processing' && state.phaseMs + elapsedMs >= PROCESSING_MS)
      return { ...state, phase: 'matched', phaseMs: 0 }
    if (state.phase === 'matched' && state.phaseMs + elapsedMs >= MATCH_MS) {
      if (state.roundIndex === 1) return { ...state, phase: 'exit', phaseMs: 0 }
      return {
        ...state,
        roundIndex: 1,
        slices: [...state.rounds[1].initialSlices],
        selectedRow: 0,
        phase: 'playing',
        phaseMs: 0,
      }
    }
    if (state.phase === 'loading' || state.phase === 'processing' || state.phase === 'matched' || state.phase === 'exit')
      return { ...state, phaseMs: state.phaseMs + elapsedMs }
    return state
  }

  if (state.phase !== 'playing') return state
  if (action.type === 'select-row') {
    if (action.row < 0 || action.row >= ROW_COUNT || action.row === state.selectedRow) return state
    return { ...state, selectedRow: action.row, moveVersion: state.moveVersion + 1 }
  }
  if (action.type === 'move-row') {
    const selectedRow = (state.selectedRow + action.direction + ROW_COUNT) % ROW_COUNT
    return { ...state, selectedRow, moveVersion: state.moveVersion + 1 }
  }
  if (action.type === 'turn') {
    const slices = [...state.slices]
    slices[state.selectedRow] = (slices[state.selectedRow] + action.direction + ROW_COUNT) % ROW_COUNT
    const complete = allRowsMatch(slices)
    return {
      ...state,
      slices,
      phase: complete ? 'processing' : 'playing',
      phaseMs: 0,
      moveVersion: state.moveVersion + 1,
      hitVersion: complete ? state.hitVersion + 1 : state.hitVersion,
    }
  }
  return state
}

