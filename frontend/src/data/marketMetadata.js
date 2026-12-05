export const OUTCOME_THEMES = {
  'Significant UP move expected': {
    color: '#10b981',
    label: 'EXPECTED TO GO UP',
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40',
    cardBorder: 'border-emerald-500/30',
    spotlight: 'rgba(16, 185, 129, 0.14)',
  },
  'No significant move expected': {
    color: '#818cf8',
    label: 'STAYING STEADY',
    dot: 'bg-indigo-400',
    badge: 'bg-white/[0.06] text-slate-200 border border-white/[0.14]',
    cardBorder: 'border-white/[0.08]',
    spotlight: 'rgba(99, 102, 241, 0.13)',
  },
  'Significant DOWN move expected': {
    color: '#f43f5e',
    label: 'EXPECTED TO GO DOWN',
    dot: 'bg-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border border-rose-500/40',
    cardBorder: 'border-rose-500/30',
    spotlight: 'rgba(244, 63, 94, 0.14)',
  },
}

export const PLAIN_FEATURE_NAMES = {
  Rolling_Volatility_20d: '20-Day Price Swings (Risk)',
  RSI_14: 'Buying vs Selling Speed (RSI)',
  MA_10: '10-Day Average Price',
  MA_20: '20-Day Average Price',
  MA_50: '50-Day Average Price',
  Pct_From_MA_10: 'Gap vs 10-Day Average',
  Pct_From_MA_20: 'Gap vs 20-Day Average',
  Pct_From_MA_50: 'Gap vs 50-Day Average',
  MACD: 'Trend Speed & Direction',
  MACD_Signal: 'Trend Baseline',
  MACD_Diff: 'Momentum Shift',
  Daily_Return_Pct: 'Latest Day Move %',
}

export const HORIZON_LABELS = {
  '1d': 'Tomorrow',
  '5d': 'Next 5 Days',
  '20d': 'Next 1 Month',
}

export const HORIZON_DAYS_MAP = {
  '1d': 1,
  '5d': 5,
  '20d': 20,
}

export const SECTOR_DATA = [
  {
    id: 'financials',
    name: 'Financial Services',
    weight: '32.2%',
    accent: 'text-cyan-400',
    border: 'hover:border-cyan-500/50',
    pillars: ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Kotak Mahindra Bank', 'Axis Bank'],
    driver: 'Tracks domestic credit growth, RBI interest rate cycles, and net interest margins—the primary engine of NIFTY 50 direction.',
  },
  {
    id: 'it',
    name: 'Information Tech (IT)',
    weight: '13.8%',
    accent: 'text-sky-400',
    border: 'hover:border-sky-500/50',
    pillars: ['TCS', 'Infosys', 'HCL Technologies', 'Wipro', 'Tech Mahindra'],
    driver: 'Export-oriented earnings sensitive to US enterprise tech budgets, AI cloud deals, and USD/INR currency movements.',
  },
  {
    id: 'energy',
    name: 'Oil, Gas & Energy',
    weight: '11.4%',
    accent: 'text-emerald-400',
    border: 'hover:border-emerald-500/50',
    pillars: ['Reliance Industries', 'ONGC', 'NTPC', 'Power Grid', 'BPCL'],
    driver: 'Anchored by refining margins, telecom/retail scale, and national utility demand alongside Brent crude dynamics.',
  },
  {
    id: 'fmcg',
    name: 'Consumer Goods (FMCG)',
    weight: '8.9%',
    accent: 'text-amber-300',
    border: 'hover:border-amber-500/50',
    pillars: ['ITC', 'Hindustan Unilever', 'Nestle India', 'Tata Consumer', 'Britannia'],
    driver: 'Defensive cash-flow businesses that cushion drawdowns during volatile sell-offs and track rural/urban demand.',
  },
  {
    id: 'auto',
    name: 'Automobiles',
    weight: '7.1%',
    accent: 'text-indigo-400',
    border: 'hover:border-indigo-500/50',
    pillars: ['Mahindra & Mahindra', 'Maruti Suzuki', 'Tata Motors', 'Bajaj Auto', 'Eicher Motors'],
    driver: 'Cyclical domestic growth barometer driven by monthly wholesale dispatches, SUV mix, and EV transition capex.',
  },
]

export const MODEL_TELEMETRY = {
  modelFamily: 'Random Forest Ensemble (200 Trees, max_depth=8)',
  balancedAccuracy1d: '41.2%',
  rawAccuracy1d: '86.0%',
  randomBaseline: '33.3%',
  winRate: '55.4%',
  volatilityDampening: '2.44×',
  strategyVolatility: '0.332%',
  buyHoldVolatility: '0.810%',
  strategyDrawdown: '-10.7%',
  buyHoldDrawdown: '-15.8%',
  cashAllocation: '94.0%',
  noiseThreshold: '±1.29%',
  testSessions: '932 held-out sessions (2023–2026)',
}

