import type { ReactNode } from 'react'
import styles from './GameChrome.module.css'
export function GameWindow({
  children,
  label,
  skin = 'classic',
  onClose,
}: {
  children: ReactNode
  label: string
  skin?: 'classic' | 'aero'
  onClose?: () => void
}) {
  return (
    <section
      className={styles.window + ' ' + (skin === 'aero' ? styles.aero : '')}
      aria-label={label}
    >
      {skin === 'aero' && (
        <header className={styles.titlebar}>
          <span>{label}</span>
          <button type="button" onClick={onClose} aria-label="Close program">
            ×
          </button>
        </header>
      )}
      {children}
    </section>
  )
}
export function Attempts({
  remaining,
  total = 4,
  className = '',
}: {
  remaining: number
  total?: number
  className?: string
}) {
  return (
    <div
      className={styles.attempts + ' ' + className}
      aria-label={remaining + ' attempts remaining'}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={i < remaining ? undefined : styles.empty}
          style={{ height: 9 + i * 6 }}
        />
      ))}
    </div>
  )
}
export function ContinuePanel({
  children,
  onContinue,
  className = '',
}: {
  children: ReactNode
  onContinue: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      className={styles.continue + ' ' + className}
      onClick={onContinue}
    >
      {children}
    </button>
  )
}
