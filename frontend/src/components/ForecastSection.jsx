// Primary forecast tab: renders OverallSignalBanner, live market telemetry tiles,
// and 1d/5d/20d HorizonForecastCard probability breakdowns.
import { motion } from 'framer-motion'
import { ArrowUpRight, Calculator } from 'lucide-react'
import SpotlightCard from './SpotlightCard'
import AnimatedNumber from './AnimatedNumber'
import { ConfidenceBar, InfoTip, MarketMomentumDisplay } from './MarketDashboardPrimitives'
import {
  HORIZON_LABELS,
  OUTCOME_THEMES,
  PLAIN_FEATURE_NAMES,
  getOverallVerdict,
  getSimpleAdvice,
} from '../data/marketMetadata'

export function OverallSignalBanner({ predictions, latestData, onInspectDriver, onOpenSimulator }) {
  if (!predictions || !latestData) return null

  const p1 = predictions.predictions['1d']
  const p5 = predictions.predictions['5d']
  const verdict = getOverallVerdict(predictions, latestData)

  const drivers = [
    {
      key: 'agreement',
      title: 'Timeframe Alignment',
      summary:
        p1?.prediction_code === p5?.prediction_code
          ? 'Tomorrow and weekly signals point in the same direction.'
          : 'Short-term and weekly signals differ — sideways range likely.',
    },
    {
      key: 'momentum',
      title: 'Price Momentum',
      summary:
        latestData.rsi_14 > 70
          ? 'Recent rally looks overheated; watch for a brief pullback.'
          : latestData.rsi_14 < 30
          ? 'Heavily sold recently; near a typical rebound zone.'
          : `Balanced buying and selling pace (RSI ${latestData.rsi_14}).`,
    },
    {
      key: 'volatility',
      title: 'Daily Price Swings',
      summary:
        latestData.rolling_volatility_20d < 0.8
          ? 'Low day-to-day swings; steady market conditions.'
          : 'Larger daily swings; keep extra safety buffer.',
    },
  ]

  return (
    <SpotlightCard
      className="fluid-card h-full flex flex-col justify-between hover:border-white/[0.15]"
      style={{ borderColor: verdict.borderColor }}
      spotlightColor={
        verdict.mode === 'bullish'
          ? 'rgba(16, 185, 129, 0.13)'
          : verdict.mode === 'defensive'
          ? 'rgba(244, 63, 94, 0.13)'
          : 'rgba(99, 102, 241, 0.13)'
      }
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="min-w-0">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 block">
              Overall Market Outlook
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1 flex items-center gap-2.5 leading-snug">
              <span className="text-2xl shrink-0">{verdict.icon}</span>
              <span>{verdict.title}</span>
            </h2>
          </div>

          <span
            className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-mono font-bold tracking-wide ${verdict.badgeClass}`}
          >
            {verdict.badge}
          </span>
        </div>

        <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed">
          {verdict.desc}
        </p>
      </div>

      {/* Cohesive Hairline Driver Strip + Simulator Action */}
      <div className="mt-5 pt-4 border-t border-white/[0.08] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08] rounded-xl bg-[#050507]/85 border border-white/[0.08] overflow-hidden">
          {drivers.map((driver, idx) => (
            <button
              key={driver.key}
              type="button"
              onClick={() => onInspectDriver(driver.key)}
              className="text-left p-3.5 hover:bg-white/[0.04] transition-colors duration-150 group"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-mono font-bold text-indigo-300 uppercase tracking-wide">
                  0{idx + 1} · {driver.title}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-indigo-300 transition-colors shrink-0" />
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{driver.summary}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-400 font-mono inline-flex items-center gap-1.5">
            <span>Normal daily range: inside ±1.29%</span>
            <InfoTip
              side="top"
              label="What does ±1.29% mean?"
              text="Based on 19 years of NIFTY 50 data, daily moves within ±1.29% are normal market noise ('Staying Steady'). Larger moves trigger Upside or Downside alerts."
            />
          </span>
          <button
            type="button"
            onClick={onOpenSimulator}
            className="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full font-mono font-semibold bg-white/[0.07] hover:bg-indigo-500/20 text-indigo-200 border border-white/[0.14] hover:border-indigo-400/50 transition-all inline-flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5 text-indigo-300" />
            <span>Open ₹ Exposure Calculator</span>
          </button>
        </div>
      </div>
    </SpotlightCard>
  )
}

export function HorizonForecastCard({ horizonKey, horizonLabel, data, onInspect, index = 0 }) {
  const theme = OUTCOME_THEMES[data.prediction] || OUTCOME_THEMES['No significant move expected']
  const advice = getSimpleAdvice(horizonKey, data)

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: 0.04 * index, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <SpotlightCard
        onClick={() => onInspect(horizonKey)}
        ariaLabel={`Inspect ${horizonLabel} forecast details`}
        spotlightColor={theme.spotlight}
        className={`fluid-card h-full flex flex-col justify-between hover:border-indigo-400/45 group ${theme.cardBorder}`}
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2.5 pb-4 border-b border-white/[0.08] mb-4">
            <div className="min-w-0">
              <span className="text-xs font-mono text-indigo-400 font-bold uppercase tracking-wider block mb-0.5">
                {horizonKey.toUpperCase()} Outlook
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {horizonLabel}
              </h3>
            </div>
            <span
              className={`shrink-0 whitespace-nowrap text-xs font-mono font-bold px-3 py-1 rounded-full ${theme.badge}`}
            >
              {theme.label}
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-white/[0.025] border border-white/[0.07] mb-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
                Stance
              </span>
              <span className="text-xs font-mono text-amber-400 font-bold shrink-0">
                {advice.tag}
              </span>
            </div>
            <p className="text-base font-bold text-slate-100 flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${theme.dot} animate-pulse shrink-0`} />
              <span>{advice.action}</span>
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">{advice.detail}</p>
          </div>

          <div className="mb-4">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 mb-2.5 inline-flex items-center gap-1.5">
              <span>Chance of Each Outcome</span>
              <InfoTip
                side="top"
                label="How probabilities work"
                text="Shows the model's estimated odds of a >1.29% rally (Upside), >1.29% drop (Downside), or staying inside normal daily swings."
              />
            </p>
            {Object.entries(data.probabilities).map(([label, value]) => {
              let simpleLabel = 'Staying Steady'
              if (label.includes('UP')) simpleLabel = 'Upside Move'
              if (label.includes('DOWN')) simpleLabel = 'Downside Move'
              const barColor = (OUTCOME_THEMES[label] || {}).color || '#818cf8'
              return <ConfidenceBar key={label} label={simpleLabel} value={value} color={barColor} />
            })}
          </div>
        </div>

        {data.top_contributing_features && data.top_contributing_features.length > 0 && (
          <div className="pt-4 border-t border-white/[0.08]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 inline-flex items-center gap-1.5">
                <span>What Drove This Forecast</span>
                <InfoTip
                  side="top"
                  label="What are model drivers?"
                  text="The top market indicators that shaped this timeframe's prediction and how much weight each carried."
                />
              </p>
              <span className="text-xs font-mono text-slate-400 group-hover:text-indigo-300 transition-colors inline-flex items-center gap-1 shrink-0">
                <span>Inspect</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="divide-y divide-white/[0.07] rounded-xl bg-[#050507]/85 border border-white/[0.08] overflow-hidden">
              {data.top_contributing_features.slice(0, 3).map((f) => (
                <div
                  key={f.feature}
                  className="flex justify-between items-center text-sm text-slate-200 px-3.5 py-2"
                >
                  <span className="truncate pr-2">{PLAIN_FEATURE_NAMES[f.feature] || f.feature}</span>
                  <span className="font-mono text-indigo-300 font-bold shrink-0 tabular-nums">
                    {(f.importance * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SpotlightCard>
    </motion.div>
  )
}

export default function ForecastSection({
  predictions,
  latestData,
  onInspectHorizon,
  onInspectDriver,
  onOpenSimulator,
}) {
  const effectivePrice = latestData?.live_price ?? latestData?.close ?? 0
  const effectiveChange = latestData?.live_change_pct ?? latestData?.daily_return_pct ?? 0

  return (
    <motion.div
      key="forecast"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* 1. Asymmetric Command Bento: Regime Hero (7 cols) + Live Market Telemetry (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <OverallSignalBanner
            predictions={predictions}
            latestData={latestData}
            onInspectDriver={onInspectDriver}
            onOpenSimulator={onOpenSimulator}
          />
        </div>

        {latestData && (
          <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 gap-4 sm:gap-5">
            {/* Primary Market Spot Card (Spans 2 cols inside right bento) */}
            <SpotlightCard
              spotlightColor="rgba(16, 185, 129, 0.14)"
              className="sm:col-span-2 fluid-card hover:border-emerald-500/40 flex flex-col justify-between hover:-translate-y-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
                  {latestData.market_open ? 'NIFTY 50 Live Spot' : 'NIFTY 50 Latest Close'}
                </span>
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${
                    effectiveChange >= 0
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  }`}
                >
                  <AnimatedNumber
                    value={effectiveChange}
                    decimals={2}
                    prefix={effectiveChange >= 0 ? '+' : ''}
                    suffix="%"
                  />
                </span>
              </div>

              <div className="my-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-3xl sm:text-4xl font-black font-mono text-emerald-400 tracking-tight">
                  <AnimatedNumber value={effectivePrice} decimals={2} prefix="₹" />
                </span>
                <span className="text-xs font-mono text-slate-400">
                  52W: ₹{latestData.low_52w?.toLocaleString('en-IN')} – ₹{latestData.high_52w?.toLocaleString('en-IN')}
                </span>
              </div>
            </SpotlightCard>

            {/* Momentum Tile */}
            <SpotlightCard
              onClick={() => onInspectDriver('momentum')}
              ariaLabel="Inspect Price Momentum RSI-14"
              spotlightColor="rgba(99, 102, 241, 0.13)"
              className="fluid-card hover:border-indigo-400/40"
            >
              <MarketMomentumDisplay value={latestData.rsi_14} />
            </SpotlightCard>

            {/* Volatility Tile */}
            <SpotlightCard
              onClick={() => onInspectDriver('volatility')}
              ariaLabel="Inspect Market Calmness and Volatility"
              spotlightColor="rgba(245, 158, 11, 0.12)"
              className="fluid-card hover:border-amber-400/40 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                  <span>Daily Swings (20D)</span>
                  <InfoTip
                    label="What is 20D Volatility?"
                    text="Average daily % move over 20 trading days. Under 0.8% = calm; over 1.0% = choppier swings."
                  />
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-500 shrink-0" />
              </div>
              <span className="text-3xl font-black font-mono text-slate-100 my-2">
                <AnimatedNumber value={latestData.rolling_volatility_20d} decimals={2} suffix="%" />
              </span>
              <p className="text-xs sm:text-sm text-amber-300 font-medium pt-2 border-t border-white/[0.08]">
                {latestData.rolling_volatility_20d < 0.8
                  ? 'Calm & Steady Market'
                  : 'Higher Daily Swings'}
              </p>
            </SpotlightCard>
          </div>
        )}
      </div>

      {/* 2. Multi-Horizon Forecast Cards */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Forecasts by Timeframe</h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Odds of a major move (&gt;1.29%) vs. staying steady across 1 day, 5 days, and 1 month — click any card to explore
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 xl:gap-6">
          {Object.entries(predictions?.predictions || {}).map(([horizon, data], idx) => (
            <HorizonForecastCard
              key={horizon}
              horizonKey={horizon}
              horizonLabel={HORIZON_LABELS[horizon] || horizon}
              data={data}
              index={idx}
              onInspect={onInspectHorizon}
            />
          ))}
        </div>
      </section>
    </motion.div>
  )
}