export function getSimpleAdvice(horizonKey, data) {
  const down = data?.probabilities?.['Significant DOWN move expected'] || 0
  const up = data?.probabilities?.['Significant UP move expected'] || 0

  if (horizonKey === '1d') {
    if (down > up && down > 35) {
      return {
        action: 'Pause Before Buying',
        detail: `Downside odds (${down}%) outweigh upside (${up}%). Wait for selling pressure to ease.`,
        tag: 'Caution',
      }
    }
    if (up > down && up > 35) {
      return {
        action: 'Favorable Near-Term Setup',
        detail: `Upside odds lead at ${up}%, supported by steady short-term buying.`,
        tag: 'Bullish',
      }
    }
    return {
      action: 'Wait & Stay Selective',
      detail: 'Likely to stay inside normal daily moves (±1.29%). Avoid rushing trades.',
      tag: 'Neutral',
    }
  }

  if (horizonKey === '5d') {
    if (up > down && up >= 35) {
      return {
        action: 'Positive Weekly Trend',
        detail: `Weekly odds lean higher (${up}%), favoring gradual buying setups.`,
        tag: 'Constructive',
      }
    }
    if (down > up && down >= 35) {
      return {
        action: 'Weekly Downside Caution',
        detail: `Selling risk leads this 5-day window (${down}% drop odds). Keep risk limits tight.`,
        tag: 'Elevated Risk',
      }
    }
    return {
      action: 'Sideways Weekly Action',
      detail: 'Balanced 5-day odds with price holding steady near recent averages.',
      tag: 'Balanced',
    }
  }

  if (down > up && down >= 35) {
    return {
      action: 'Defensive Monthly Outlook',
      detail: `Medium-term risk leans lower (${down}%). Hold extra cash and avoid aggressive bets.`,
      tag: 'Defensive',
    }
  }
  if (up > down && up >= 35) {
    return {
      action: 'Healthy Monthly Trend',
      detail: `Steady 20-day upward odds (${up}%) support holding core index positions.`,
      tag: 'Constructive',
    }
  }
  return {
    action: 'Steady Monthly Outlook',
    detail: 'Balanced 20-day odds with low risk of sharp trend swings.',
    tag: 'Balanced',
  }
}

export function getOverallVerdict(predictions, latestData) {
  if (!predictions || !latestData) {
    return {
      mode: 'neutral',
      title: 'Range-Bound — Market in Balance',
      desc: 'Checking short-term and monthly market odds.',
      badge: 'WAIT & WATCH',
      badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/40',
      borderColor: 'rgba(245, 158, 11, 0.28)',
      ambientPrimary: 'rgba(99, 102, 241, 0.09)',
      ambientSecondary: 'rgba(16, 185, 129, 0.05)',
      icon: '🟡',
    }
  }

  const p1 = predictions.predictions['1d']
  const p5 = predictions.predictions['5d']
  const p20 = predictions.predictions['20d']
  const down1 = p1?.probabilities['Significant DOWN move expected'] || 0

  if (p1?.prediction_code === 1 && p5?.prediction_code === 1) {
    return {
      mode: 'bullish',
      title: 'Bullish Bias — Buyers in Control',
      desc: 'Tomorrow and 5-day signals both point upward, favoring steady uptrends and buying on minor dips.',
      badge: 'BULLISH',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40',
      borderColor: 'rgba(16, 185, 129, 0.34)',
      ambientPrimary: 'rgba(16, 185, 129, 0.10)',
      ambientSecondary: 'rgba(99, 102, 241, 0.07)',
      icon: '🟢',
    }
  }

  if ((p1?.prediction_code === -1 && p20?.prediction_code === -1) || down1 > 40) {
    return {
      mode: 'defensive',
      title: 'Defensive Stance — Downside Risk',
      desc: 'Multiple timeframes show elevated selling pressure. Focus on protecting capital rather than aggressive buying.',
      badge: 'DEFENSIVE',
      badgeClass: 'bg-rose-500/15 text-rose-300 border border-rose-500/40',
      borderColor: 'rgba(244, 63, 94, 0.34)',
      ambientPrimary: 'rgba(244, 63, 94, 0.10)',
      ambientSecondary: 'rgba(99, 102, 241, 0.06)',
      icon: '🔴',
    }
  }

  return {
    mode: 'neutral',
    title: 'Range-Bound — Market in Balance',
    desc: 'Price movement is staying within normal daily swings without a strong up or down signal. Patience offers better safety than forcing trades.',
    badge: 'WAIT & WATCH',
    badgeClass: 'bg-amber-500/15 text-amber-300 border border-amber-500/40',
    borderColor: 'rgba(245, 158, 11, 0.28)',
    ambientPrimary: 'rgba(99, 102, 241, 0.09)',
    ambientSecondary: 'rgba(16, 185, 129, 0.05)',
    icon: '🟡',
  }
}
