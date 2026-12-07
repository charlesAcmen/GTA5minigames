import { describe, expect, it } from 'vitest'
import { TIMING } from './designTokens'
import {
  SAMPLE_PUZZLE,
  automaticPath,
  previewResultFor,
  createInitialState,
  generatePuzzle,
  isSolved,
  resultFor,
  voltLabReducer,
} from './logic'
import type { Connection, GridPoint, VoltLabState } from './logic'

function route(
  state: VoltLabState,
  source: number,
  points: readonly GridPoint[],
) {
  let next = voltLabReducer(state, { type: 'select-source', source })
  next = voltLabReducer(next, { type: 'begin' })
  const target = [0, 4, 8].indexOf(points.at(-1)!.row)
  next = voltLabReducer(next, { type: 'select-target', target })
  return voltLabReducer(next, { type: 'commit' })
}

const redTop = [
  { col: 0, row: 4 },
  { col: 5, row: 4 },
  { col: 5, row: 0 },
  { col: 12, row: 0 },
]
const blueBottom = [
  { col: 0, row: 8 },
  { col: 12, row: 8 },
]
const orangeMiddle = [
  { col: 0, row: 0 },
  { col: 6, row: 0 },
  { col: 6, row: 4 },
  { col: 12, row: 4 },
]

describe('VOLTlab routing and scoring', () => {
  it('starts a one-second flash only when confirming, never while previewing or rerouting', () => {
    let state = voltLabReducer(createInitialState(SAMPLE_PUZZLE, 'playing'), { type: 'begin' })
    expect(state.wireFlash).toBeNull()
    state = voltLabReducer(state, { type: 'select-target', target: 1 })
    expect(state.wireFlash).toBeNull()
    state = voltLabReducer(state, { type: 'commit' })
    expect(state.wireFlash).toEqual({ source: 0, remainingMs: 1000 })
    state = voltLabReducer(state, { type: 'advance', elapsedMs: 999 })
    expect(state.wireFlash).toEqual({ source: 0, remainingMs: 1 })
    expect(state.phaseMs).toBe(999)
    state = voltLabReducer(state, { type: 'advance', elapsedMs: 1 })
    expect(state.wireFlash).toBeNull()
    state = voltLabReducer(state, { type: 'back' })
    expect(state.editing?.source).toBe(0)
    expect(state.wireFlash).toBeNull()
    expect(state.phaseMs).toBe(1000)
  })

  it('plays and caps the terminal animation without changing the result', () => {
    for (const phase of ['success', 'failure'] as const) {
      let state = createInitialState(SAMPLE_PUZZLE, phase)
      state = voltLabReducer(state, { type: 'advance', elapsedMs: 500 })
      expect(state.phase).toBe(phase)
      expect(state.phaseMs).toBe(500)
      state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.introMs * 2 })
      expect(state.phaseMs).toBe(TIMING.introMs)
      expect(voltLabReducer(state, { type: 'commit' })).toBe(state)
    }
  })

  it('starts the failure animation at zero when a wrong-sum penalty exhausts the battery', () => {
    let state = { ...createInitialState(SAMPLE_PUZZLE, 'playing'), phaseMs: 50_000, remainingMs: 1 }
    state = route(route(route(state, 1, redTop), 2, blueBottom), 0, orangeMiddle)
    expect(state.phase).toBe('failure')
    expect(state.phaseMs).toBe(0)
    state = voltLabReducer(state, { type: 'advance', elapsedMs: 100 })
    expect(state.phaseMs).toBe(100)
  })

  it('holds three successful connections for the full flash duration before transitioning', () => {
    let state = createInitialState(SAMPLE_PUZZLE, 'playing')
    for (let source = 0; source < 3; source++) {
      state = voltLabReducer(state, { type: 'select-source', source })
      state = voltLabReducer(state, { type: 'begin' })
      state = voltLabReducer(state, { type: 'select-target', target: SAMPLE_PUZZLE.solution[source] })
      state = voltLabReducer(state, { type: 'commit' })
    }
    expect(state.phase).toBe('matched')
    state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.matchedHoldMs - 1 })
    expect(state.phase).toBe('matched')
    expect(state.remainingMs).toBe(TIMING.batteryMs)
    state = voltLabReducer(state, { type: 'advance', elapsedMs: 1 })
    expect(state.phase).toBe('transition')
    state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.transitionMs })
    expect(state.phase).toBe('success')
  })
  it('updates the trial meter without accepting a link or applying a penalty', () => {
    let state = createInitialState(SAMPLE_PUZZLE, 'playing')
    state = voltLabReducer(state, { type: 'commit' })
    expect(previewResultFor(state)).toBe(10)
    state = voltLabReducer(state, { type: 'move', direction: 'down' })
    expect(previewResultFor(state)).toBe(5)
    expect(state.connections).toHaveLength(0)
    expect(state.remainingMs).toBe(TIMING.batteryMs)
    state = voltLabReducer(state, { type: 'commit' })
    expect(previewResultFor(state)).toBe(5)
    state = voltLabReducer(state, { type: 'back' })
    expect(previewResultFor(state)).toBe(5)
    state = voltLabReducer(state, { type: 'back' })
    expect(previewResultFor(state)).toBe(0)
  })

  it('ignores horizontal navigation', () => {
    const state = createInitialState(SAMPLE_PUZZLE, 'playing')
    expect(voltLabReducer(state, { type: 'move', direction: 'left' })).toBe(state)
    expect(voltLabReducer(state, { type: 'move', direction: 'right' })).toBe(state)
  })

  it('keeps all route variants stable, orthogonal and within the board', () => {
    const bends = new Set<number>()
    for (let source = 0; source < 3; source++) for (let target = 0; target < 3; target++) {
      const path = automaticPath(source, target)
      expect(automaticPath(source, target)).toEqual(path)
      expect(path[0]).toEqual({ col: 0, row: source * 4 })
      expect(path.at(-1)).toEqual({ col: 12, row: target * 4 })
      let turns = 0
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i]
        expect(Math.abs(a.col - b.col) + Math.abs(a.row - b.row)).toBe(1)
        expect(b.col >= 0 && b.col <= 12 && b.row >= 0 && b.row <= 8).toBe(true)
        if (i > 1 && (path[i - 2].col === a.col) !== (a.col === b.col)) turns++
      }
      bends.add(turns)
    }
    expect([...bends].sort()).toEqual([0, 2, 4])
  })
  it('counts only committed links through 000 → 012 → 021 → 026', () => {
    let state = createInitialState(SAMPLE_PUZZLE, 'playing')
    state = voltLabReducer(state, { type: 'select-source', source: 1 })
    state = voltLabReducer(state, { type: 'begin' })
    state = voltLabReducer(state, { type: 'move', direction: 'right' })
    expect(resultFor(state.puzzle, state.connections)).toBe(0)
    state = voltLabReducer(state, { type: 'back' })
    state = voltLabReducer(state, { type: 'back' })
    state = route(state, 1, redTop)
    expect(resultFor(state.puzzle, state.connections)).toBe(12)
    state = route(state, 2, blueBottom)
    expect(resultFor(state.puzzle, state.connections)).toBe(21)
    state = route(state, 0, orangeMiddle)
    expect(resultFor(state.puzzle, state.connections)).toBe(26)
    expect(state.phase).toBe('playing')
  })

  it('undoes the latest link for rerouting and reaches 029', () => {
    let state = createInitialState(SAMPLE_PUZZLE, 'playing')
    state = route(
      route(route(state, 1, redTop), 2, blueBottom),
      0,
      orangeMiddle,
    )
    state = voltLabReducer(state, { type: 'back' })
    expect(state.editing?.source).toBe(0)
    state = voltLabReducer(state, { type: 'back' })
    while (state.editing) state = voltLabReducer(state, { type: 'back' })
    state = voltLabReducer(state, { type: 'back' })
    while (state.editing) state = voltLabReducer(state, { type: 'back' })
    state = voltLabReducer(state, { type: 'back' })
    while (state.editing) state = voltLabReducer(state, { type: 'back' })
    state = route(state, 0, orangeMiddle)
    state = route(state, 1, [
      { col: 0, row: 4 },
      { col: 4, row: 4 },
      { col: 4, row: 8 },
      { col: 12, row: 8 },
    ])
    state = route(state, 2, [
      { col: 0, row: 8 },
      { col: 7, row: 8 },
      { col: 7, row: 6 },
      { col: 10, row: 6 },
      { col: 10, row: 0 },
      { col: 12, row: 0 },
    ])
    expect(resultFor(state.puzzle, state.connections)).toBe(29)
    expect(state.phase).toBe('matched')
  })

  it('routes to endpoints automatically and skips occupied modifiers', () => {
    let state = route(createInitialState(SAMPLE_PUZZLE, 'playing'), 1, redTop)
    state = voltLabReducer(state, { type: 'select-source', source: 0 })
    state = voltLabReducer(state, { type: 'begin' })
    expect(state.editing?.path.at(-1)).toEqual({ col: 12, row: 4 })
    const occupied = voltLabReducer(state, { type: 'select-target', target: 0 })
    expect(occupied).toBe(state)
    state = voltLabReducer(state, { type: 'move', direction: 'down' })
    expect(state.editing?.path.at(-1)).toEqual({ col: 12, row: 8 })
    state = voltLabReducer(state, { type: 'back' })
    expect(state.editing).toBeNull()
    expect(state.connections).toHaveLength(1)
  })

  it('penalizes each unchanged complete wrong assignment only once', () => {
    let state = createInitialState(SAMPLE_PUZZLE, 'playing')
    state = route(
      route(route(state, 1, redTop), 2, blueBottom),
      0,
      orangeMiddle,
    )
    expect(state.remainingMs).toBe(
      TIMING.batteryMs - TIMING.invalidSumPenaltyMs,
    )
    const unchanged = voltLabReducer(state, { type: 'commit' })
    expect(unchanged.remainingMs).toBe(state.remainingMs)
  })

  it('fails on battery depletion and locks both terminal states', () => {
    let failure = createInitialState(SAMPLE_PUZZLE, 'playing')
    failure = voltLabReducer(failure, {
      type: 'advance',
      elapsedMs: TIMING.batteryMs,
    })
    expect(failure.phase).toBe('failure')
    expect(voltLabReducer(failure, { type: 'begin' })).toEqual(failure)

    const solvedConnections: Connection[] = [
      { source: 0, target: 1, path: [], order: 0 },
      { source: 1, target: 2, path: [], order: 1 },
      { source: 2, target: 0, path: [], order: 2 },
    ]
    expect(isSolved(SAMPLE_PUZZLE, solvedConnections)).toBe(true)
    const matched = {
      ...createInitialState(SAMPLE_PUZZLE, 'matched'),
      connections: solvedConnections,
    }
    const success = voltLabReducer(matched, {
      type: 'advance',
      elapsedMs: TIMING.matchedHoldMs + TIMING.transitionMs,
    })
    expect(success.phase).toBe('success')
    expect(voltLabReducer(success, { type: 'back' })).toEqual(success)
  })
})

