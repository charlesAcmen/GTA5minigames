import { GameWindow, Attempts, ContinuePanel } from '../shared/GameChrome'
import { memo, useCallback, useReducer, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useGameAudio } from '../../audio/useGameAudio'
import type { GameProps } from '../types'
import { useGameKeyDown, useGameLoop } from '../../runtime/gameHooks'
import securityIcon from './assets/security-globe.webp'
import wordmark from './assets/wordmark.webp'
import styles from './HackConnect.module.css'
import {
  GRID_COLUMNS,
  GRID_ROWS,
  TARGET_LENGTH,
  TIMER_UPDATE_INTERVAL_MS,
  createInitialState,
  formatCountdown,
  hackConnectReducer,
  isSelected,
} from './logic'

type NumberGridProps = {
  values: string[]
  selectionStart: number
  onPointerSelect: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerLeave: () => void
  onCellClick: (index: number, highlighted: boolean) => void
}

const NumberGrid = memo(function NumberGrid({
  values,
  selectionStart,
  onPointerSelect,
  onPointerLeave,
  onCellClick,
}: NumberGridProps) {
  return (
    <div
      className={styles.grid}
      role="grid"
      aria-label="IP address grid"
      onPointerEnter={onPointerSelect}
      onPointerMove={onPointerSelect}
      onPointerLeave={onPointerLeave}
    >
      {values.map((value, index) => {
        const highlighted = isSelected(index, selectionStart)
        return (
          <button
            className={`${styles.number} ${highlighted ? styles.numberSelected : ''}`}
            key={index}
            onClick={() => onCellClick(index, highlighted)}
            type="button"
            role="gridcell"
            aria-label={`${value}${highlighted ? ', selected' : ''}`}
          >
            {value}
          </button>
        )
      })}
    </div>
  )
})

