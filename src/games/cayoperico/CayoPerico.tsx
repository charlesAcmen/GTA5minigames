import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useGameImages } from '../../runtime/gameImages'
import { useGameAudio } from '../../audio/useGameAudio'
import { bindGameInput, useGameLoop } from '../../runtime/gameHooks'
import type { GameProps } from '../types'
import { fullPrintImage, signalPrintImage, sliceImage } from './assets'
import loadingIcon from './assets/loading-icon.webp'
import successAtlas from './assets/success.webp'
import { drawExit } from './exitMotion'
import '@fontsource/silkscreen/latin-400.css'
import '@fontsource/vt323/latin-400.css'
import {
  EXIT_MS,
  LOADING_MS,
  PROCESSING_MS,
  ROW_COUNT,
  cloneReducer,
  createInitialState,
  formatClock,
} from './logic'
import styles from './CayoPerico.module.css'

function SuccessScreen({ frame, atlas }: { frame: number; atlas: HTMLImageElement }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d', { alpha: false })
    if (ctx) drawExit(ctx, atlas, frame)
  }, [atlas, frame])

  return <canvas ref={canvas} className={styles.successField} width={2560} height={1440}
    role="status" aria-label="Print clone successful" />
}

function initialGameState() {
  const state = createInitialState()
  // Allow direct visual checks of the short success scenes during local development.
  if (import.meta.env.DEV) {
    const scene = new URLSearchParams(window.location.search).get('cayoScene')
    if (scene === 'exit') return { ...state, phase: 'exit' as const }
    if (scene === 'match') return { ...state, phase: 'matched' as const }
  }
  return state
}

function maskStyle(image: string): CSSProperties {
  const value = `url("${image}")`
  return { maskImage: value, WebkitMaskImage: value }
}

function PrintMask({ image, className = '' }: { image: string; className?: string }) {
  return <span className={`${styles.printMask} ${className}`} style={maskStyle(image)} aria-hidden="true" />
}

function ProgressTrack({ progress }: { progress: number }) {
  return <div className={styles.progressTrack}><span className={styles.progressFill} style={{ width: `${progress}%` }}>
    {Array.from({ length: 5 }, (_, row) => <i key={row} />)}
  </span></div>
}

function LoadingScreen({ elapsedMs }: { elapsedMs: number }) {
  const progress = Math.min(100, Math.floor((elapsedMs / LOADING_MS) * 40) * 2.5)
  return (
    <div className={styles.loadingScreen}>
      <div className={styles.loadingLogo}>
        <img className={styles.logoAnimation} src={loadingIcon} alt="" aria-hidden="true" />
      </div>
      <h1>PRINT CLONER VR1.0</h1>
      <div className={styles.loadingBox}>
        <span>LOADING<span className={styles.loadingDots}>...</span></span>
        <ProgressTrack progress={progress} />
      </div>
    </div>
  )
}

function Panel({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`${styles.panel} ${className}`}><h2>{title}</h2>{children}</section>
}

