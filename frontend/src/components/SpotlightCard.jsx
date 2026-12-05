import { useCallback } from 'react'

export default function SpotlightCard({
  children,
  className = '',
  style = {},
  spotlightColor = 'rgba(99, 102, 241, 0.14)',
  onClick,
  ariaLabel,
}) {
  const handleMouseMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`)
  }, [])

  const interactiveProps = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': ariaLabel,
        onClick,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick(e)
          }
        },
      }
    : {}

  return (
    <div
      onMouseMove={handleMouseMove}
      style={{ '--spotlight-color': spotlightColor, ...style }}
      className={`obsidian-glass spotlight-card rounded-2xl border border-white/[0.08] transition-all duration-200 ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-400/50'
          : ''
      } ${className}`}
      {...interactiveProps}
    >
      {children}
    </div>
  )
}
