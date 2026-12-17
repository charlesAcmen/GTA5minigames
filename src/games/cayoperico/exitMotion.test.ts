import { describe, expect, it } from 'vitest'
import { exitScene } from './exitMotion'

describe('success exit animation', () => {
  it('keeps window anchors inside the 1280 x 720 reference space', () => {
    for (let frame = 0; frame <= 120; frame++) {
      const scene = exitScene(frame)
      expect(scene.windows.every(({ x, y }) => x >= 0 && x <= 896 && y >= 0 && y <= 628)).toBe(true)
    }
  })
})