export function CayoPerico({ runtime }: GameProps) {
  const [state, dispatch] = useReducer(cloneReducer, undefined, initialGameState)
  const images = useGameImages(() => [
    successAtlas, loadingIcon,
    ...state.rounds.flatMap(({ target }) => [
      fullPrintImage(target), signalPrintImage(target),
      ...Array.from({ length: ROW_COUNT }, (_, row) => sliceImage(target, row)),
    ]),
  ])
  const currentRef = useRef(state)
  currentRef.current = state
  const tickRef = useRef(0)
  const deleteStartRef = useRef<number | null>(null)
  const exitedRef = useRef(false)
  const [holdingDelete, setHoldingDelete] = useState(false)
  const [deleteProgress, setDeleteProgress] = useState(0)

  const resetDeleteHold = () => {
    deleteStartRef.current = null
    setHoldingDelete(false)
    setDeleteProgress(0)
  }

  useGameLoop(runtime, (elapsedMs) => {
    if (currentRef.current.phase !== 'timeout' && !(currentRef.current.phase === 'exit' && currentRef.current.phaseMs >= EXIT_MS)) {
      tickRef.current += elapsedMs
      if (currentRef.current.phase === 'exit' || tickRef.current >= 33) {
        const elapsed = state.phase === 'loading' && !images
          ? Math.min(tickRef.current, LOADING_MS - 1 - state.phaseMs)
          : tickRef.current
        if (elapsed > 0) dispatch({ type: 'advance', elapsedMs: elapsed })
        tickRef.current = 0
      }
    }
    if (deleteStartRef.current !== null) {
      const progress = Math.min(1, (performance.now() - deleteStartRef.current) / 900)
      setDeleteProgress(progress)
      if (progress >= 1 && !exitedRef.current) {
        exitedRef.current = true
        runtime.exit({ outcome: 'quit' })
      }
    }
  }, holdingDelete || (state.phase !== 'timeout' && !(state.phase === 'exit' && state.phaseMs >= EXIT_MS)), 100)

  useEffect(() => {
    if (state.phase === 'exit' && state.phaseMs >= EXIT_MS && !runtime.signal.aborted)
      runtime.exit({ outcome: 'success' })
  }, [runtime, state.phase, state.phaseMs])

  useGameAudio(runtime, {
    phase: state.phase === 'exit' ? 'success' : state.phase === 'timeout' ? 'failure' : 'playing',
    moveToken: state.moveVersion,
    hitVersion: state.hitVersion,
    wrongVersion: 0,
  })

  useEffect(() => {
    const unbind = bindGameInput(runtime, {
      keydown: (event) => {
        const phase = currentRef.current.phase
        if (event.key === 'Escape') {
          event.preventDefault()
          exitedRef.current = true
          runtime.exit({ outcome: phase === 'exit' ? 'success' : 'quit' })
          return
        }
        if (phase === 'timeout' && event.key === 'Enter') {
          event.preventDefault()
          exitedRef.current = true
          runtime.exit({ outcome: 'failure' })
          return
        }
        if (event.key === 'Delete' || event.code === 'Delete') {
          event.preventDefault()
          if (!event.repeat && deleteStartRef.current === null) {
            deleteStartRef.current = performance.now()
            setHoldingDelete(true)
          }
          return
        }
        if (phase !== 'playing') return
        const key = event.key.toLowerCase()
        if (key === 'arrowup' || key === 'w') dispatch({ type: 'move-row', direction: -1 })
        else if (key === 'arrowdown' || key === 's') dispatch({ type: 'move-row', direction: 1 })
        else if (key === 'arrowleft' || key === 'a') dispatch({ type: 'turn', direction: -1 })
        else if (key === 'arrowright' || key === 'd') dispatch({ type: 'turn', direction: 1 })
        else return
        event.preventDefault()
      },
      keyup: (event) => { if (event.key === 'Delete' || event.code === 'Delete') resetDeleteHold() },
      blur: resetDeleteHold,
      visibilitychange: () => { if (document.hidden) resetDeleteHold() },
    })
    const stop = () => { unbind(); resetDeleteHold() }
    runtime.signal.addEventListener('abort', stop, { once: true })
    return () => { stop(); runtime.signal.removeEventListener('abort', stop) }
  }, [runtime])

  const round = state.rounds[state.roundIndex]
  const isBoard = state.phase !== 'loading' && state.phase !== 'exit'
  const progress = Math.min(100, Math.floor((state.phaseMs / PROCESSING_MS) * 40) * 2.5)

  return (
    <main className={styles.screen} aria-label="Cayo Perico Print Cloner">
      {state.phase === 'loading' && <LoadingScreen elapsedMs={state.phaseMs} />}
      {isBoard && <>
        <aside className={styles.instructions}>
          <p>USE <kbd>W</kbd><kbd>S</kbd><kbd>↑</kbd><kbd>↓</kbd> TO MOVE BETWEEN COMPONENTS.</p>
          <p>USE <kbd>A</kbd><kbd>D</kbd><kbd>←</kbd><kbd>→</kbd> TO MATCH THE CLONE TARGET.</p>
        </aside>
        <div className={styles.board}>
          <Panel title="CONNECTION TIMEOUT" className={styles.timePanel}>
            <div className={styles.clock}>{formatClock(state.remainingMs)}</div>
            <div className={styles.countdown}>
              <div className={styles.countdownTitle}>SCRAMBLE COUNTDOWN</div>
              <div className={styles.countdownBars} aria-hidden="true">
                {Array.from({ length: 40 }, (_, i) => <i key={i} className={i < Math.ceil(state.remainingMs / 7_500) ? styles.lit : ''} />)}
              </div>
            </div>
          </Panel>
          <Panel title="DECRYPTED SIGNAL" className={styles.signalPanel}>
            {state.rounds.map((signalRound, index) => (
              <div key={signalRound.target} className={`${styles.signalThumb} ${index === state.roundIndex ? styles.activeSignal : ''}`}>
                <img src={signalPrintImage(signalRound.target)} alt="" aria-hidden="true" />
              </div>
            ))}
          </Panel>
          <Panel title="COMPONENTS" className={styles.componentsPanel}>
            <div className={styles.rows}>
              {state.slices.map((slice, row) => (
                <div key={`${state.roundIndex}-${row}`} className={`${styles.row} ${state.selectedRow === row ? styles.selected : ''}`}>
                  <PrintMask image={sliceImage(round.target, slice)} />
                  <button type="button" className={styles.rowSelect} aria-label={`Select fingerprint row ${row + 1}`} onClick={() => dispatch({ type: 'select-row', row })} disabled={state.phase !== 'playing'} />
                  {state.selectedRow === row && <>
                    <button type="button" className={`${styles.arrow} ${styles.leftArrow}`} aria-label={`Previous candidate for row ${row + 1}`} onClick={() => dispatch({ type: 'turn', direction: -1 })} disabled={state.phase !== 'playing'}>‹</button>
                    <button type="button" className={`${styles.arrow} ${styles.rightArrow}`} aria-label={`Next candidate for row ${row + 1}`} onClick={() => dispatch({ type: 'turn', direction: 1 })} disabled={state.phase !== 'playing'}>›</button>
                  </>}
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="CLONE TARGET" className={styles.targetPanel}>
            <PrintMask image={fullPrintImage(round.target)} className={styles.targetPrint} />
          </Panel>
        </div>
        <div className={styles.footer}>MOVE SELECTOR <kbd>↑</kbd><kbd>↓</kbd> <kbd>←</kbd><kbd>→</kbd> <span>ABORT HACK (HOLD)</span> <kbd>DEL</kbd>{holdingDelete && <i className={styles.holdTrack}><b style={{ width: `${deleteProgress * 100}%` }} /></i>}</div>
        {(state.phase === 'processing' || state.phase === 'matched' || state.phase === 'timeout') &&
          <div className={styles.modalShade} role="status">
            {state.phase === 'processing' ?
              <div className={styles.processingBox}><span>PROCESSING</span><ProgressTrack progress={progress} /></div>
              : <div className={`${styles.matchBox} ${state.phase === 'timeout' ? styles.timeoutBox : ''}`}>
                  {state.phase === 'matched' ? '☑ CLONE MATCH' : 'CONNECTION TIMEOUT'}
                </div>}
          </div>}
      </>}
      {state.phase === 'exit' && images && <SuccessScreen atlas={images[0]} frame={Math.floor(state.phaseMs * 30 / 1000)} />}
    </main>
  )
}
