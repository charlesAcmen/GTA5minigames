import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { CircuitBoard } from './CircuitBoard'
import { automaticPath, createInitialState, SAMPLE_PUZZLE, voltLabReducer } from './logic'
import { TIMING } from './designTokens'

function boardMarkup(state: ReturnType<typeof createInitialState>) {
  return renderToStaticMarkup(
    <CircuitBoard state={state} exitProgress={0} transitionProgress={0}
      svgRef={null} onPointerDown={() => {}} />,
  )
}

it('dismisses the opening explanation after five seconds without bringing it back on undo', () => {
  let state = createInitialState(SAMPLE_PUZZLE, 'playing')
  expect(boardMarkup(state)).toContain('To bypass the system')
  state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.tutorialMs })
  expect(boardMarkup(state)).not.toContain('To bypass the system')
  state = voltLabReducer(state, { type: 'begin' })
  state = voltLabReducer(state, { type: 'back' })
  expect(boardMarkup(state)).not.toContain('To bypass the system')
})

it('keeps previews steady, flashes a confirmed wire, then restores full visibility', () => {
  let state = voltLabReducer(createInitialState(SAMPLE_PUZZLE, 'playing'), { type: 'begin' })
  state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.wireFlashHalfPeriodMs })
  expect(boardMarkup(state)).not.toContain('opacity="0.12" filter="url(#wireGlow)"')
  state = voltLabReducer(state, { type: 'commit' })
  state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.wireFlashHalfPeriodMs })
  expect(boardMarkup(state)).toContain('opacity="0.12" filter="url(#wireGlow)"')
  state = voltLabReducer(state, { type: 'advance', elapsedMs: TIMING.wireFlashMs })
  expect(boardMarkup(state)).toContain('opacity="1" filter="url(#wireGlow)"')
})

it('flashes all three successful links together before leaving the board', () => {
  const state = {
    ...createInitialState(SAMPLE_PUZZLE, 'matched'),
    phaseMs: TIMING.wireFlashHalfPeriodMs,
    connections: SAMPLE_PUZZLE.solution.map((target, source) => ({
      source, target, order: source, path: automaticPath(source, target),
    })),
  }
  expect(boardMarkup(state).match(/opacity="0.12" filter="url\(#wireGlow\)"/g)).toHaveLength(3)
})

it('renders the live trial sum before a link is confirmed', () => {
  const state = voltLabReducer(createInitialState(SAMPLE_PUZZLE, 'playing'), { type: 'commit' })
  const markup = renderToStaticMarkup(
    <CircuitBoard state={state} exitProgress={0} transitionProgress={0}
      svgRef={null} onPointerDown={() => {}} />,
  )
  expect(markup).toContain('RESULT 010')
  expect(state.connections).toHaveLength(0)
})

it('shows success guidance instead of an incorrect-sum warning during the matched hold', () => {
  const state = {
    ...createInitialState(SAMPLE_PUZZLE, 'matched'),
    connections: SAMPLE_PUZZLE.solution.map((target, source) => ({
      source, target, order: source, path: automaticPath(source, target),
    })),
  }
  const markup = renderToStaticMarkup(
    <CircuitBoard state={state} exitProgress={0} transitionProgress={0}
      svgRef={null} onPointerDown={() => {}} />,
  )
  expect(markup).toContain('Target voltage matched.')
  expect(markup).not.toContain('incorrect sum.')
})
