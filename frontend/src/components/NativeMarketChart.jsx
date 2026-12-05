// Interactive SVG market chart bound to GET /chart-data: supports 30D–1Y spans,
// Line/OHLC modes, MA-10/20/50 overlays, RSI-14 sub-panel, and crosshair inspection.
import { useEffect, useMemo, useState } from 'react'
import { Activity, CandlestickChart, LineChart } from 'lucide-react'
import SpotlightCard from './SpotlightCard'
import { InfoTip } from './MarketDashboardPrimitives'

const TIMEFRAMES = [
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '180D', days: 180 },
  { label: '1Y', days: 365 },
]

export default function NativeMarketChart({ apiBase, refreshKey = 0 }) {
  const [days, setDays] = useState(90)
  const [chartMode, setChartMode] = useState('area') // 'area' | 'ohlc'
  const [showMA10, setShowMA10] = useState(true)
  const [showMA20, setShowMA20] = useState(false)
  const [showMA50, setShowMA50] = useState(true)
  const [showRSI, setShowRSI] = useState(true)

  const [points, setPoints] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [hoverIdx, setHoverIdx] = useState(null)
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function loadChart() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${apiBase}/chart-data?days=${days}&t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Failed to load historical series')
        const json = await res.json()
        if (!cancelled) {
          const pts = json.points || []
          setPoints(pts)
          setHoverIdx(pts.length ? pts.length - 1 : null)
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Chart unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadChart()
    return () => {
      cancelled = true
    }
  }, [apiBase, days, refreshKey, retryTick])

  const activeIdx =
    hoverIdx !== null && points[hoverIdx] ? hoverIdx : points.length ? points.length - 1 : null
  const activePoint = activeIdx !== null ? points[activeIdx] : null

  const { minPrice, maxPrice, periodChangePct } = useMemo(() => {
    if (!points.length) return { minPrice: 22000, maxPrice: 26500, periodChangePct: 0 }
    const vals = []
    for (const p of points) {
      if (p.low != null) vals.push(p.low)
      if (p.high != null) vals.push(p.high)
      vals.push(p.close)
      if (showMA50 && p.ma_50 != null) vals.push(p.ma_50)
    }
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const pad = (max - min) * 0.08 || 200
    const first = points[0].close
    const last = points[points.length - 1].close
    const chg = first ? ((last - first) / first) * 100 : 0
    return { minPrice: min - pad, maxPrice: max + pad, periodChangePct: chg }
  }, [points, showMA50])

  const width = 1120
  const priceHeight = showRSI ? 300 : 360
  const rsiTop = 326
  const rsiHeight = 96
  const totalHeight = showRSI ? 454 : 400
  const pad = { top: 20, right: 24, bottom: showRSI ? 30 : 38, left: 78 }
  const plotW = width - pad.left - pad.right
  const plotH = priceHeight - pad.top - 16

  const getX = (idx) => {
    if (points.length <= 1) return pad.left
    return pad.left + (idx / (points.length - 1)) * plotW
  }

  const getY = (val) => {
    if (maxPrice === minPrice) return pad.top + plotH / 2
    return pad.top + plotH - ((val - minPrice) / (maxPrice - minPrice)) * plotH
  }

  const getRsiY = (val) => {
    const clamped = Math.min(100, Math.max(0, val))
    return rsiTop + rsiHeight - (clamped / 100) * rsiHeight
  }

  const buildLinePath = (key) => {
    let d = ''
    let started = false
    points.forEach((p, idx) => {
      const v = p[key]
      if (v === null || v === undefined) return
      d += `${started ? ' L' : 'M'} ${getX(idx).toFixed(1)} ${getY(v).toFixed(1)}`
      started = true
    })
    return d
  }

  const pricePath = buildLinePath('close')
  const areaPath =
    points.length > 1
      ? `${pricePath} L ${getX(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : ''

  const ma10Path = showMA10 ? buildLinePath('ma_10') : ''
  const ma20Path = showMA20 ? buildLinePath('ma_20') : ''
  const ma50Path = showMA50 ? buildLinePath('ma_50') : ''

  const rsiPath = useMemo(() => {
    if (!showRSI) return ''
    let d = ''
    let started = false
    points.forEach((p, idx) => {
      if (p.rsi_14 == null) return
      d += `${started ? ' L' : 'M'} ${getX(idx).toFixed(1)} ${getRsiY(p.rsi_14).toFixed(1)}`
      started = true
    })
    return d
  }, [points, showRSI])

  const candleWidth = Math.max(2, Math.min(10, (plotW / Math.max(points.length, 1)) * 0.62))

  return (
    <SpotlightCard
      spotlightColor="rgba(16, 185, 129, 0.10)"
      className="fluid-card h-full flex flex-col justify-between hover:border-white/[0.15]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 block mb-1">
            NIFTY 50 Price &amp; Technicals
          </span>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
            <h3 className="text-2xl sm:text-3xl font-mono font-black text-white tabular-nums">
              {activePoint ? `₹${activePoint.close.toLocaleString('en-IN')}` : '—'}
            </h3>
            {activePoint && (
              <span className="text-xs sm:text-sm font-mono text-slate-400 tabular-nums">
                <strong className="text-slate-200">{activePoint.date}</strong>
                {activePoint.daily_return_pct != null && (
                  <span
                    className={`ml-2 font-bold ${
                      activePoint.daily_return_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    ({activePoint.daily_return_pct >= 0 ? '+' : ''}
                    {activePoint.daily_return_pct}%)
                  </span>
                )}
              </span>
            )}
            <span
              className={`shrink-0 whitespace-nowrap text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border tabular-nums ${
                periodChangePct >= 0
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
                  : 'bg-rose-500/10 text-rose-300 border-rose-500/35'
              }`}
            >
              {days === 365 ? '1Y' : `${days}D`} Span: {periodChangePct >= 0 ? '+' : ''}
              {periodChangePct.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Chart Mode Toggle */}
          <div className="flex items-center bg-[#050507]/90 p-1 rounded-xl border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setChartMode('area')}
              title="Smooth closing price line chart"
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                chartMode === 'area'
                  ? 'bg-white/[0.11] text-white border border-white/[0.16]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" /> Line
            </button>
            <button
              type="button"
              onClick={() => setChartMode('ohlc')}
              title="Daily candlesticks showing Open, High, Low, and Close"
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                chartMode === 'ohlc'
                  ? 'bg-white/[0.11] text-white border border-white/[0.16]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <CandlestickChart className="w-3.5 h-3.5" /> OHLC
            </button>
          </div>

          {/* Timeframe Pills */}
          <div className="flex items-center bg-[#050507]/90 p-1 rounded-xl border border-white/[0.08]">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.days}
                type="button"
                onClick={() => setDays(tf.days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                  days === tf.days
                    ? 'bg-white/[0.12] text-white border border-white/[0.18] shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Overlay Toggles + Active OHLC Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMA10((v) => !v)}
            title="10-day moving average (short-term trend)"
            className={`px-2.5 py-1 rounded-lg font-mono font-semibold border transition-all ${
              showMA10
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-[#050507] text-slate-400 border-white/[0.08] hover:text-slate-200'
            }`}
          >
            MA-10
          </button>
          <button
            type="button"
            onClick={() => setShowMA20((v) => !v)}
            title="20-day moving average (monthly trend)"
            className={`px-2.5 py-1 rounded-lg font-mono font-semibold border transition-all ${
              showMA20
                ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/45'
                : 'bg-[#050507] text-slate-400 border-white/[0.08] hover:text-slate-200'
            }`}
          >
            MA-20
          </button>
          <button
            type="button"
            onClick={() => setShowMA50((v) => !v)}
            title="50-day moving average (medium-term baseline)"
            className={`px-2.5 py-1 rounded-lg font-mono font-semibold border transition-all ${
              showMA50
                ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
                : 'bg-[#050507] text-slate-400 border-white/[0.08] hover:text-slate-200'
            }`}
          >
            MA-50
          </button>
          <button
            type="button"
            onClick={() => setShowRSI((v) => !v)}
            title="Momentum gauge (0–100): above 70 = overheated, below 30 = oversold"
            className={`px-2.5 py-1 rounded-lg font-mono font-semibold border transition-all inline-flex items-center gap-1 ${
              showRSI
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-[#050507] text-slate-400 border-white/[0.08] hover:text-slate-200'
            }`}
          >
            <Activity className="w-3 h-3" /> RSI-14
          </button>
          <InfoTip
            label="Chart indicator guide"
            text="MA lines (10, 20, 50 days) smooth daily noise to reveal trend direction. RSI-14 tracks buying vs. selling speed (>70 overheated, <30 oversold). Hover chart to inspect any day."
          />
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 font-mono text-slate-400 tabular-nums">
            <span title="Opening price">O: <strong className="text-slate-200">{activePoint.open?.toLocaleString('en-IN') ?? '—'}</strong></span>
            <span title="Day's highest price">H: <strong className="text-emerald-400">{activePoint.high?.toLocaleString('en-IN') ?? '—'}</strong></span>
            <span title="Day's lowest price">L: <strong className="text-rose-400">{activePoint.low?.toLocaleString('en-IN') ?? '—'}</strong></span>
            <span title="Closing price">C: <strong className="text-white">{activePoint.close.toLocaleString('en-IN')}</strong></span>
            {activePoint.rsi_14 != null && (
              <span title="14-day momentum score (0–100)">RSI: <strong className="text-amber-300">{activePoint.rsi_14}</strong></span>
            )}
          </div>
        )}
      </div>

      {/* SVG Viewport */}
      {loading ? (
        <div className="w-full h-[360px] rounded-xl border border-white/[0.08] skeleton-shimmer flex items-center justify-center">
          <span className="text-sm font-mono text-slate-300 bg-black/80 px-4 py-2 rounded-lg border border-white/[0.12]">
            Loading {days === 365 ? '1Y' : `${days}D`} market series…
          </span>
        </div>
      ) : error ? (
        <div className="w-full h-[260px] rounded-xl border border-rose-500/30 bg-[#050507]/85 flex flex-col items-center justify-center gap-2 text-center px-4">
          <p className="text-sm text-rose-300 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="text-xs font-mono text-indigo-300 hover:underline"
          >
            ↻ Retry Chart Load
          </button>
        </div>
      ) : (
        <div className="w-full overflow-x-auto bg-[#030305] rounded-xl border border-white/[0.08] p-2 sm:p-3">
          <svg
            viewBox={`0 0 ${width} ${totalHeight}`}
            className="w-full h-auto min-w-[540px] sm:min-w-0 cursor-crosshair select-none"
            onMouseMove={(e) => {
              if (!points.length) return
              const rect = e.currentTarget.getBoundingClientRect()
              const svgX = ((e.clientX - rect.left) / rect.width) * width
              const relX = Math.max(0, Math.min(svgX - pad.left, plotW))
              const idx = Math.round((relX / plotW) * (points.length - 1))
              if (points[idx]) setHoverIdx(idx)
            }}
            onMouseLeave={() => {
              if (points.length) setHoverIdx(points.length - 1)
            }}
          >
            <defs>
              <linearGradient id="niftyOledArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Price Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
              const pVal = minPrice + pct * (maxPrice - minPrice)
              const yPos = getY(pVal)
              return (
                <g key={pct}>
                  <line
                    x1={pad.left}
                    y1={yPos}
                    x2={width - pad.right}
                    y2={yPos}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={pad.left - 10}
                    y={yPos + 4}
                    fill="#94a3b8"
                    fontSize="11.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="end"
                  >
                    ₹{Math.round(pVal).toLocaleString('en-IN')}
                  </text>
                </g>
              )
            })}

            {/* Price Series: Line/Area vs OHLC Candles */}
            {chartMode === 'area' ? (
              <>
                <path d={areaPath} fill="url(#niftyOledArea)" />
                <path d={pricePath} fill="none" stroke="#10b981" strokeWidth="2.4" />
              </>
            ) : (
              points.map((p, idx) => {
                if (p.open == null || p.high == null || p.low == null) return null
                const x = getX(idx)
                const isUp = p.close >= p.open
                const col = isUp ? '#10b981' : '#f43f5e'
                const yOpen = getY(p.open)
                const yClose = getY(p.close)
                const bodyTop = Math.min(yOpen, yClose)
                const bodyH = Math.max(1.5, Math.abs(yClose - yOpen))
                return (
                  <g key={p.date}>
                    <line
                      x1={x}
                      y1={getY(p.high)}
                      x2={x}
                      y2={getY(p.low)}
                      stroke={col}
                      strokeWidth="1.2"
                      opacity="0.9"
                    />
                    <rect
                      x={x - candleWidth / 2}
                      y={bodyTop}
                      width={candleWidth}
                      height={bodyH}
                      fill={col}
                      rx="1"
                    />
                  </g>
                )
              })
            )}

            {/* Moving Averages */}
            {ma50Path && (
              <path d={ma50Path} fill="none" stroke="#a855f7" strokeWidth="1.8" strokeDasharray="4 3" opacity="0.88" />
            )}
            {ma20Path && (
              <path d={ma20Path} fill="none" stroke="#818cf8" strokeWidth="1.8" opacity="0.9" />
            )}
            {ma10Path && (
              <path d={ma10Path} fill="none" stroke="#f59e0b" strokeWidth="1.8" opacity="0.92" />
            )}

            {/* Optional RSI Sub-Panel */}
            {showRSI && (
              <g>
                <line
                  x1={pad.left}
                  y1={rsiTop - 8}
                  x2={width - pad.right}
                  y2={rsiTop - 8}
                  stroke="rgba(255,255,255,0.10)"
                />
                <rect
                  x={pad.left}
                  y={getRsiY(70)}
                  width={plotW}
                  height={getRsiY(30) - getRsiY(70)}
                  fill="rgba(255,255,255,0.03)"
                />
                {[30, 50, 70].map((lvl) => (
                  <g key={lvl}>
                    <line
                      x1={pad.left}
                      y1={getRsiY(lvl)}
                      x2={width - pad.right}
                      y2={getRsiY(lvl)}
                      stroke={lvl === 70 ? '#f43f5e' : lvl === 30 ? '#10b981' : 'rgba(255,255,255,0.15)'}
                      strokeDasharray="3 3"
                      opacity="0.6"
                    />
                    <text
                      x={pad.left - 10}
                      y={getRsiY(lvl) + 4}
                      fill="#94a3b8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                      textAnchor="end"
                    >
                      {lvl}
                    </text>
                  </g>
                ))}
                <text
                  x={pad.left + 8}
                  y={rsiTop + 13}
                  fill="#cbd5e1"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  RSI-14
                </text>
                {rsiPath && <path d={rsiPath} fill="none" stroke="#818cf8" strokeWidth="1.8" />}
              </g>
            )}

            {/* Crosshair & Active Markers */}
            {activeIdx !== null && activePoint && (
              <g>
                <line
                  x1={getX(activeIdx)}
                  y1={pad.top}
                  x2={getX(activeIdx)}
                  y2={showRSI ? rsiTop + rsiHeight : pad.top + plotH}
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={getX(activeIdx)}
                  cy={getY(activePoint.close)}
                  r="5"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                {showRSI && activePoint.rsi_14 != null && (
                  <circle
                    cx={getX(activeIdx)}
                    cy={getRsiY(activePoint.rsi_14)}
                    r="4"
                    fill="#818cf8"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            )}

            {/* X-Axis Dates */}
            {points
              .filter((_, i) => i % Math.max(1, Math.ceil(points.length / 7)) === 0)
              .map((p) => {
                const idx = points.indexOf(p)
                return (
                  <text
                    key={p.date}
                    x={getX(idx)}
                    y={totalHeight - 8}
                    fill="#94a3b8"
                    fontSize="11.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="middle"
                  >
                    {p.date}
                  </text>
                )
              })}
          </svg>
        </div>
      )}
    </SpotlightCard>
  )
}
