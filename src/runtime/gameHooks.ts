import { useEffect, useRef } from 'react'
import type { GameRuntime } from './GameRuntime'

const DEFAULT_MAX_DELTA_MS = Number.POSITIVE_INFINITY

export function useGameLoop(
  runtime: GameRuntime,
  onFrame: (deltaMs: number) => void,
  active = true,
  maxDeltaMs = DEFAULT_MAX_DELTA_MS,
) {
  const callbackRef = useRef(onFrame)
  callbackRef.current = onFrame

  useEffect(() => {
    if (!active || runtime.signal.aborted) return

    let frameId = 0
    let lastTime = performance.now()

    const stop = () => cancelAnimationFrame(frameId)
    const animate = (now: number) => {
      if (runtime.signal.aborted) return
      const elapsed = Math.min(maxDeltaMs, Math.max(0, now - lastTime))
      lastTime = now
      callbackRef.current(elapsed)
      if (!runtime.signal.aborted) frameId = requestAnimationFrame(animate)
    }

    runtime.signal.addEventListener('abort', stop, { once: true })
    frameId = requestAnimationFrame(animate)

    return () => {
      runtime.signal.removeEventListener('abort', stop)
      stop()
    }
  }, [active, maxDeltaMs, runtime])
}

export function useGameKeyDown(
  runtime: GameRuntime,
  onKeyDown: (event: KeyboardEvent) => void,
) {
  const callbackRef = useRef(onKeyDown)
  callbackRef.current = onKeyDown

  useEffect(() => {
    if (runtime.signal.aborted) return

    return bindGameInput(runtime, {keydown: event => callbackRef.current(event)})
  }, [runtime])
}

/** Registers all game input as one abortable unit, including document visibility. */
export function bindGameInput(runtime: GameRuntime, handlers: {
  keydown?: (event: KeyboardEvent) => void
  keyup?: (event: KeyboardEvent) => void
  blur?: () => void
  visibilitychange?: () => void
}) {
  if (runtime.signal.aborted) return () => {}
  const removers: Array<() => void> = []
  for (const [type, handler] of Object.entries(handlers)) {
    if (!handler) continue
    const target = type === 'visibilitychange' ? document : window
    const listener = handler as EventListener
    target.addEventListener(type, listener)
    removers.push(() => target.removeEventListener(type, listener))
  }
  const stop = () => {
    removers.splice(0).forEach(remove => remove())
    runtime.signal.removeEventListener('abort', stop)
  }
  runtime.signal.addEventListener('abort', stop, {once: true})
  return stop
}
