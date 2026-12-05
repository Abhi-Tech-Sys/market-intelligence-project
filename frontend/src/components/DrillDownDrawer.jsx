// Slide-over inspection drawer: context-aware horizon/driver details,
// interactive ₹ Capital & Volatility Calculator, and evaluated model backtest summary.
import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calculator, Cpu, Layers, ShieldCheck, X } from 'lucide-react'
import {
  HORIZON_DAYS_MAP,
  HORIZON_LABELS,
  MODEL_TELEMETRY,
  OUTCOME_THEMES,
  PLAIN_FEATURE_NAMES,
  getSimpleAdvice,
} from '../data/marketMetadata'

const CAPITAL_PRESETS = [
  { label: '₹1L', value: 100000 },
  { label: '₹5L', value: 500000 },
  { label: '₹10L', value: 1000000 },
  { label: '₹25L', value: 2500000 },
]

function formatSignalCode(code) {
  if (code === 1) return 'Up'
  if (code === -1) return 'Down'
  return 'Steady'
}

export default function DrillDownDrawer({ drawerState, onClose, predictions, latestData }) {
  const [capital, setCapital] = useState(500000)
  const [simHorizon, setSimHorizon] = useState('1d')

  const isOpen = Boolean(drawerState)
  const effectiveHorizon = drawerState?.type === 'horizon' ? drawerState.key : simHorizon

  const volPct = Number(latestData?.rolling_volatility_20d) || 1.0
  const horizonDays = HORIZON_DAYS_MAP[effectiveHorizon] || 1

  const simMetrics = useMemo(() => {
    const safeCap = Math.max(0, Number(capital) || 0)
    const sigmaHorizonPct = volPct * Math.sqrt(horizonDays)
    const swingRupees = safeCap * (sigmaHorizonPct / 100)
    const regimeThresholdRupees = safeCap * 0.0129
    const hPred = predictions?.predictions?.[effectiveHorizon]
    const upProb = hPred?.probabilities?.['Significant UP move expected'] ?? 0
    const downProb = hPred?.probabilities?.['Significant DOWN move expected'] ?? 0
    const steadyProb = hPred?.probabilities?.['No significant move expected'] ?? 0
    return {
      sigmaHorizonPct,
      swingRupees,
      regimeThresholdRupees,
      upProb,
      downProb,
      steadyProb,
    }
  }, [capital, volPct, horizonDays, predictions, effectiveHorizon])

  const renderContextHeaderAndBody = () => {
    if (!drawerState) return null

    if (drawerState.type === 'horizon') {
      const hKey = drawerState.key
      const data = predictions?.predictions?.[hKey]
      if (!data) return null
      const theme = OUTCOME_THEMES[data.prediction] || OUTCOME_THEMES['No significant move expected']
      const advice = getSimpleAdvice(hKey, data)

      return (
        <>
          <div className="pb-4 border-b border-white/[0.09]">
            <span className="text-xs font-mono uppercase tracking-wider text-indigo-400 font-bold">
              Horizon Drill-Down
            </span>
            <h3 className="text-2xl font-extrabold text-slate-100 mt-1">
              {HORIZON_LABELS[hKey] || hKey}
            </h3>
            <span
              className={`inline-block mt-2.5 px-3 py-1 rounded-full text-xs font-bold ${theme.badge}`}
            >
              {theme.label}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#050507]/90 border border-white/[0.09] space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400 uppercase font-bold">Actionable Stance</span>
              <span className="text-amber-400 font-bold">{advice.tag}</span>
            </div>
            <p className="text-base font-bold text-slate-100">{advice.action}</p>
            <p className="text-sm text-slate-300 leading-relaxed">{advice.detail}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#050507]/90 border border-white/[0.09] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold text-indigo-400">
              <Layers className="w-3.5 h-3.5" /> What Influenced This Signal Most ({hKey.toUpperCase()})
            </div>
            {(data.top_contributing_features || []).map((f) => (
              <div
                key={f.feature}
                className="flex items-center justify-between text-sm bg-black/75 px-3 py-2 rounded-lg border border-white/[0.09]"
              >
                <span className="text-slate-200">
                  {PLAIN_FEATURE_NAMES[f.feature] || f.feature}
                </span>
                <span className="font-mono font-bold text-indigo-300">
                  {(f.importance * 100).toFixed(1)}%
                </span>
              </div>
            ))}
            <p className="text-xs text-slate-400 leading-relaxed pt-1">
              What &ldquo;Staying Steady&rdquo; means: daily moves within <strong>±1.29%</strong> (typical market noise over 19 years) are treated as normal sideways action rather than a breakout.
            </p>
          </div>
        </>
      )
    }

    if (drawerState.type === 'driver') {
      const driverMap = {
        agreement: {
          title: 'Timeframe Agreement',
          badge: 'Do Short & Weekly Signals Match?',
          body: 'Compares Tomorrow (1D), Weekly (5D), and Monthly (20D) signals. When multiple timeframes point the same way, the trend is usually stronger than a one-day bounce.',
          statLabel: '1D vs 5D Signal',
          statVal: `${formatSignalCode(predictions?.predictions?.['1d']?.prediction_code)} vs ${formatSignalCode(predictions?.predictions?.['5d']?.prediction_code)}`,
        },
        momentum: {
          title: 'Price Momentum (RSI-14)',
          badge: 'Buying vs Selling Speed (0–100)',
          body: 'Tracks how fast the market has been rising or falling over the past 14 sessions. Below 30 often signals oversold exhaustion (due for a bounce); above 70 signals an overheated rally.',
          statLabel: 'Current RSI-14',
          statVal: `${latestData?.rsi_14 ?? '—'}`,
        },
        volatility: {
          title: 'Daily Price Swings (20D)',
          badge: 'Market Calmness vs Risk',
          body: 'Measures average daily % ups and downs over the last 20 trading days. Under 0.8% means calm, orderly trading; above 1.0% means choppier swings that need more caution.',
          statLabel: 'Current 20D Volatility',
          statVal: `${latestData?.rolling_volatility_20d ?? '—'}%`,
        },
      }
      const info = driverMap[drawerState.key] || driverMap.volatility
      return (
        <>
          <div className="pb-4 border-b border-white/[0.09]">
            <span className="text-xs font-mono uppercase tracking-wider text-indigo-400 font-bold">
              Signal Driver Deep-Dive
            </span>
            <h3 className="text-2xl font-extrabold text-slate-100 mt-1">{info.title}</h3>
            <span className="inline-block mt-2.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-400/35">
              {info.badge}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#050507]/90 border border-white/[0.09] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400 uppercase">{info.statLabel}</span>
              <span className="text-xl font-mono font-bold text-indigo-300">{info.statVal}</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed pt-1">{info.body}</p>
          </div>
        </>
      )
    }

    return (
      <div className="pb-4 border-b border-white/[0.09]">
        <span className="text-xs font-mono uppercase tracking-wider text-indigo-400 font-bold">
          Risk &amp; Exposure Simulator
        </span>
        <h3 className="text-2xl font-extrabold text-slate-100 mt-1">
          ₹ Capital &amp; Volatility Exposure
        </h3>
        <p className="text-sm text-slate-400 mt-1">
          Translate current market volatility and model odds into rupee risk estimates.
        </p>
      </div>
    )
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-lg obsidian-glass border-l border-white/[0.12] z-50 overflow-y-auto p-5 sm:p-7 space-y-5 shadow-2xl"
            aria-label="Intelligence Drill-Down Drawer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400">Press Esc to close</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-2 rounded-xl bg-black/80 border border-white/[0.12] text-slate-300 hover:text-white hover:border-white/[0.25] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderContextHeaderAndBody()}

            {/* Interactive ₹ Capital & Volatility Exposure Calculator */}
            <div className="p-5 rounded-2xl bg-[#050507]/90 border border-indigo-500/35 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
                  <Calculator className="w-4 h-4" />
                  <span>₹ Capital &amp; Volatility Calculator</span>
                </div>
                <span className="text-xs font-mono text-slate-400">
                  20D Vol: {volPct.toFixed(2)}%
                </span>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-mono text-slate-400 uppercase font-semibold">
                  Sample Investment Amount (₹)
                </label>
                <input
                  type="number"
                  min={10000}
                  step={25000}
                  value={capital}
                  onChange={(e) => setCapital(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/[0.14] focus:border-indigo-400 focus:outline-none font-mono font-bold text-slate-100 text-base"
                />
                <div className="grid grid-cols-4 gap-2">
                  {CAPITAL_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setCapital(p.value)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${
                        Number(capital) === p.value
                          ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                          : 'bg-black/70 text-slate-400 border-white/[0.09] hover:text-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {drawerState?.type !== 'horizon' && (
                <div className="flex items-center gap-2">
                  {(['1d', '5d', '20d']).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setSimHorizon(h)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${
                        simHorizon === h
                          ? 'bg-white/[0.12] text-white border-white/[0.22]'
                          : 'bg-black/70 text-slate-400 border-white/[0.09] hover:text-slate-200'
                      }`}
                    >
                      {h.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-black/80 border border-white/[0.09]">
                  <span className="text-xs font-mono text-slate-400 block">
                    Typical {horizonDays}D Swing
                  </span>
                  <span className="text-base sm:text-lg font-mono font-bold text-amber-300">
                    ±₹{Math.round(simMetrics.swingRupees).toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-mono text-slate-500 block">
                    ±{simMetrics.sigmaHorizonPct.toFixed(2)}% (1σ range)
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-black/80 border border-white/[0.09]">
                  <span className="text-xs font-mono text-slate-400 block">
                    Major Move (±1.29%)
                  </span>
                  <span className="text-base sm:text-lg font-mono font-bold text-indigo-300">
                    ±₹{Math.round(simMetrics.regimeThresholdRupees).toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-mono text-slate-500 block">
                    Signal trigger level
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300 bg-black/75 px-3 py-2 rounded-lg border border-white/[0.09]">
                <span>Forecast Odds ({effectiveHorizon.toUpperCase()}):</span>
                <span>
                  <strong className="text-emerald-400">Up {simMetrics.upProb}%</strong> ·{' '}
                  <strong className="text-indigo-300">Steady {simMetrics.steadyProb}%</strong> ·{' '}
                  <strong className="text-rose-400">Down {simMetrics.downProb}%</strong>
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Roughly 2 out of 3 periods stay within the typical rupee swing above; moves beyond ±1.29% are major trend shifts.
              </p>
            </div>

            {/* Compact Evaluated Model Telemetry */}
            <div className="p-4 rounded-2xl bg-[#050507]/90 border border-white/[0.09] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-indigo-400">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Evaluated Model Telemetry</span>
                </div>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>

              <p className="text-xs text-slate-400">
                {MODEL_TELEMETRY.modelFamily} · Backtested on {MODEL_TELEMETRY.testSessions}
              </p>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl bg-black/80 border border-white/[0.09]">
                  <span className="text-sm font-mono font-bold text-indigo-300 block">
                    {MODEL_TELEMETRY.balancedAccuracy1d}
                  </span>
                  <span className="text-xs text-slate-400 block">
                    Bal. Acc ({MODEL_TELEMETRY.randomBaseline} guess)
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/80 border border-white/[0.09]">
                  <span className="text-sm font-mono font-bold text-emerald-400 block">
                    {MODEL_TELEMETRY.winRate}
                  </span>
                  <span className="text-xs text-slate-400 block">Buy Call Win Rate</span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/80 border border-white/[0.09]">
                  <span className="text-sm font-mono font-bold text-amber-300 block">
                    {MODEL_TELEMETRY.volatilityDampening}
                  </span>
                  <span className="text-xs text-slate-400 block">Risk Dampening</span>
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Worst historical peak-to-bottom drop (max drawdown): {MODEL_TELEMETRY.strategyDrawdown} with cash defense ({MODEL_TELEMETRY.cashAllocation}) vs{' '}
                {MODEL_TELEMETRY.buyHoldDrawdown} staying fully invested. Excludes brokerage/taxes.
              </p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