describe('VOLTlab puzzle generation', () => {
  it('builds solvable seeded puzzles, including repeated multiplier layouts', () => {
    let seed = 0x51f15e
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 0x100000000
    }
    let sawRepeatedMultiplier = false
    for (let index = 0; index < 500; index++) {
      const puzzle = generatePuzzle(random)
      expect(new Set(puzzle.inputs).size).toBe(3)
      expect(puzzle.inputs.every((value) => value >= 1 && value <= 9)).toBe(
        true,
      )
      expect(
        puzzle.multipliers.every(
          (value) => value === 1 || value === 2 || value === 10,
        ),
      ).toBe(true)
      expect(new Set(puzzle.multipliers).size).toBeGreaterThan(1)
      if (new Set(puzzle.multipliers).size === 2) sawRepeatedMultiplier = true
      const connections = puzzle.solution.map((target, source) => ({
        source,
        target,
        path: [],
        order: source,
      }))
      expect(isSolved(puzzle, connections)).toBe(true)
    }
    expect(sawRepeatedMultiplier).toBe(true)
  })

  it('accepts every assignment whose sum matches the target', () => {
    const alternatives: Connection[] = [
      { source: 0, target: 2, path: [], order: 0 },
      { source: 1, target: 1, path: [], order: 1 },
      { source: 2, target: 0, path: [], order: 2 },
    ]
    expect(resultFor(SAMPLE_PUZZLE, alternatives)).toBe(29)
    expect(isSolved(SAMPLE_PUZZLE, alternatives)).toBe(true)
  })
})
