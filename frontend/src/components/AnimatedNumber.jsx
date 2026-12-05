import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'framer-motion'

export default function AnimatedNumber({
  value,
  decimals = 2,
  prefix = '',
  suffix = '',
  locale = 'en-IN',
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0
  const [display, setDisplay] = useState(numericTarget)
  const [flash, setFlash] = useState(null) // 'up' | 'down' | null
  const prevRef = useRef(numericTarget)

  useEffect(() => {
    const from = prevRef.current
    const to = numericTarget
    if (from === to) return

    setFlash(to > from ? 'up' : 'down')
    const flashTimer = setTimeout(() => setFlash(null), 900)

    if (shouldReduceMotion) {
      setDisplay(to)
      prevRef.current = to
      return () => clearTimeout(flashTimer)
    }

    const controls = animate(from, to, {
      duration: 0.55,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
      onComplete: () => {
        prevRef.current = to
      },
    })

    return () => {
      clearTimeout(flashTimer)
      controls.stop()
      prevRef.current = to
    }
  }, [numericTarget, shouldReduceMotion])

  const formatted = display.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

  const flashClass =
    flash === 'up'
      ? 'drop-shadow-[0_0_12px_rgba(16,185,129,0.55)]'
      : flash === 'down'
      ? 'drop-shadow-[0_0_12px_rgba(244,63,94,0.55)]'
      : ''

  return (
    <span className={`tabular-nums transition-[filter] duration-300 ${flashClass} ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