export function HackConnect({ runtime }: GameProps) {
  const [state, dispatch] = useReducer(
    hackConnectReducer,
    undefined,
    createInitialState,
  )
  const stateRef = useRef(state)
  const pointerRef = useRef({ x: 0, y: 0, deltaX: 0, deltaY: 0, ready: false })
  const gridBoundsRef = useRef<DOMRect | null>(null)
  const pendingElapsedRef = useRef(0)

  stateRef.current = state
  useGameAudio(runtime, {
    phase: state.phase,
    moveToken: `${state.selectionStart}:${state.shiftVersion}`,
    hitVersion: state.phase === 'success' ? 1 : 0,
    wrongVersion: state.flashVersion,
  })

  useGameLoop(
    runtime,
    (elapsed) => {
      if (stateRef.current.phase === 'playing') {
        pendingElapsedRef.current += elapsed
        if (pendingElapsedRef.current >= TIMER_UPDATE_INTERVAL_MS) {
          dispatch({ type: 'advance', elapsedMs: pendingElapsedRef.current })
          pendingElapsedRef.current = 0
        }
      } else {
        pendingElapsedRef.current = 0
      }
    },
    state.phase === 'playing',
  )

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const pointer = pointerRef.current
      if (!pointer.ready) {
        pointer.x = event.clientX
        pointer.y = event.clientY
        pointer.ready = true
        return
      }

      pointer.deltaX += event.clientX - pointer.x
      pointer.deltaY += event.clientY - pointer.y
      pointer.x = event.clientX
      pointer.y = event.clientY

      const horizontal = Math.abs(pointer.deltaX)
      const vertical = Math.abs(pointer.deltaY)
      if (
        Math.max(horizontal, vertical) < 14 ||
        stateRef.current.phase !== 'playing'
      )
        return

      if (horizontal > vertical) {
        dispatch({ type: 'move', delta: pointer.deltaX > 0 ? 1 : -1 })
      } else {
        dispatch({
          type: 'move',
          delta: pointer.deltaY > 0 ? GRID_COLUMNS : -GRID_COLUMNS,
        })
      }

      pointer.deltaX = 0
      pointer.deltaY = 0
    },
    [],
  )

  const resetPointer = useCallback(() => {
    pointerRef.current.ready = false
    pointerRef.current.deltaX = 0
    pointerRef.current.deltaY = 0
    gridBoundsRef.current = null
  }, [])

  const selectFromGridPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.stopPropagation()
      if (stateRef.current.phase !== 'playing') return

      const bounds = event.currentTarget.getBoundingClientRect()
      gridBoundsRef.current = bounds
      const columnPosition = Math.min(
        GRID_COLUMNS,
        Math.max(
          0,
          ((event.clientX - bounds.left) / bounds.width) * GRID_COLUMNS,
        ),
      )
      const row = Math.min(
        GRID_ROWS - 1,
        Math.max(
          0,
          Math.floor(
            ((event.clientY - bounds.top) / bounds.height) * GRID_ROWS,
          ),
        ),
      )
      const index = Math.round(
        row * GRID_COLUMNS + columnPosition - TARGET_LENGTH / 2,
      )

      if (stateRef.current.selectionStart !== index) {
        dispatch({ type: 'select', index })
      }
      pointerRef.current.ready = false
      pointerRef.current.deltaX = 0
      pointerRef.current.deltaY = 0
    },
    [],
  )

  const handleCellClick = useCallback((index: number, highlighted: boolean) => {
    if (highlighted) dispatch({ type: 'submit' })
    else dispatch({ type: 'select', index })
  }, [])

  useGameKeyDown(runtime, (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      runtime.exit({ outcome: 'quit' })
      return
    }

    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      return
    }
    if (event.repeat && stateRef.current.phase !== 'playing') return
    if (stateRef.current.phase === 'failure') {
      event.preventDefault()
      dispatch({ type: 'restart' })
      return
    }

    if (stateRef.current.phase === 'success') {
      event.preventDefault()
      runtime.exit({ outcome: 'success' })
      return
    }

    const moves: Partial<Record<string, number>> = {
      ArrowUp: -GRID_COLUMNS,
      w: -GRID_COLUMNS,
      W: -GRID_COLUMNS,
      ArrowDown: GRID_COLUMNS,
      s: GRID_COLUMNS,
      S: GRID_COLUMNS,
      ArrowLeft: -1,
      a: -1,
      A: -1,
      ArrowRight: 1,
      d: 1,
      D: 1,
    }
    const delta = moves[event.key]

    if (delta !== undefined) {
      event.preventDefault()
      dispatch({ type: 'move', delta })
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      dispatch({ type: 'submit' })
    }
  })

  const phaseMessage =
    state.phase === 'success'
      ? 'Successfully connected to the host.'
      : 'Failed to connect to the host.'

  return (
    <GameWindow label="HackConnect.exe">
      <div
        className={styles.screen}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetPointer}
      >
        <header className={styles.header}>
          <div className={styles.brand}>
            <img className={styles.securityIcon} src={securityIcon} alt="" />
            <img
              className={styles.wordmark}
              src={wordmark}
              alt="Connecting to the host"
            />
          </div>
          <Attempts remaining={state.lives} className={styles.signal} />
        </header>

        <div
          className={`${styles.target} ${state.phase === 'success' ? styles.targetSuccess : ''}`}
        >
          {state.target.join('.')}
        </div>
        <div className={styles.timer}>{formatCountdown(state.remainingMs)}</div>

        {state.phase === 'playing' ? (
          <NumberGrid
            values={state.values}
            selectionStart={state.selectionStart}
            onPointerSelect={selectFromGridPointer}
            onPointerLeave={resetPointer}
            onCellClick={handleCellClick}
          />
        ) : (
          <ContinuePanel
            className={styles.outcome}
            onContinue={() =>
              state.phase === 'failure'
                ? dispatch({ type: 'restart' })
                : runtime.exit({ outcome: 'success' })
            }
          >
            <div>{phaseMessage}</div>
            <div>Click or press a key to continue.</div>
          </ContinuePanel>
        )}
        {state.flashVersion > 0 ? (
          <div
            className={styles.errorFlash}
            key={state.flashVersion}
            aria-hidden="true"
          />
        ) : null}
      </div>
    </GameWindow>
  )
}
