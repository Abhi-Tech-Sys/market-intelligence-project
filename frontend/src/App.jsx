// Dashboard shell: handles market-hours polling (60s NSE open / 5m closed),
// keyboard shortcuts (1, 2, R, Esc), tab navigation, and slide-over drill-down state.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { BarChart3, Check, Copy, Pause, Play, RefreshCw, TrendingUp } from 'lucide-react'
import ForecastSection from './components/ForecastSection'
import ChartsAndFundamentalsTab from './components/ChartsAndFundamentalsTab'
import DrillDownDrawer from './components/DrillDownDrawer'
import { SkeletonDashboard, ToastBanner } from './components/MarketDashboardPrimitives'
import { getOverallVerdict } from './data/marketMetadata'

const API_BASE = (import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000').replace(/\/+$/, '')
const IS_LOCAL = API_BASE.includes('localhost') || API_BASE.includes('127.0.0.1')

function format24hTo12h(hour, minute) {
  const hNum = Number(hour)
  const period = hNum >= 12 ? 'PM' : 'AM'
  const h12 = hNum % 12 === 0 ? 12 : hNum % 12
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`
}

function formatLiveTimestamp12h(rawTimestamp) {
  if (!rawTimestamp || typeof rawTimestamp !== 'string') return ''
  // Converts "YYYY-MM-DD HH:MM IST" into "YYYY-MM-DD h:mm AM/PM IST"
  return rawTimestamp.replace(/\b(\d{1,2}):(\d{2})\s*IST\b/i, (_, h, m) => `${format24hTo12h(h, m)} IST`)
}

function getIstMarketClock() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  const day = map.weekday
  const hour = Number(map.hour)
  const minute = Number(map.minute)
  const isWeekday = !['Sat', 'Sun'].includes(day)
  const totalMins = hour * 60 + minute
  const isOpen = isWeekday && totalMins >= 9 * 60 + 15 && totalMins <= 15 * 60 + 30
  return {
    isOpen,
    clockLabel: `${format24hTo12h(hour, minute)} IST`,
  }
}

function App() {
  const [predictions, setPredictions] = useState(null)
  const [latestData, setLatestData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('forecast') // 'forecast' | 'charts'
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true)
  const [drawerState, setDrawerState] = useState(null)
  const [toast, setToast] = useState(null)
  const [copied, setCopied] = useState(false)
  const [chartRefreshKey, setChartRefreshKey] = useState(0)
  const [istClock, setIstClock] = useState(getIstMarketClock)

  const toastTimerRef = useRef(null)

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3200)
  }, [])

  const fetchWithTimeout = useCallback(async (url, options = {}, timeoutMs = 25000) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(url, { ...options, signal: controller.signal })
      clearTimeout(timer)
      return res
    } catch (err) {
      clearTimeout(timer)
      throw err
    }
  }, [])

  const loadMarketData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setError(null)
      const maxAttempts = IS_LOCAL ? 2 : 8
      let attempt = 0
      let lastError = null

      while (attempt < maxAttempts) {
        attempt++
        try {
          const ts = Date.now()
          const [predRes, latestRes] = await Promise.all([
            fetchWithTimeout(`${API_BASE}/predict?t=${ts}`, { cache: 'no-store' }, 25000),
            fetchWithTimeout(`${API_BASE}/latest-data?t=${ts}`, { cache: 'no-store' }, 25000),
          ])
          if (!predRes.ok || !latestRes.ok) {
            throw new Error('Server returned an error status')
          }
          const predData = await predRes.json()
          const latest = await latestRes.json()

          setPredictions(predData)
          setLatestData(latest)
          setError(null)
          setLoading(false)
          return true
        } catch (err) {
          lastError = err
          if (IS_LOCAL) break
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 3000))
          }
        }
      }

      setLoading(false)
      if (!silent) {
        setError(
          lastError?.name === 'AbortError' || lastError?.message?.includes('Failed to fetch')
            ? 'Backend is currently starting up or unreachable. Please refresh in a moment.'
            : lastError?.message || 'Could not connect to backend.'
        )
      }
      return false
    },
    [fetchWithTimeout]
  )

  const handleManualSync = useCallback(async () => {
    if (syncing) return
    setSyncing(true)
    try {
      const res = await fetchWithTimeout(
        `${API_BASE}/refresh-data`,
        { method: 'POST', cache: 'no-store' },
        45000
      )
      if (!res.ok) throw new Error('Refresh endpoint returned an error')
      await loadMarketData({ silent: true })
      setChartRefreshKey((k) => k + 1)
      showToast('Market data & live quotes synced.', 'success')
    } catch (err) {
      showToast(err?.message || 'Sync failed — serving cached dataset.', 'error')
    } finally {
      setSyncing(false)
    }
  }, [syncing, fetchWithTimeout, loadMarketData, showToast])

  const handleCopyBrief = useCallback(async () => {
    if (!predictions || !latestData) return
    const verdict = getOverallVerdict(predictions, latestData)
    const p1 = predictions.predictions['1d']
    const p5 = predictions.predictions['5d']
    const p20 = predictions.predictions['20d']
    const price = latestData.live_price ?? latestData.close
    const chg = latestData.live_change_pct ?? latestData.daily_return_pct

    const brief = [
      `NIFTY 50 Intelligence Brief (${predictions.based_on_data_through})`,
      `Spot: ₹${Number(price).toLocaleString('en-IN')} (${chg >= 0 ? '+' : ''}${chg}%) | RSI-14: ${latestData.rsi_14} | 20D Vol: ${latestData.rolling_volatility_20d}%`,
      `Overall Regime: ${verdict.badge} — ${verdict.title}`,
      `• 1D: ${p1?.prediction} (Up ${p1?.probabilities['Significant UP move expected']}% / Steady ${p1?.probabilities['No significant move expected']}% / Down ${p1?.probabilities['Significant DOWN move expected']}%)`,
      `• 5D: ${p5?.prediction} (Up ${p5?.probabilities['Significant UP move expected']}% / Steady ${p5?.probabilities['No significant move expected']}% / Down ${p5?.probabilities['Significant DOWN move expected']}%)`,
      `• 20D: ${p20?.prediction} (Up ${p20?.probabilities['Significant UP move expected']}% / Steady ${p20?.probabilities['No significant move expected']}% / Down ${p20?.probabilities['Significant DOWN move expected']}%)`,
      `52W Range: ₹${latestData.low_52w?.toLocaleString('en-IN')} – ₹${latestData.high_52w?.toLocaleString('en-IN')} | P/E: ${latestData.pe_ratio}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(brief)
      setCopied(true)
      showToast('Intelligence brief copied to clipboard.', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showToast('Clipboard permission unavailable in this browser.', 'error')
    }
  }, [predictions, latestData, showToast])

  useEffect(() => {
    loadMarketData()
    const clockTimer = setInterval(() => setIstClock(getIstMarketClock()), 15000)
    return () => clearInterval(clockTimer)
  }, [loadMarketData])

  const isMarketLive = Boolean(latestData?.market_open ?? istClock.isOpen)
  const refreshIntervalMs = isMarketLive ? 60 * 1000 : 5 * 60 * 1000

  useEffect(() => {
    if (!autoRefreshEnabled) return undefined
    const timer = setInterval(() => {
      loadMarketData({ silent: true })
    }, refreshIntervalMs)
    return () => clearInterval(timer)
  }, [autoRefreshEnabled, refreshIntervalMs, loadMarketData])

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) {
        if (e.key === 'Escape' && drawerState) setDrawerState(null)
        return
      }
      if (e.key === 'Escape') {
        setDrawerState(null)
      } else if (e.key === '1') {
        setActiveTab('forecast')
      } else if (e.key === '2') {
        setActiveTab('charts')
      } else if (e.key.toLowerCase() === 'r') {
        handleManualSync()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerState, handleManualSync])

  const verdict = useMemo(() => getOverallVerdict(predictions, latestData), [predictions, latestData])

  if (loading) {
    return (
      <MotionConfig reducedMotion="user">
        <SkeletonDashboard />
      </MotionConfig>
    )
  }

  if (error && !predictions) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#000000] flex items-center justify-center px-4">
          <div className="obsidian-glass border border-rose-500/40 rounded-2xl p-8 max-w-lg shadow-2xl w-full text-center">
            <span className="text-4xl block mb-3">⚠️</span>
            <h2 className="text-xl font-bold text-rose-400 mb-2">Unable to Connect</h2>
            <p className="text-slate-300 text-sm mb-6 leading-relaxed">{error}</p>
            <button
              onClick={() => {
                setLoading(true)
                loadMarketData()
              }}
              className="w-full py-3 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl text-sm font-semibold transition-all shadow-lg shadow-indigo-500/20"
            >
              ↻ Retry Connection
            </button>
          </div>
        </div>
      </MotionConfig>
    )
  }

  const tabs = [
    { id: 'forecast', label: 'Market Forecast & Signals', icon: TrendingUp },
    { id: 'charts', label: 'Live Charts & Fundamentals', icon: BarChart3 },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#000000] text-slate-100 selection:bg-indigo-500 selection:text-white relative overflow-x-hidden">
        {/* Subtle Regime-Reactive Ambient Glow over True OLED Black */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-all duration-700"
          style={{
            backgroundImage: `radial-gradient(circle at 12% 10%, ${verdict.ambientPrimary} 0%, transparent 42%), radial-gradient(circle at 88% 88%, ${verdict.ambientSecondary} 0%, transparent 42%)`,
          }}
        />

        {/* Device-Adaptive Widescreen Container */}
        <div className="relative z-10 w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 sm:py-6">
          {/* Header Bar */}
          <header className="mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-white/[0.09]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                <span
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    isMarketLive ? 'bg-emerald-400' : 'bg-indigo-400'
                  }`}
                />
                <span
                  className="text-xs font-mono uppercase tracking-widest text-indigo-300 font-bold"
                  title={isMarketLive ? 'Auto-refreshing every 60s' : 'Auto-refreshing every 5m'}
                >
                  {isMarketLive
                    ? `NSE Open · ${istClock.clockLabel}`
                    : `Market Closed · ${istClock.clockLabel}`}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                NIFTY 50 Intelligence
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                <span>
                  Session close{' '}
                  <span className="text-slate-200 font-semibold">
                    {predictions?.based_on_data_through || '—'}
                  </span>
                </span>
                {latestData?.live_timestamp && !latestData.live_timestamp.endsWith('Close') && (
                  <span className="text-emerald-400">
                    · {isMarketLive ? 'Live quote' : 'Last intraday quote'}:{' '}
                    {formatLiveTimestamp12h(latestData.live_timestamp)}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
              {/* Compact Utility Action Group */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#050507]/90 rounded-2xl border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setAutoRefreshEnabled((prev) => {
                      const next = !prev
                      showToast(
                        next
                          ? `Auto-refresh resumed (${isMarketLive ? '60s' : '5m'}).`
                          : 'Auto-refresh paused.',
                        'info'
                      )
                      return next
                    })
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold transition-all duration-150 inline-flex items-center gap-1.5 ${
                    autoRefreshEnabled
                      ? 'text-emerald-300 hover:bg-white/[0.06]'
                      : 'text-amber-300 hover:bg-white/[0.06]'
                  }`}
                  title={
                    isMarketLive
                      ? 'Auto-refreshing every 60s while NSE is open'
                      : 'Auto-refreshing every 5m while market is closed'
                  }
                >
                  {autoRefreshEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoRefreshEnabled ? 'Auto' : 'Paused'}</span>
                </button>

                <span className="h-4 w-px bg-white/[0.08]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="px-3 py-2 rounded-xl text-xs font-mono font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] transition-all duration-150 inline-flex items-center gap-1.5"
                  title="Copy a plain-text market summary to clipboard"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Brief'}</span>
                </button>

                <span className="h-4 w-px bg-white/[0.08]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncing}
                  title="Fetch latest NSE prices and update forecasts (shortcut: R)"
                  className="px-3 py-2 rounded-xl text-xs font-mono font-bold text-slate-100 hover:text-white hover:bg-white/[0.07] transition-all duration-150 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-indigo-300' : ''}`} />
                  <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
                </button>
              </div>

              {/* De-Saturated Frosted Glass Tab Switcher */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-[#050507]/90 rounded-2xl border border-white/[0.08] w-full sm:w-auto">
                {tabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative flex-1 sm:flex-initial justify-center px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors duration-150 flex items-center gap-2 whitespace-nowrap ${
                        isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="activeTabPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 bg-white/[0.10] border border-white/[0.16] rounded-xl backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                        />
                      )}
                      <Icon className={`w-4 h-4 relative z-10 shrink-0 ${isActive ? 'text-indigo-300' : ''}`} />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </header>

          {/* Active View */}
          <AnimatePresence mode="wait">
            {activeTab === 'forecast' ? (
              <ForecastSection
                predictions={predictions}
                latestData={latestData}
                onInspectHorizon={(key) => setDrawerState({ type: 'horizon', key })}
                onInspectDriver={(key) => setDrawerState({ type: 'driver', key })}
                onOpenSimulator={() => setDrawerState({ type: 'simulator' })}
              />
            ) : (
              <ChartsAndFundamentalsTab
                latestData={latestData}
                apiBase={API_BASE}
                refreshKey={chartRefreshKey}
              />
            )}
          </AnimatePresence>

          {/* Clean Footer */}
          <footer className="mt-8 sm:mt-10 pt-5 border-t border-white/[0.08] flex flex-col lg:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div className="text-center lg:text-left space-y-1">
              <p className="font-semibold text-slate-200 text-sm">
                NIFTY 50 Intelligence
              </p>
              <p className="text-slate-400">
                Statistical regime estimates for market research only — not financial advice.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 font-mono">
              <button
                type="button"
                onClick={() => setDrawerState({ type: 'simulator' })}
                title="View backtested model accuracy and calculate ₹ risk swings"
                className="px-3 py-1.5 rounded-lg bg-[#050507]/90 hover:bg-white/[0.06] border border-white/[0.09] hover:border-indigo-400/45 text-indigo-300 transition-colors"
              >
                Model Track Record &amp; Risk Calculator ↗
              </button>
              <span className="hidden sm:inline-block px-3 py-1.5 rounded-lg bg-[#050507]/80 border border-white/[0.08] text-slate-400">
                [1] Forecast · [2] Charts · [R] Sync · [Esc] Close
              </span>
            </div>
          </footer>
        </div>

        <DrillDownDrawer
          drawerState={drawerState}
          onClose={() => setDrawerState(null)}
          predictions={predictions}
          latestData={latestData}
        />

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </MotionConfig>
  )
}

export default App
