import { GameWindow, Attempts, ContinuePanel } from '../shared/GameChrome'
import { memo, useCallback, useReducer, useRef } from 'react'
import { useGameAudio } from '../../audio/useGameAudio'
import { useGameKeyDown, useGameLoop } from '../../runtime/gameHooks'
import type { GameProps } from '../types'
import wordmark from './assets/wordmark.webp'
import styles from './BruteForce.module.css'
import {
  COLUMN_COUNT,
  bruteForceReducer,
  createInitialState,
  formatCountdown,
  CYCLE_HEIGHT_PX,
  ROW_STEP_PX,
} from './logic'

export function BruteForce({ runtime }: GameProps) {
  const [state, dispatch] = useReducer(
    bruteForceReducer,
    undefined,
    createInitialState,
  )
  const stateRef = useRef(state)
  stateRef.current = state

  useGameAudio(runtime, {
    phase: state.phase,
    moveToken: state.selectedColumn,
    hitVersion: state.lockVersion,
    wrongVersion: state.flashVersion,
  })

  useGameLoop(
    runtime,
    (elapsed) => {
      if (stateRef.current.phase === 'playing') {
        dispatch({ type: 'advance', elapsedMs: elapsed })
      }
    },
    state.phase === 'playing',
  )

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

    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault()
      dispatch({ type: 'move-column', direction: -1 })
    } else if (
      event.key === 'ArrowRight' ||
      event.key === 'd' ||
      event.key === 'D'
    ) {
      event.preventDefault()
      dispatch({ type: 'move-column', direction: 1 })
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      dispatch({ type: 'submit' })
    }
  })

  const selectColumn = useCallback((column: number) => {
    dispatch({ type: 'select-column', column })
  }, [])

  const submitColumn = useCallback((column: number) => {
    dispatch({ type: 'submit', column })
  }, [])

  const outcomeMessage =
    state.phase === 'success'
      ? 'Successfully acquired the password.'
      : 'Failed to acquire the password.'

  return (
    <GameWindow label="BruteForce.exe">
      <div className={styles.screen}>
        <header className={styles.header}>
          <img className={styles.wordmark} src={wordmark} alt="BruteForce" />
          <Attempts remaining={state.lives} className={styles.signal} />
        </header>

        <div className={styles.timer}>{formatCountdown(state.remainingMs)}</div>

        {state.phase === 'playing' ? (
          <div
            className={styles.grid}
            aria-label={`Password roulette, ${COLUMN_COUNT} columns`}
          >
            <div className={styles.rowLineOne} />
            <div className={styles.rowLineTwo} />
            <div className={styles.hitBand} />
            {state.columns.map((column, columnIndex) => (
              <button
                className={`${styles.column} ${state.selectedColumn === columnIndex ? styles.columnSelected : ''} ${column.locked ? styles.columnLocked : ''}`}
                style={{ left: `${columnIndex * 62.5}px` }}
                key={columnIndex}
                type="button"
                disabled={column.locked}
                aria-label={`Column ${columnIndex + 1}${column.locked ? ', locked' : ''}`}
                onPointerEnter={() => selectColumn(columnIndex)}
                onClick={() => submitColumn(columnIndex)}
              >
                <div
                  className={styles.letterTrack}
                  style={{
                    transform: 'translate3d(0,' + column.offsetPx + 'px,0)',
                  }}
                >
                  <LetterStrip
                    letters={column.letters}
                    targetIndex={column.targetIndex}
                  />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <ContinuePanel
            className={styles.outcome}
            onContinue={() =>
              state.phase === 'failure'
                ? dispatch({ type: 'restart' })
                : runtime.exit({ outcome: 'success' })
            }
          >
            <div>{outcomeMessage}</div>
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

const LetterStrip = memo(function LetterStrip({
  letters,
  targetIndex,
}: {
  letters: string[]
  targetIndex: number
}) {
  return (
    <>
      {[-1, 0].flatMap((copy) =>
        letters.map((letter, index) => (
          <span
            className={
              styles.letter +
              ' ' +
              (index === targetIndex ? styles.targetLetter : '')
            }
            style={{
              top: index * ROW_STEP_PX - ROW_STEP_PX + copy * CYCLE_HEIGHT_PX,
            }}
            key={copy + ':' + index}
          >
            {letter}
          </span>
        )),
      )}
    </>
  )
})
