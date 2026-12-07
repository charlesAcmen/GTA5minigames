/** Keep display quantization separate from simulation time. */
export function formatCountdown(milliseconds: number, stepMs = 1) {
  const value = Math.max(0, Math.ceil(milliseconds / stepMs) * stepMs)
  return [
    Math.floor(value / 60000),
    Math.floor((value % 60000) / 1000),
    value % 1000,
  ]
    .map((part, index) => String(part).padStart(index === 2 ? 3 : 2, '0'))
    .join(':')
}
