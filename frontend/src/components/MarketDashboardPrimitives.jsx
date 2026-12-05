import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, HelpCircle, Info, AlertCircle, X } from 'lucide-react'

export function InfoTip({ text, label = 'Explain this metric', align = 'left', side = 'bottom' }) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0, placement: side })
  const triggerRef = useRef(null)
  const tooltipRef = useRef(null)
  const closeTimerRef = useRef(null)

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const tipWidth = Math.min(256, window.innerWidth - 24)
    const desiredLeft = align === 'right' ? rect.right - tipWidth : rect.left
    const clampedLeft = Math.min(
      Math.max(12, desiredLeft),
      window.innerWidth - tipWidth - 12
    )

    let placement = side
    if (side === 'bottom' && rect.bottom + 120 > window.innerHeight && rect.top > 130) {
      placement = 'top'
    } else if (side === 'top' && rect.top - 120 < 12 && window.innerHeight - rect.bottom > 130) {
      placement = 'bottom'
    }

    setCoords({
      top: placement === 'top' ? rect.top - 8 : rect.bottom + 8,
      left: clampedLeft,
      placement,
      width: tipWidth,
    })
  }, [align, side])

  const scheduleOpen = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    updatePosition()
    setOpen(true)
  }

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => setOpen(false), 110)
  }

  useLayoutEffect(() => {
    if (open) updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return undefined
    const onResizeOrScroll = () => updatePosition()
    const onPointerDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        tooltipRef.current?.contains(e.target)
      ) {
        return
      }
      setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('resize', onResizeOrScroll)
    window.addEventListener('scroll', onResizeOrScroll, true)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', onResizeOrScroll)
      window.removeEventListener('scroll', onResizeOrScroll, true)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, updatePosition])

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
  }, [])

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          if (!open) {
            updatePosition()
            setOpen(true)
          } else {
            setOpen(false)
          }
        }}
        className="text-slate-500 hover:text-indigo-300 focus:text-indigo-300 transition-colors p-0.5 rounded-full focus:outline-none"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={tooltipRef}
                initial={{ opacity: 0, y: coords.placement === 'top' ? 4 : -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.placement === 'top' ? 4 : -4, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                onMouseEnter={scheduleOpen}
                onMouseLeave={scheduleClose}
                onClick={(e) => e.stopPropagation()}
                role="tooltip"
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: coords.width || 256,
                  transform: coords.placement === 'top' ? 'translateY(-100%)' : 'none',
                  zIndex: 9999,
                }}
                className="p-3 rounded-xl bg-[#0a0b10]/95 backdrop-blur-xl border border-white/[0.18] text-xs font-sans font-normal normal-case tracking-normal text-slate-200 leading-relaxed shadow-2xl pointer-events-auto text-left"
              >
                {text}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </span>
  )
}

export function ConfidenceBar({ label, value, color }) {
  const clamped = Math.min(Math.max(Number(value) || 0, 0), 100)
  return (
    <div className="mb-3.5 last:mb-0">
      <div className="flex justify-between text-sm sm:text-base mb-1.5 font-medium gap-2">
        <span className="text-slate-200 truncate">{label}</span>
        <span className="font-mono font-bold text-base shrink-0 tabular-nums" style={{ color }}>
          {value}%
        </span>
      </div>
      <div className="w-full bg-[#050507] rounded-full h-2.5 border border-white/[0.08] overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ type: 'spring', stiffness: 110, damping: 20 }}
          style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}44` }}
        />
      </div>
    </div>
  )
}

export function MarketMomentumDisplay({ value }) {
  const score = Math.min(Math.max(Number(value) || 0, 0), 100)
  let status = 'Balanced'
  let color = '#818cf8'
  let explanation = 'Healthy mix of buyers and sellers — neither stretched nor weak.'

  if (score < 30) {
    status = 'Oversold Zone'
    color = '#10b981'
    explanation = 'Heavy recent selling; often nears a short-term rebound.'
  } else if (score > 70) {
    status = 'Overheated Rally'
    color = '#f43f5e'
    explanation = 'Fast recent rise; higher chance of a brief pause or dip.'
  } else if (score < 45) {
    status = 'Mild Selling'
    color = '#f59e0b'
    explanation = 'Sellers have a slight edge; wait for stability.'
  }

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex justify-between items-baseline gap-2">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
          <span>Momentum (RSI-14)</span>
          <InfoTip
            label="What is Momentum RSI-14?"
            text="0–100 score of 14-day buying vs. selling speed. Below 30 = oversold; above 70 = overheated."
          />
        </span>
        <span className="font-mono text-2xl sm:text-3xl font-black text-slate-100 tabular-nums">
          {value}
        </span>
      </div>
      <div className="my-3.5">
        <div className="relative w-full h-3 bg-[#050507] rounded-full border border-white/[0.08] overflow-visible">
          <div className="absolute inset-0 flex rounded-full overflow-hidden">
            <div className="w-[30%] bg-emerald-500/20 border-r border-emerald-500/40" />
            <div className="w-[40%] bg-white/[0.03] border-r border-white/[0.08]" />
            <div className="w-[30%] bg-rose-500/20" />
          </div>
          <motion.div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md"
            initial={{ left: '50%' }}
            animate={{ left: `${score}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
          />
        </div>
        <div className="flex justify-between text-xs font-mono text-slate-400 mt-1.5 gap-2">
          <span>&lt;30 Oversold</span>
          <span className="hidden sm:inline">50 Mid</span>
          <span>&gt;70 Overheated</span>
        </div>
      </div>
      <p className="text-xs sm:text-sm font-medium leading-relaxed" style={{ color }}>
        {status} — <span className="text-slate-300 font-normal">{explanation}</span>
      </p>
    </div>
  )
}

export function SkeletonDashboard() {
  return (
    <div className="min-h-screen bg-[#000000] text-slate-100">
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 sm:py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="space-y-2">
            <div className="h-3.5 w-40 rounded-full skeleton-shimmer" />
            <div className="h-9 w-72 max-w-full rounded-xl skeleton-shimmer" />
            <div className="h-4 w-56 rounded-lg skeleton-shimmer" />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="h-11 w-48 rounded-xl skeleton-shimmer" />
            <div className="h-11 w-80 max-w-full rounded-2xl skeleton-shimmer" />
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 obsidian-glass border border-white/[0.08] rounded-2xl fluid-card space-y-4">
            <div className="h-7 w-96 max-w-full rounded-lg skeleton-shimmer" />
            <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
            <div className="h-24 rounded-xl skeleton-shimmer" />
          </div>
          <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 h-28 rounded-2xl border border-white/[0.08] skeleton-shimmer" />
            <div className="h-36 rounded-2xl border border-white/[0.08] skeleton-shimmer" />
            <div className="h-36 rounded-2xl border border-white/[0.08] skeleton-shimmer" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 xl:gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-96 rounded-2xl border border-white/[0.08] skeleton-shimmer" />
          ))}
        </div>
      </div>
    </div>
  )
}

export function ToastBanner({ toast, onDismiss }) {
  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
    info: <Info className="w-4 h-4 text-indigo-400 shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />,
  }

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 max-w-sm obsidian-glass border border-white/[0.14] rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3 text-sm text-slate-100"
        >
          {icons[toast.type || 'info']}
          <span className="leading-snug">{toast.message}</span>
          <button
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-100 transition-colors ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
