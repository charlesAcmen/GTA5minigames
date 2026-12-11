import { useEffect, useReducer, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useGameAudio } from '../../audio/useGameAudio'
import { bindGameInput, useGameLoop } from '../../runtime/gameHooks'
import type { GameProps } from '../types'
import { CircuitBoard } from './CircuitBoard'
import { GRID_Y, SOURCE_ROWS, TARGET_ROWS, TIMING } from './designTokens'
import {
  SAMPLE_PUZZLE,
  connectionSignature,
  createInitialState,
  expandPath,
  voltLabReducer,
} from './logic'
import type { Connection, GridPoint, Phase, VoltLabState } from './logic'
import styles from './VoltLab.module.css'
import { IntroScreen, TerminalScreen } from './Transitions'

const directions = {
  arrowup: 'up',
  arrowdown: 'down',
} as const

const route26 = [
  {
    source: 1,
    target: 0,
    points: [
      { col: 0, row: 4 },
      { col: 5, row: 4 },
      { col: 5, row: 2 },
      { col: 8, row: 2 },
      { col: 8, row: 0 },
      { col: 12, row: 0 },
    ],
  },
  {
    source: 2,
    target: 2,
    points: [
      { col: 0, row: 8 },
      { col: 12, row: 8 },
    ],
  },
  {
    source: 0,
    target: 1,
    points: [
      { col: 0, row: 0 },
      { col: 6, row: 0 },
      { col: 6, row: 4 },
      { col: 12, row: 4 },
    ],
  },
] as const

const route29 = [
  {
    source: 0,
    target: 1,
    points: [
      { col: 0, row: 0 },
      { col: 6, row: 0 },
      { col: 6, row: 4 },
      { col: 12, row: 4 },
    ],
  },
  {
    source: 1,
    target: 2,
    points: [
      { col: 0, row: 4 },
      { col: 4, row: 4 },
      { col: 4, row: 8 },
      { col: 12, row: 8 },
    ],
  },
  {
    source: 2,
    target: 0,
    points: [
      { col: 0, row: 8 },
      { col: 7, row: 8 },
      { col: 7, row: 6 },
      { col: 10, row: 6 },
      { col: 10, row: 0 },
      { col: 12, row: 0 },
    ],
  },
] as const

function connectionsFor(
  routes: readonly {
    source: number
    target: number
    points: readonly GridPoint[]
  }[],
) {
  return routes.map((route, order): Connection => ({
    source: route.source,
    target: route.target,
    path: expandPath(route.points),
    order,
  }))
}

function developmentScene() {
  if (!import.meta.env.DEV) return null
  return new URLSearchParams(window.location.search).get('voltlabScene')
}

function createSceneState(scene: string | null): VoltLabState {
  if (!scene) return createInitialState()
  const aliases: Record<string, string> = {
    startup: 'intro',
    board: 'idle',
    '12': 'red12',
    '21': 'blue21',
    '26': 'orange26',
    reconnect: 'reroute',
    '29': 'green29',
    green: 'green29',
    failed: 'failure',
  }
  const name = aliases[scene] ?? scene
  const base = createInitialState(SAMPLE_PUZZLE, 'playing')
  const wrong = connectionsFor(route26)
  const solved = connectionsFor(route29)
  const withConnections = (
    connections: Connection[],
    phase: Phase = 'playing',
  ): VoltLabState => ({
    ...base,
    phase,
    connections,
    selectedSource: connections.length < 3 ? connections.length : 0,
    nextOrder: connections.length,
  })
  switch (name) {
    case 'intro':
      return { ...base, phase: 'intro', phaseMs: TIMING.introAnimationMs * 0.5 }
    case 'loading':
      return { ...base, phase: 'intro', phaseMs: TIMING.introAnimationMs + TIMING.introLoadingMs * 0.6 }
    case 'red12':
      return withConnections(wrong.slice(0, 1))
    case 'blue21':
      return withConnections(wrong.slice(0, 2))
    case 'orange26':
      return {
        ...withConnections(wrong),
        remainingMs: TIMING.batteryMs - TIMING.invalidSumPenaltyMs,
        penalizedSignature: connectionSignature(wrong),
      }
    case 'reroute':
      return {
        ...withConnections(solved.slice(0, 2)),
        editing: { source: 2, path: solved[2].path.slice(0, -2) },
        selectedSource: 2,
      }
    case 'green29':
      return withConnections(solved, 'matched')
    case 'success':
      return { ...withConnections(solved, 'success'), phaseMs: TIMING.introMs }
    case 'failure':
      return { ...base, phase: 'failure', remainingMs: 0, phaseMs: TIMING.introMs }
    default:
      return base
  }
}

function nearestIndex(values: readonly number[], value: number) {
  return values.reduce(
    (best, candidate, index) =>
      Math.abs(candidate - value) < Math.abs(values[best] - value)
        ? index
        : best,
    0,
  )
}

