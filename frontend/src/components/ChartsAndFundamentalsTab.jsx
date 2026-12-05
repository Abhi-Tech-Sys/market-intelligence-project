// Secondary analytics tab: embeds NativeMarketChart, 52-week MarketPositionCard,
// index valuation KPIs, and interactive Top 5 sector constituent weights.
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronRight, ExternalLink } from 'lucide-react'
import SpotlightCard from './SpotlightCard'
import NativeMarketChart from './NativeMarketChart'
import { InfoTip } from './MarketDashboardPrimitives'
import { SECTOR_DATA } from '../data/marketMetadata'

export function MarketPositionCard({ latestData }) {
  const low52 = latestData?.low_52w ?? 22231.8
  const high52 = latestData?.high_52w ?? 26328.55
  const current = latestData?.live_price ?? latestData?.close ?? 25884.5

  const span = high52 - low52
  const pct = span > 0 ? Math.min(100, Math.max(0, ((current - low52) / span) * 100)) : 50

  let posLabel, posColor, posDetail
  if (pct >= 85) {
    posLabel = 'Near 52-Week High — Strong Uptrend'
    posColor = '#10b981'
    posDetail =
      'Trading close to annual highs with buyers in control of the primary trend.'
  } else if (pct >= 55) {
    posLabel = 'Upper Half of Range — Constructive Bias'
    posColor = '#818cf8'
    posDetail =
      'Comfortably above mid-range with steady upward positioning.'
  } else if (pct >= 35) {
    posLabel = 'Mid-Range — Neutral Balance'
    posColor = '#f59e0b'
    posDetail =
      'Near the center of its 52-week channel with balanced supply and demand.'
  } else {
    posLabel = 'Lower Half of Range — Defensive Zone'
    posColor = '#f43f5e'
    posDetail =
      'Trading in the lower half of its annual range; monitor downside support.'
  }

  return (
    <SpotlightCard
      spotlightColor="rgba(16, 185, 129, 0.11)"
      className="fluid-card h-full flex flex-col justify-between hover:border-white/[0.15]"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2.5 mb-5">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 block mb-1">
              52-Week Range
            </span>
            <h3 className="text-xl font-bold text-white leading-snug inline-flex items-center gap-1.5">
              <span>Market Position</span>
              <InfoTip
                label="What is Market Position?"
                text="Shows where today's index sits between its lowest (0%) and highest (100%) level over the past 52 weeks."
              />
            </h3>
          </div>
          <span
            className="shrink-0 px-3 py-1 rounded-full text-xs font-mono font-bold border whitespace-nowrap tabular-nums"
            style={{ color: posColor, borderColor: `${posColor}55`, background: `${posColor}18` }}
          >
            {Math.round(pct)}% of Range
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-3 mb-6">
          <span className="text-3xl sm:text-4xl font-mono font-black text-white tracking-tight tabular-nums">
            ₹{current.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-xs font-mono text-slate-400 uppercase">
            {latestData?.market_open ? 'Live Spot' : 'Latest Close'}
          </span>
        </div>

        <div className="mb-5">
          <div className="flex justify-between text-xs font-mono text-slate-400 mb-2 gap-2 tabular-nums">
            <span>
              52W Low
              <br />
              <strong className="text-rose-400 text-sm">₹{low52.toLocaleString('en-IN')}</strong>
            </span>
            <span className="text-right">
              52W High
              <br />
              <strong className="text-emerald-400 text-sm">₹{high52.toLocaleString('en-IN')}</strong>
            </span>
          </div>

          <div className="relative w-full h-4 rounded-full overflow-visible bg-[#050507] border border-white/[0.12]">
            <motion.div
              className="absolute left-0 top-0 bottom-0 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 100, damping: 18 }}
              style={{
                background: `linear-gradient(90deg, #f43f5e24 0%, ${posColor}99 100%)`,
              }}
            />
            <motion.div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4.5 h-4.5 w-[18px] h-[18px] rounded-full border-2 border-white shadow-lg"
              initial={{ left: '0%' }}
              animate={{ left: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 100, damping: 18 }}
              style={{ backgroundColor: posColor, boxShadow: `0 0 14px ${posColor}` }}
            />
          </div>

          <div className="flex justify-between text-xs text-slate-500 mt-2 select-none">
            <span>52W Low</span>
            <span>Midpoint</span>
            <span>52W High</span>
          </div>
        </div>

        <div
          className="p-3.5 rounded-xl border mb-5"
          style={{ borderColor: `${posColor}3d`, background: `${posColor}0e` }}
        >
          <p className="font-bold text-sm" style={{ color: posColor }}>
            {posLabel}
          </p>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{posDetail}</p>
        </div>
      </div>

      {/* External Chart & Exchange Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3 pt-4 border-t border-white/[0.08]">
        <a
          href="https://in.tradingview.com/chart/?symbol=NSE%3ANIFTY"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.12] hover:border-white/[0.24] text-white font-bold text-sm transition-all duration-200 hover:-translate-y-0.5 group"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="text-xl shrink-0">📈</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">Open Interactive Chart</span>
              <span className="font-normal text-xs text-slate-300 group-hover:text-white transition-colors block">
                TradingView full-screen candles
              </span>
            </span>
          </span>
          <ExternalLink className="w-4 h-4 text-slate-300 shrink-0" />
        </a>

        <a
          href="https://www.nseindia.com/market-data/live-equity-market?symbol=NIFTY%2050"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-white/[0.06] hover:bg-emerald-500/15 border border-white/[0.12] hover:border-emerald-400/45 text-white font-bold text-sm transition-all duration-200 hover:-translate-y-0.5 group"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="text-xl shrink-0">🏛️</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">Official NSE India Live Data</span>
              <span className="font-normal text-xs text-emerald-300 group-hover:text-white transition-colors block">
                All 50 stocks &amp; live market breadth
              </span>
            </span>
          </span>
          <ExternalLink className="w-4 h-4 text-emerald-300 shrink-0" />
        </a>
      </div>
    </SpotlightCard>
  )
}

export default function ChartsAndFundamentalsTab({ latestData, apiBase, refreshKey }) {
  const [selectedSectorId, setSelectedSectorId] = useState(SECTOR_DATA[0].id)

  const dynamicPe = latestData?.pe_ratio ? latestData.pe_ratio : 22.5
  const dynamic52w =
    latestData?.low_52w && latestData?.high_52w
      ? `₹${latestData.low_52w.toLocaleString('en-IN')} – ₹${latestData.high_52w.toLocaleString('en-IN')}`
      : '₹22,231 – ₹26,328'
  const dynamicReturn1y =
    latestData?.return_1y !== undefined
      ? `${latestData.return_1y >= 0 ? '+' : ''}${latestData.return_1y}%`
      : '+0.0%'
  const returnPositive = (latestData?.return_1y ?? 0) >= 0

  const activeSector = SECTOR_DATA.find((s) => s.id === selectedSectorId) || SECTOR_DATA[0]

  return (
    <motion.div
      key="charts"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* 1. Primary Analytical Row: Native Interactive Chart (8 cols) + 52-Week Position (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8">
          <NativeMarketChart apiBase={apiBase} refreshKey={refreshKey} />
        </div>
        <div className="xl:col-span-4">
          <MarketPositionCard latestData={latestData} />
        </div>
      </div>

      {/* 2. Fundamental Valuation Strip + Interactive Top 5 Sectors */}
      <SpotlightCard
        spotlightColor="rgba(16, 185, 129, 0.09)"
        className="fluid-card hover:border-white/[0.15]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.08] mb-5">
          <div>
            <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider block">
              Valuation &amp; Breadth
            </span>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              NIFTY 50 Fundamentals
            </h3>
          </div>
          <span className="shrink-0 whitespace-nowrap px-3.5 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
            Live Data
          </span>
        </div>

        {/* Hairline KPI Strip (cleanly partitioned without nested box noise) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] rounded-xl bg-[#050507]/85 border border-white/[0.08] mb-6 overflow-hidden">
          <div className="p-4 sm:p-5">
            <span className="text-xs font-mono text-slate-400 uppercase font-bold block mb-1">
              Index P/E Ratio
            </span>
            <span className="text-2xl sm:text-3xl font-mono font-bold text-emerald-400 tabular-nums">
              {dynamicPe}
            </span>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Price vs. company earnings. 20–24 is typical fair value.
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <span className="text-xs font-mono text-slate-400 uppercase font-bold block mb-1">
              1-Year Return
            </span>
            <span
              className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${
                returnPositive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {dynamicReturn1y}
            </span>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Total change over the past 12 months (~252 trading days).
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <span className="text-xs font-mono text-slate-400 uppercase font-bold block mb-1">
              52-Week Price Range
            </span>
            <span className="text-lg sm:text-xl font-mono font-bold text-slate-100 tabular-nums">
              {dynamic52w}
            </span>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Lowest and highest NIFTY 50 levels over the past year.
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <span className="text-xs font-mono text-slate-400 uppercase font-bold block mb-1">
              Top Index Sector
            </span>
            <span className="text-lg sm:text-xl font-mono font-bold text-amber-300 tabular-nums">
              Financials (32.2%)
            </span>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Banking &amp; finance drive ~1/3 of index moves.
            </p>
          </div>
        </div>

        {/* Interactive Top 5 Sectors */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#050507]/85 border border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <span className="text-xs font-mono text-slate-300 uppercase font-bold">
              Index Sector Weights
            </span>
            <span className="text-xs font-mono text-slate-400">Select a sector to view key stocks</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-center">
            {SECTOR_DATA.map((sector) => {
              const isSelected = sector.id === activeSector.id
              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => setSelectedSectorId(sector.id)}
                  className={`p-3.5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 text-center ${
                    isSelected
                      ? 'bg-white/[0.10] border-white/[0.22] shadow-lg'
                      : `bg-black/60 border-white/[0.08] ${sector.border}`
                  }`}
                >
                  <span className={`text-lg font-bold block font-mono tabular-nums ${sector.accent}`}>
                    {sector.weight}
                  </span>
                  <span className="text-xs text-slate-200 font-medium">{sector.name}</span>
                </button>
              )
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeSector.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="mt-4 pt-4 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <ChevronRight className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{activeSector.name}</span>
                  <span className="text-xs font-mono text-slate-300">({activeSector.weight})</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
                  {activeSector.driver}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeSector.pillars.map((name) => (
                  <span
                    key={name}
                    className="px-2.5 py-1 rounded-lg bg-black/75 border border-white/[0.12] text-xs font-mono text-slate-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </SpotlightCard>
    </motion.div>
  )
}
