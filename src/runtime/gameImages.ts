import { useEffect, useState } from 'react'

const images = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(url: string) {
  const cached = images.get(url)
  if (cached) return cached
  const image = new Image()
  image.src = url
  const task = image.decode().then(() => image, () => {
    throw new Error(`Image failed to load or decode: ${url.slice(0, 160)}`)
  })
  images.set(url, task)
  return task
}

// Keep speculative failures until the player actually opens that game.
// Only a subsequent manual launch can request the failed image again.
export function warmImages(urls: readonly string[]) {
  for (const url of urls) void loadImage(url).catch(() => {})
}

export function prepareImages(urls: readonly string[]) {
  return Promise.all(urls.map(url => {
    const task = loadImage(url)
    return task.catch(error => {
      if (images.get(url) === task) images.delete(url)
      throw error
    })
  }))
}

// Each game chooses its image set once per session, before starting its timer.
export function useGameImages(select: () => readonly string[]) {
  const [urls] = useState(select)
  const [ready, setReady] = useState<HTMLImageElement[] | null>(urls.length ? null : [])
  const [failure, setFailure] = useState<Error>()
  useEffect(() => {
    if (!urls.length) return
    let active = true
    prepareImages(urls).then(
      decoded => { if (active) setReady(decoded) },
      error => { if (active) setFailure(error) },
    )
    return () => { active = false }
  }, [urls])
  if (failure) throw failure
  return ready
}
