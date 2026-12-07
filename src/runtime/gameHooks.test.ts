import { afterEach, expect, it, vi } from 'vitest'
import { bindGameInput } from './gameHooks'
import type { GameRuntime } from './GameRuntime'

afterEach(() => vi.unstubAllGlobals())

it('removes keyboard, blur and visibility listeners immediately on abort', () => {
  const windowTarget = new EventTarget()
  const documentTarget = new EventTarget()
  vi.stubGlobal('window', windowTarget)
  vi.stubGlobal('document', documentTarget)
  const controller = new AbortController()
  const handler = vi.fn()
  const runtime = { signal: controller.signal } as GameRuntime
  const stop = bindGameInput(runtime, {
    keydown: handler, keyup: handler, blur: handler, visibilitychange: handler,
  })
  const fire = () => {
    for (const type of ['keydown', 'keyup', 'blur']) windowTarget.dispatchEvent(new Event(type))
    documentTarget.dispatchEvent(new Event('visibilitychange'))
  }
  fire()
  expect(handler).toHaveBeenCalledTimes(4)
  controller.abort()
  fire()
  stop()
  stop()
  expect(handler).toHaveBeenCalledTimes(4)
  bindGameInput(runtime, { keydown: handler })
  fire()
  expect(handler).toHaveBeenCalledTimes(4)
})
