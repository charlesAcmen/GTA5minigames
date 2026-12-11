import { COLORS, TIMING, VIEWBOX } from './designTokens'

function BrandGraphic({ phaseMs, showLoading = true }: { phaseMs: number; showLoading?: boolean }) {
  // Resolution-independent reconstruction: the wave grows, then a wipe replaces it with type.
  const animation = Math.max(0, Math.min(1, phaseMs / TIMING.introAnimationMs))
  const waveWidth = Math.min(1, animation / 0.5) * 500
  const textWidth = Math.max(0, Math.min(1, (animation - 0.43) / 0.52)) * 500
  const wavePoints = [
    '710,520', '727,520',
    ...Array.from({ length: 14 }, (_, i) => `${739 + i * 33},${i % 2 === 0 ? 484 : 556}`),
    '1201,520', '1210,520',
  ].join(' ')
  const progress = Math.max(0, Math.min(1, (phaseMs - TIMING.introAnimationMs) / TIMING.introLoadingMs))
  const lit = Math.floor(progress * 28)
  return (
    <g aria-label="VOLTlab brand animation">
      <defs>
        <linearGradient id="voltBrand" x1="710" x2="1210" gradientUnits="userSpaceOnUse">
          <stop offset="0.63" stopColor="#e8f1f4" />
          <stop offset="0.66" stopColor={COLORS.brandBlue} />
        </linearGradient>
        <clipPath id="voltTypeReveal"><rect x="710" y="440" width={textWidth} height="140" /></clipPath>
        <clipPath id="voltWaveReveal"><rect x={710 + textWidth} y="440" width={Math.max(0, waveWidth - textWidth)} height="140" /></clipPath>
      </defs>
      <g clipPath="url(#voltWaveReveal)">
        <polyline points={wavePoints} fill="none" stroke="url(#voltBrand)" strokeWidth="14" strokeLinejoin="miter" />
      </g>
      <g clipPath="url(#voltTypeReveal)">
        <text x="710" y="562" fontFamily="Arial, Helvetica, sans-serif" fontWeight="700"
          fontSize="132" letterSpacing="-3" textLength="500" lengthAdjust="spacingAndGlyphs"
          fill="url(#voltBrand)">VOLTlab</text>
      </g>
      {showLoading && phaseMs >= TIMING.introAnimationMs ? (
        <g aria-label={`Loading ${Math.round(progress * 100)} percent`}>
          <rect x="710" y="598" width="500" height="55" fill="none" stroke={COLORS.brandBlue} strokeWidth="2" />
          <rect x="718" y="606" width="484" height="39" fill="none" stroke={COLORS.brandBlue} opacity="0.35" />
          {Array.from({ length: 28 }, (_, index) => (
            <rect key={index} x={725 + index * 16.9} y="617" width="12" height="17"
              fill={index < lit ? (progress > 0.85 ? COLORS.ledWhite : COLORS.brandBlue) : '#102631'} />
          ))}
        </g>
      ) : null}
    </g>
  )
}

export function IntroScreen({ phaseMs }: { phaseMs: number }) {
  return (
    <svg viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`} role="status" aria-label="VOLTlab initializing">
      <rect width="1920" height="1080" fill="#080d09" />
      <BrandGraphic phaseMs={phaseMs} />
    </svg>
  )
}

export function TerminalScreen({ outcome, phaseMs = TIMING.introMs }: {
  outcome: 'success' | 'failure'
  phaseMs?: number
}) {
  const success = outcome === 'success'
  const accent = success ? COLORS.brandBlue : '#98635e'
  return (
    <svg viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`} role="status"
      aria-label={success ? 'Connection successful' : 'Connection failed'}>
      <rect width="1920" height="1080" fill="#080d09" />
      <g transform="translate(0 -110)"><BrandGraphic phaseMs={phaseMs} showLoading={false} /></g>
      <rect x="710" y="480" width="500" height="60" fill="none" stroke={accent} strokeWidth="2" />
      <rect x="716" y="486" width="488" height="48" fill="none" stroke={accent} strokeOpacity="0.2" />
      <text x="960" y="515" fill={COLORS.text} textAnchor="middle" fontSize="19" letterSpacing="0.8">
        {success ? 'CONNECTION SUCCESSFUL' : 'CONNECTION FAILED'}
      </text>
      <text x="960" y="586" fill="#788184" textAnchor="middle" fontSize="17" letterSpacing="1.2">
        {success ? 'TARGET VOLTAGE MATCHED' : 'BATTERY DEPLETED'}
      </text>
      <text x="1830" y="1035" fill="#b0b8bb" textAnchor="end" fontSize="18">Return ENTER</text>
    </svg>
  )
}
