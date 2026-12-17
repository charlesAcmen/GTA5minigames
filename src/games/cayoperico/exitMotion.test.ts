import { describe, expect, it } from 'vitest'
import { bouncingFrames } from './exitMotion'

describe('success window wall reflections', () => {
  it('keeps every path inside the viewport and hits a wall three times', () => {
    for (let index = 0; index < 72; index++) {
      const frames = bouncingFrames(1280, 720, index)
      const positions = frames.slice(2, -1).map((frame) => {
        const match = frame.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)$/)
        if (!match) throw new Error(`Invalid transform: ${frame.transform}`)
        return [Number(match[1]), Number(match[2])]
      })
      expect(positions.filter(([x, y]) => Math.abs(x) >= 422.4 - 0.01 || Math.abs(y) >= 306 - 0.01).length).toBe(3)
      expect(positions.every(([x, y]) => Math.abs(x) <= 422.41 && Math.abs(y) <= 306.01)).toBe(true)
    }
  })
})