export function VoltLab({ runtime }: GameProps) {
  const sceneRef = useRef(developmentScene())
  const frozen = sceneRef.current !== null && sceneRef.current !== 'play'
  const [state, dispatch] = useReducer(
    voltLabReducer,
    sceneRef.current,
    createSceneState,
  )
  const stateRef = useRef(state)
  stateRef.current = state
  useGameAudio(runtime, {
    // Matched and transition are still part of the active play; play success once
    // the terminal screen becomes visible, after the existing visual transition.
    phase:
      state.phase === 'success' || state.phase === 'failure'
        ? state.phase
        : 'playing',
    moveToken: `${state.selectedSource}:${
      state.editing?.path.map(({ col, row }) => `${col},${row}`).join(';') ?? ''
    }`,
    hitVersion: state.nextOrder,
    wrongVersion: state.penalizedSignature ?? '',
  })
  const svgRef = useRef<SVGSVGElement>(null)
  const tickRef = useRef(0)
  const escapeStartRef = useRef<number | null>(null)
  const exitedRef = useRef(false)
  const [exitProgress, setExitProgress] = useState(0)
  const [holding, setHolding] = useState(false)
  const needsTick = !frozen && (
    (state.phase !== 'success' && state.phase !== 'failure') || state.phaseMs < TIMING.introMs
  )

  const resetExitHold = () => {
    escapeStartRef.current = null
    setExitProgress(0)
    setHolding(false)
  }

  useGameLoop(
    runtime,
    (elapsedMs) => {
      if (
        !frozen && (
          (stateRef.current.phase !== 'success' && stateRef.current.phase !== 'failure') ||
          stateRef.current.phaseMs < TIMING.introMs
        )
      ) {
        tickRef.current += elapsedMs
        if (
          tickRef.current >= (
            stateRef.current.phase === 'playing' && !stateRef.current.wireFlash ? 100 : 32
          )
        ) {
          dispatch({ type: 'advance', elapsedMs: tickRef.current })
          tickRef.current = 0
        }
      }
      if (escapeStartRef.current !== null) {
        const progress = Math.min(
          1,
          (performance.now() - escapeStartRef.current) / TIMING.exitHoldMs,
        )
        setExitProgress(progress)
        if (progress >= 1 && !exitedRef.current) {
          exitedRef.current = true
          runtime.exit({ outcome: 'quit' })
        }
      }
    },
    needsTick || holding,
  )

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!event.repeat && escapeStartRef.current === null) {
          escapeStartRef.current = performance.now()
          setHolding(true)
        }
        return
      }
      const current = stateRef.current
      if (current.phase === 'success' || current.phase === 'failure') {
        if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
          event.preventDefault()
          if (!exitedRef.current) {
            exitedRef.current = true
            runtime.exit({
              outcome: current.phase === 'success' ? 'success' : 'failure',
            })
          }
        }
        return
      }
      const direction =
        directions[event.key.toLowerCase() as keyof typeof directions]
      if (direction) {
        event.preventDefault()
        dispatch({ type: 'move', direction })
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        !event.repeat
      ) {
        event.preventDefault()
        dispatch({ type: 'commit' })
      } else if (event.key === 'Backspace' && !event.repeat) {
        event.preventDefault()
        dispatch({ type: 'back' })
      }
    }
    const keyUp = (event: KeyboardEvent) => {
      if (event.key === 'Escape') resetExitHold()
    }
    const visibility = () => {
      if (document.hidden) resetExitHold()
    }
    const unbind = bindGameInput(runtime, {keydown:keyDown,keyup:keyUp,blur:resetExitHold,visibilitychange:visibility})
    const stop = () => { unbind(); resetExitHold() }
    runtime.signal.addEventListener('abort',stop,{once:true})
    return () => { stop(); runtime.signal.removeEventListener('abort',stop) }
  }, [runtime])

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    const current = stateRef.current
    if (!svg || !matrix || current.phase !== 'playing') return
    event.preventDefault()
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    )

    if (!current.editing) {
      const source = nearestIndex(
        SOURCE_ROWS.map((row) => GRID_Y[row]),
        point.y,
      )
      if (
        point.x >= 430 &&
        point.x <= 610 &&
        Math.abs(point.y - GRID_Y[SOURCE_ROWS[source]]) <= 72
      ) {
        dispatch({ type: 'select-source', source })
        dispatch({ type: 'begin' })
      }
      return
    }

    const target = nearestIndex(
      TARGET_ROWS.map((row) => GRID_Y[row]),
      point.y,
    )
    if (
      point.x >= 1265 &&
      point.x <= 1470 &&
      Math.abs(point.y - GRID_Y[TARGET_ROWS[target]]) <= 72
    ) {
      dispatch({ type: 'select-target', target })
      // Occupied targets remain rejected by the model, including pointer input.
      if (!current.connections.some((c) => c.target === target))
        dispatch({ type: 'commit' })
    }
  }

  const transitionProgress =
    state.phase === 'transition' ? state.phaseMs / TIMING.transitionMs : 0
  return (
    <section
      className={styles.screen}
      data-voltlab-scene={sceneRef.current ?? undefined}
    >
      {state.phase === 'intro' ? <IntroScreen phaseMs={state.phaseMs} /> : null}
      {state.phase === 'playing' ||
      state.phase === 'matched' ||
      state.phase === 'transition' ? (
        <CircuitBoard
          state={state}
          exitProgress={exitProgress}
          transitionProgress={transitionProgress}
          svgRef={svgRef}
          onPointerDown={handlePointerDown}
        />
      ) : null}
      {state.phase === 'success' || state.phase === 'failure' ? (
        <TerminalScreen
          outcome={state.phase}
          phaseMs={state.phaseMs}
        />
      ) : null}
      <div className={styles.scan} aria-hidden="true" />
    </section>
  )
}
