type Key = [step: number, x: number, y: number]

// Zero-based source frames. The capture repeats some poses for 2 or 3 frames.
const changes = [
  27, 30, 31, 33, 34, 35, 38, 39, 41, 42, 44, 46, 47, 48, 50, 52, 54, 55, 57, 58,
  60, 61, 63, 65, 66, 68, 69, 71, 73, 74, 76, 77, 79, 81, 82, 84, 85, 87, 89, 90, 92,
]

// Top-left corners in a 1280 x 720 reference space. Fractional steps pin
// turns between captured poses. Each flash list contains source frame numbers.
const paths: { keys: Key[]; flashes: number[] }[] = [
  { // Down-right
    keys: [[0,553,357], [5,894,498], [11,804,615], [11.65,794,628],
      [12,735,607], [18,79,441], [18.72,0,420], [19,55,409], [24,781,220],
      [24.8,896,190], [25,887,182], [31,783,12], [31.42,776,0],
      [32,751,32], [40,462,301]],
    flashes: [30,33,35,39,46,47,52,54,57,60,63,66,68,69,74,76,81,82,84,87,90],
  },
  { // Up
    keys: [[0,495,182], [3,556,7], [3.15,559,0], [4,570,65], [12,683,582],
      [12.7,693,628], [13,701,578], [19,844,9], [19.1,847,0], [20,855,44],
      [24,893,208], [24.25,896,218], [25,881,262], [31,804,590],
      [31.7,795,628], [32,779,608], [40,433,299]],
    flashes: [27,34,38,41,44,50,55,57,58,61,65,68,71,73,74,77,79,81,85,87,89],
  },
  { // Down-left
    keys: [[0,350,351], [5,24,474], [5.36,0,483], [6,46,501], [10,310,617],
      [10.4,336,628], [11,382,605], [17,831,435], [18,891,407],
      [28,58,89], [28.7,0,67], [29,40,65], [33,309,8], [33.2,323,0],
      [34,334,43], [40,442,299]],
    flashes: [30,33,35,39,46,47,52,54,57,60,63,66,68,69,74,76,81,82,84,87,90],
  },
  { // Left
    keys: [[0,300,292], [3,64,257], [3.8,0,248], [4,21,246], [11,805,205],
      [11.8,896,200], [12,884,196], [19,417,24], [20,354,14],
      [27,5,371], [28,37,401], [35,285,611], [35.55,295,628], [36,319,584],
      [40,449,314]],
    flashes: [33,39,41,47,50,54,55,57,61,63,68,69,71,74,77,81,84,85,87,90],
  },
]

function position(keys: Key[], step: number) {
  let i = 1
  while (step > keys[i][0]) i++
  const [a, x, y] = keys[i - 1]
  const [b, endX, endY] = keys[i]
  const t = (step - a) / (b - a)
  return { x: Math.round(x + (endX - x) * t), y: Math.round(y + (endY - y) * t) }
}

// Oldest surviving sample, measured in half-steps. The tail drains faster
// after the heads have reached the center.
const tail = [
  [98,81], [96,77], [95,75], [94,72], [93,71], [92,68], [90,61], [89,59],
  [87,53], [85,49], [84,46], [82,43], [81,40], [79,36], [77,33], [76,30],
  [74,27], [73,24], [71,21], [69,19], [68,17], [66,15], [65,13], [63,11],
  [61,10], [60,9], [58,7], [57,5], [55,3], [54,1],
]

const samples = Array.from({ length: 81 }, (_, i) =>
  paths.map(({ keys }) => position(keys, i / 2)))

export function exitScene(frame: number) {
  const step = changes.filter(start => start <= frame).length - 1
  const first = tail.find(([start]) => frame >= start)?.[1] ?? 0
  const windows = []
  for (let i = first; i <= step * 2; i++) {
    for (const [path, point] of samples[i].entries()) {
      windows.push({ ...point, bright: i === step * 2 && paths[path].flashes.includes(changes[step]) })
    }
  }
  const bright = (frame >= 9 && frame < 12) || (frame >= 17 && frame < 25 && frame % 3 !== 1)
    || (frame >= 103 && frame < 107)
  const top = frame >= 119 ? 93 : frame >= 117 ? 78 : frame >= 116 ? 28 : frame >= 114 ? 4 : 0
  const bottom = frame < 3 ? 0 : frame === 3 ? 35 : frame < 6 ? 84 : 93
  return { windows, bright, top, bottom, smile: frame >= 9 }
}

export function drawExit(ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, frame: number) {
  const scene = exitScene(frame)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 2560, 1440)
  for (const { x, y, bright } of scene.windows) {
    ctx.drawImage(atlas, 0, bright ? 186 : 0, 772, 186, x * 2 - 2, y * 2, 772, 186)
  }
  const { top, bottom, smile, bright } = scene
  if (top >= bottom) return
  const height = (bottom - top) * 2
  ctx.drawImage(atlas, 0, (bright ? 186 : 0) + top * 2, 772, height, 896, 628 + top * 2, 772, height)
  if (!smile) ctx.fillRect(1500, 664, 130, 110)
}
