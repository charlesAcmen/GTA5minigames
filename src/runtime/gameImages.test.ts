import { afterEach, expect, it, vi } from 'vitest'
import { prepareImages, warmImages } from './gameImages'

function mockImages(decode: () => Promise<void>) {
  const calls = vi.fn(decode)
  vi.stubGlobal('Image', class {
    src = ''
    decode = calls
  })
  return calls
}

afterEach(() => vi.unstubAllGlobals())

it('shares pending decode work across prefetch, launch and later sessions', async () => {
  let finish!: () => void
  const calls = mockImages(() => new Promise<void>(resolve => { finish = resolve }))
  warmImages(['shared.webp'])
  const launch = prepareImages(['shared.webp', 'shared.webp'])
  expect(calls).toHaveBeenCalledTimes(1)
  finish()
  const [first, second] = await launch
  expect(second).toBe(first)
  expect(await prepareImages(['shared.webp'])).toEqual([first])
  expect(calls).toHaveBeenCalledTimes(1)
})

it('reports speculative failure without retrying on launch', async () => {
  const calls = mockImages(async () => { throw new Error('decode failed') })
  warmImages(['broken.webp'])
  await Promise.resolve()
  await expect(prepareImages(['broken.webp'])).rejects.toThrow('broken.webp')
  expect(calls).toHaveBeenCalledTimes(1)
  calls.mockResolvedValueOnce(undefined)
  await expect(prepareImages(['broken.webp'])).resolves.toHaveLength(1)
  expect(calls).toHaveBeenCalledTimes(2)
})
