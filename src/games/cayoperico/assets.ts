const images = import.meta.glob<string>('./assets/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

function imageName(print: number, row?: number) {
  const number = String(print + 1).padStart(2, '0')
  const suffix = row === undefined ? '' : `_slice_${String(row + 1).padStart(2, '0')}`
  return `./assets/fingerprint_hacking_minigame_fingerprints_${number}${suffix}.webp`
}

export function fullPrintImage(print: number) {
  return images[imageName(print)]
}

export function signalPrintImage(print: number) {
  const number = String(print + 1).padStart(2, '0')
  return images[`./assets/fingerprint_hacking_minigame_fingerprints_${number}_signal.webp`]
}

export function sliceImage(print: number, row: number) {
  return images[imageName(print, row)]
}
