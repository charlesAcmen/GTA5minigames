import { describe, expect, it } from 'vitest'
import { createSeededRandom } from '../../test/seededRandom'
import {
  EXIT_MS,
  LOADING_MS,
  MATCH_MS,
  PROCESSING_MS,
  allRowsMatch,
  cloneReducer,
  createInitialState,
} from './logic'

describe('Cayo Perico print cloner', () => {
  it('draws two different prints and starts each with exactly three wrong rows', () => {
    for (let seed = 0; seed < 100; seed++) {
      const state = createInitialState(createSeededRandom(seed))
      expect(state.rounds[0].target).not.toBe(state.rounds[1].target)
      for (const round of state.rounds) {
        expect(round.initialSlices.filter((slice, row) => slice !== row)).toHaveLength(3)
        expect(new Set(round.scrambledRows).size).toBe(3)
      }
    }
  })

  it('processes immediately on the eighth match and exits only after both matches', () => {
    let state = createInitialState(createSeededRandom(42))
    state = cloneReducer(state, { type: 'advance', elapsedMs: LOADING_MS })
    expect(state.phase).toBe('playing')

    for (const roundIndex of [0, 1] as const) {
      const target = state.rounds[roundIndex].target
      const wrongRows = state.rounds[roundIndex].scrambledRows
      for (let i = 0; i < wrongRows.length; i++) {
        const row = wrongRows[i]
        state = cloneReducer(state, { type: 'select-row', row })
        while (state.slices[row] !== row) {
          state = cloneReducer(state, { type: 'turn', direction: 1 })
        }
        expect(state.rounds[roundIndex].target).toBe(target)
        expect(state.phase).toBe(i === wrongRows.length - 1 ? 'processing' : 'playing')
      }
      expect(allRowsMatch(state.slices)).toBe(true)
      state = cloneReducer(state, { type: 'advance', elapsedMs: PROCESSING_MS })
      expect(state.phase).toBe('matched')
      state = cloneReducer(state, { type: 'advance', elapsedMs: MATCH_MS })
      expect(state.phase).toBe(roundIndex === 0 ? 'playing' : 'exit')
    }
    expect(state.phase).toBe('exit')
    state = cloneReducer(state, { type: 'advance', elapsedMs: EXIT_MS })
    expect(state.phaseMs).toBe(EXIT_MS)
  })
})
