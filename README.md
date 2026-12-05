# NIFTY 50 Market Intelligence Terminal

An end-to-end financial machine learning and market intelligence dashboard that estimates the probability of statistically significant directional moves in India's **NIFTY 50 (`^NSEI`)** index across three horizons: **Tomorrow (`1d`)**, **Next 5 Days (`5d`)**, and **Next 1 Month (`20d`)**.

---

## Live Deployment

- **Frontend (Vercel):** [https://market-intelligence-theta-six.vercel.app](https://market-intelligence-theta-six.vercel.app)
- **Backend API (FastAPI on Render):** [https://market-intelligence-backend-4xfr.onrender.com](https://market-intelligence-backend-4xfr.onrender.com)
- **Interactive API Docs:** [https://market-intelligence-backend-4xfr.onrender.com/docs](https://market-intelligence-backend-4xfr.onrender.com/docs)

---

## How the ML Approach Works

Standard equity price regression models often suffer from near-random-walk lag — outputting yesterday's closing price to score a high $R^2$ without actionable edge. This project reframes forecasting as **3-class statistical regime classification**:

1. **Empirical Noise Threshold ($\pm 1.29\%$):** Derived from 19 years of historical daily returns (`1σ` standard deviation). Moves inside $\pm 1.29\%$ represent normal market noise (`Staying Steady`), while moves outside trigger `Significant UP` or `Significant DOWN` classifications.
2. **12 Scale-Invariant Technical Features:** Moving averages (`MA_10`, `MA_20`, `MA_50`), normalized percentage gaps (`Pct_From_MA_*`), `RSI_14`, `MACD` / signal / diff, `Momentum_10d`, and `Rolling_Volatility_20d`.
3. **Chronological Validation (No Lookahead Leakage):** Sorted strictly by date and evaluated via an 80/20 time-ordered split using `class_weight="balanced"` Random Forest ensembles (`200` trees, `max_depth=8`) benchmarked against naive and logistic regression baselines.
4. **Calibrated Probabilities & Explainability:** Exposes per-horizon class probabilities, top contributing technical drivers, live intraday spot quotes (`^NSEI`), interactive SVG OHLC/MA/RSI charting, a `₹` Capital & Volatility Exposure Calculator, and automated weekday data refreshes via GitHub Actions.

---

## Out-of-Sample Model Performance (Held-Out Test Window)

Evaluated chronologically on unseen 2023–2026 trading sessions (~932–933 sessions) without random shuffling:

| Metric | 1-Day Random Forest Strategy | Benchmark / Baseline |
| --- | --- | --- |
| **1D Balanced Accuracy** | **41.0% – 41.2%** (`86.0% – 86.1%` raw) | `33.3%` random 3-class baseline |
| **Active Buy Win Rate** | **55.4%** (`56` invested sessions; `94.0%` cash defense) | — |
| **Daily Return Volatility** | **0.332%** (`2.44× – 2.45×` risk dampening) | `0.810% – 0.814%` Buy & Hold |
| **Max Drawdown** | **-10.7%** | `-15.8%` Buy & Hold |

*Backtest figures represent historical simulation before brokerage, taxes, or slippage.*

---

## Key Features & Interface

- **Market Forecast & Signals:** Overall regime stance (`BULLISH`, `WAIT & WATCH`, `DEFENSIVE`), live spot & 52-week summary, `RSI-14` momentum gauge, `20D` volatility tile, and interactive `1D / 5D / 20D` probability cards.
- **Live Charts & Fundamentals:** Interactive SVG price chart (`30D / 90D / 180D / 1Y`, `Line` / `OHLC` modes, `MA-10 / 20 / 50`, `RSI-14` sub-panel, crosshair OHLC readout), 52-week range position, valuation ratios, and clickable top 5 index sectors with constituent leaders.
- **Slide-Over Inspection Drawer:** Deep-dive indicator explanations, interactive **₹ Capital & Volatility Exposure Calculator**, and evaluated model track record.
- **Live Market Awareness & Shortcuts:** Auto-polls every `60s` during NSE market hours (`09:15–15:30 IST`, Mon–Fri) and `5m` when closed, with manual sync, clipboard brief export, and keyboard shortcuts (`1` Forecast, `2` Charts, `R` Sync, `Esc` Close Drawer).

---

## Repository Map

```text
market-intelligence-project/
├── .github/workflows/
│   └── daily-data-refresh.yml           # Automated weekday 16:30 IST data pipeline workflow
├── backend/
│   ├── data/
│   │   ├── raw/nifty50_yahoo_raw.csv    # Raw ^NSEI OHLCV history (2007–present)
│   │   └── processed/
│   │       ├── nifty50_clean.csv        # Validated OHLCV with Volume_Missing flag
│   │       └── nifty50_features.csv     # 12 technical indicators + 1d/5d/20d labels
│   ├── models/
│   │   ├── rf_model_1d.joblib           # Trained 1-day Random Forest classifier
│   │   ├── rf_model_5d.joblib           # Trained 5-day Random Forest classifier
│   │   └── rf_model_20d.joblib          # Trained 20-day Random Forest classifier
│   ├── src/
│   │   ├── fetch_from_yahoo.py          # Yahoo Finance ^NSEI downloader + intraday catch-up
│   │   ├── clean_data.py                # MultiIndex flattening & schema validation
│   │   ├── feature_engineering.py       # Technical indicator & +/-1.29% label builder
│   │   ├── train_model.py               # Chronological 80/20 model training & benchmarking
│   │   ├── backtest.py                  # Prior-day signal cash-vs-long equity simulator
│   │   └── api.py                       # FastAPI server (/predict, /latest-data, /chart-data, /refresh-data)
│   └── requirements.txt                 # Python backend dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AnimatedNumber.jsx       # Tabular-numeral animated counter
│   │   │   ├── ChartsAndFundamentalsTab.jsx # Chart view, 52W range, P/E, & top 5 sectors
│   │   │   ├── DrillDownDrawer.jsx      # Slide-over inspector & ₹ Volatility Calculator
│   │   │   ├── ForecastSection.jsx      # Overall stance banner, telemetry tiles, & horizon cards
│   │   │   ├── MarketDashboardPrimitives.jsx # ConfidenceBar, Momentum RSI gauge, InfoTip, Toast
│   │   │   ├── NativeMarketChart.jsx    # Interactive SVG OHLC / Line / MA / RSI chart
│   │   │   └── SpotlightCard.jsx        # Cursor-reactive OLED frosted glass card
│   │   ├── data/marketMetadata.js       # Thresholds, sectors, advice templates, & telemetry stats
│   │   ├── App.jsx                      # Main layout, market-hours polling, tabs, & shortcuts
│   │   ├── index.css                    # True OLED dark palette & glassmorphism utilities
│   │   └── main.jsx                     # React root mount
│   ├── index.html                       # Document shell & Google Fonts
│   ├── package.json                     # React + Vite + Framer Motion + Lucide dependencies
│   ├── tailwind.config.js               # Tailwind CSS configuration
│   └── vercel.json                      # Vercel SPA rewrite configuration
├── notebooks/
│   └── 01_eda.ipynb                     # Exploratory return distribution & ±1.29% threshold derivation
├── reports/
│   └── backtest_chart.png               # Strategy cumulative curve vs Buy-and-Hold
├── LICENSE
├── README.md
└── runtime.txt                          # Python runtime version for cloud deployment
```

---

## Running Locally

### 1. Backend (FastAPI + ML Pipeline)

```bash
# From the repository root
cd backend
python -m venv venv
# Windows: venv\Scripts\activate  |  macOS/Linux: source venv/bin/activate
pip install -r requirements.txt

# Return to project root and start the API server
cd ..
python -m uvicorn backend.src.api:app --reload --host 127.0.0.1 --port 8000
```

**Optional — Refresh Data or Retrain Models Manually:**

```bash
python backend/src/fetch_from_yahoo.py
python backend/src/clean_data.py
python backend/src/feature_engineering.py
python backend/src/train_model.py
python backend/src/backtest.py
```

### 2. Frontend (React + Vite)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. By default, the frontend connects to `http://127.0.0.1:8000` (override via `VITE_API_BASE` in `.env.local` if pointing to a remote API).

---

## Disclaimer

This platform and its machine learning predictions are built strictly for **analytical, research, and educational purposes**. Outputs reflect historical statistical patterns and do **not** constitute investment or financial advice.

## License

See [LICENSE](./LICENSE) for repository licensing terms.
