"""FastAPI backend for NIFTY 50 Market Intelligence.
Loads engineered features (nifty50_features.csv) and 1d/5d/20d Random Forest models,
keeps market snapshots fresh, and exposes /predict, /latest-data, /chart-data, and /refresh-data.
"""

from datetime import datetime, timedelta
import os
import subprocess
import sys
import threading
import time
from pathlib import Path
from zoneinfo import ZoneInfo

import joblib
import pandas as pd
import yfinance as yf
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent
FEATURES_PATH = BACKEND_DIR / "data" / "processed" / "nifty50_features.csv"
MODELS_DIR = BACKEND_DIR / "models"
IST = ZoneInfo("Asia/Kolkata")
TICKER = "^NSEI"

FEATURE_COLS = [
    "MA_10", "MA_20", "MA_50", "Pct_From_MA_10", "Pct_From_MA_20",
    "Pct_From_MA_50", "RSI_14", "MACD", "MACD_Signal", "MACD_Diff",
    "Momentum_10d", "Rolling_Volatility_20d",
]
HORIZONS = ["1d", "5d", "20d"]

LABEL_MEANING = {
    1:  "Significant UP move expected",
    0:  "No significant move expected",
    -1: "Significant DOWN move expected",
}

SYNC_COOLDOWN_SEC = 900   # Avoid re-running full pipeline more than once every 15 mins
QUOTE_TTL_SEC = 60        # Cache live intraday quote for 60 seconds

_sync_lock = threading.Lock()
_last_sync_attempt = 0.0
_quote_lock = threading.Lock()
_quote_cache = {"ts": 0.0, "data": None}


class NoCacheMiddleware:
    """Pure ASGI middleware to disable caching on dynamic API endpoints."""

    NO_CACHE_PATHS = {"/", "/health", "/predict", "/latest-data", "/chart-data", "/refresh-data"}

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope.get("path") not in self.NO_CACHE_PATHS:
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.extend([
                    (b"cache-control", b"no-store, no-cache, must-revalidate, max-age=0"),
                    (b"pragma", b"no-cache"),
                ])
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_wrapper)


def _load_features() -> pd.DataFrame | None:
    try:
        df = pd.read_csv(FEATURES_PATH, parse_dates=["Date"])
        return df.sort_values("Date").reset_index(drop=True)
    except FileNotFoundError:
        print(f"WARNING: Features file not found at {FEATURES_PATH}. Run feature_engineering.py first.")
        return None


def _expected_latest_market_date():
    """Return the most recent expected completed NSE trading date (IST)."""
    now_ist = datetime.now(IST)
    d = now_ist.date()
    if d.weekday() < 5 and (now_ist.hour, now_ist.minute) < (15, 45):
        d -= timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def _run_pipeline() -> list[dict]:
    """Execute fetch -> clean -> feature engineering and reload features_df."""
    global features_df

    python_exe = sys.executable
    scripts = [
        SCRIPT_DIR / "fetch_from_yahoo.py",
        SCRIPT_DIR / "clean_data.py",
        SCRIPT_DIR / "feature_engineering.py",
    ]
    logs = []
    for script in scripts:
        result = subprocess.run(
            [python_exe, str(script)],
            capture_output=True, text=True, cwd=str(BACKEND_DIR), timeout=60,
        )
        logs.append({"script": script.name, "returncode": result.returncode})
        if result.returncode != 0:
            raise RuntimeError(f"{script.name} failed:\n{result.stderr[-1000:]}")

    features_df = _load_features()
    return logs


def ensure_data_fresh() -> None:
    """Automatically refresh daily dataset if behind the latest trading session."""
    global _last_sync_attempt

    if features_df is not None:
        latest_csv_date = features_df["Date"].iloc[-1].date()
        if latest_csv_date >= _expected_latest_market_date():
            return

    if time.time() - _last_sync_attempt < SYNC_COOLDOWN_SEC:
        return

    with _sync_lock:
        if features_df is not None:
            latest_csv_date = features_df["Date"].iloc[-1].date()
            if latest_csv_date >= _expected_latest_market_date():
                return
        if time.time() - _last_sync_attempt < SYNC_COOLDOWN_SEC:
            return

        _last_sync_attempt = time.time()
        try:
            _run_pipeline()
        except Exception as exc:
            print(f"Auto-sync skipped ({exc}); serving existing dataset.")


def _is_market_open_ist() -> bool:
    now_ist = datetime.now(IST)
    if now_ist.weekday() >= 5:
        return False
    hm = (now_ist.hour, now_ist.minute)
    return (9, 15) <= hm <= (15, 30)


def get_live_quote(latest_csv_date, latest_csv_close: float | None, prev_close: float | None) -> dict | None:
    """Fetch and cache the latest intraday NIFTY 50 quote from Yahoo Finance."""
    now = time.time()
    with _quote_lock:
        if now - _quote_cache["ts"] < QUOTE_TTL_SEC and _quote_cache["data"] is not None:
            return _quote_cache["data"]

    quote = None
    try:
        intraday = yf.Ticker(TICKER).history(period="5d", interval="15m")
        if not intraday.empty:
            last_ts = intraday.index[-1].tz_convert(IST)
            live_price = round(float(intraday["Close"].iloc[-1]), 2)
            last_date = last_ts.date()

            # Anchor % change to the official daily close from the prior session
            if latest_csv_date and last_date == latest_csv_date and prev_close:
                base_close = prev_close
            elif latest_csv_date and last_date > latest_csv_date and latest_csv_close:
                base_close = latest_csv_close
            else:
                dates = intraday.index.tz_convert(IST).date
                prior_bars = intraday[dates < last_date]
                base_close = float(prior_bars["Close"].iloc[-1]) if not prior_bars.empty else prev_close

            live_change_pct = (
                round(((live_price - base_close) / base_close) * 100, 2)
                if base_close else None
            )
            quote = {
                "live_price": live_price,
                "live_change_pct": live_change_pct,
                "live_timestamp": last_ts.strftime("%Y-%m-%d %H:%M IST"),
                "market_open": _is_market_open_ist(),
            }
    except Exception as exc:
        print(f"Live quote fetch skipped ({exc}).")

    with _quote_lock:
        _quote_cache["ts"] = time.time()
        if quote is not None:
            _quote_cache["data"] = quote
        return _quote_cache["data"]


app = FastAPI(
    title="Market Intelligence API",
    description="Predicts NIFTY 50 movement probability across multiple horizons.",
    version="1.0.0",
)

app.add_middleware(NoCacheMiddleware)

allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "")
extra_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

cors_origins = [
    "https://market-intelligence-theta-six.vercel.app",
    "https://market-intelligence-project.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
] + extra_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"^https:\/\/.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load engineered feature matrix and 1d/5d/20d Random Forest classifiers at startup
features_df = _load_features()

models = {}
for horizon in HORIZONS:
    model_path = MODELS_DIR / f"rf_model_{horizon}.joblib"
    if model_path.exists():
        models[horizon] = joblib.load(model_path)
    else:
        print(f"WARNING: Model not found at {model_path}. Run train_model.py first.")

# Trigger non-blocking freshness sync at startup so boot remains instantaneous
threading.Thread(target=ensure_data_fresh, daemon=True).start()


@app.get("/")
def root():
    return {
        "status": "running",
        "models_loaded": list(models.keys()),
        "data_loaded": features_df is not None,
    }


@app.get("/health", status_code=200)
def health():
    """Lightweight keep-alive endpoint for external uptime monitors."""
    return {"status": "ok"}


@app.get("/predict")
def predict_all_horizons():
    """Returns predictions for all three horizons based on the latest available market data."""
    ensure_data_fresh()

    if features_df is None:
        raise HTTPException(status_code=500, detail="Feature data not loaded on server.")
    if not models:
        raise HTTPException(status_code=500, detail="No trained models loaded on server.")

    latest_row = features_df.iloc[[-1]]
    latest_date = latest_row["Date"].iloc[0]
    X_latest = latest_row[FEATURE_COLS]

    predictions = {}
    for horizon, model in models.items():
        pred_class = int(model.predict(X_latest)[0])
        proba = model.predict_proba(X_latest)[0]
        proba_dict = {
            LABEL_MEANING[int(cls)]: round(float(p) * 100, 1)
            for cls, p in zip(model.classes_, proba)
        }

        importances = pd.Series(model.feature_importances_, index=FEATURE_COLS)
        top_features = [
            {"feature": name, "importance": round(float(val), 3)}
            for name, val in importances.sort_values(ascending=False).head(3).items()
        ]

        predictions[horizon] = {
            "prediction": LABEL_MEANING[pred_class],
            "prediction_code": pred_class,
            "probabilities": proba_dict,
            "top_contributing_features": top_features,
        }

    return {
        "based_on_data_through": str(latest_date.date()),
        "predictions": predictions,
    }


@app.get("/latest-data")
def latest_data():
    """Returns the latest price snapshot, live intraday quote, and 52-week fundamentals."""
    ensure_data_fresh()

    if features_df is None:
        raise HTTPException(status_code=500, detail="Feature data not loaded on server.")

    latest_row = features_df.iloc[-1]
    latest_csv_date = latest_row["Date"].date()
    latest_csv_close = float(latest_row["Close"])
    prev_close = float(features_df.iloc[-2]["Close"]) if len(features_df) > 1 else None
    quote = get_live_quote(latest_csv_date, latest_csv_close, prev_close)

    effective_price = quote["live_price"] if quote else round(float(latest_row["Close"]), 2)
    last_year = features_df.tail(252)
    high_52w = round(max(float(last_year["Close"].max()), effective_price), 2)
    low_52w = round(min(float(last_year["Close"].min()), effective_price), 2)

    close_1y_ago = float(last_year.iloc[0]["Close"])
    return_1y = round(((effective_price - close_1y_ago) / close_1y_ago) * 100, 2)
    pe_ratio = round(effective_price / 1150.0, 1)

    return {
        "date": str(latest_row["Date"].date()),
        "close": round(float(latest_row["Close"]), 2),
        "daily_return_pct": round(float(latest_row["Daily_Return_Pct"]), 2),
        "rsi_14": round(float(latest_row["RSI_14"]), 1),
        "rolling_volatility_20d": round(float(latest_row["Rolling_Volatility_20d"]), 2),
        "high_52w": high_52w,
        "low_52w": low_52w,
        "return_1y": return_1y,
        "pe_ratio": pe_ratio,
        "live_price": quote["live_price"] if quote else round(float(latest_row["Close"]), 2),
        "live_change_pct": quote["live_change_pct"] if quote and quote["live_change_pct"] is not None else round(float(latest_row["Daily_Return_Pct"]), 2),
        "live_timestamp": quote["live_timestamp"] if quote else f"{latest_row['Date'].date()} Close",
        "market_open": quote["market_open"] if quote else False,
    }


def _safe_round(row, col: str, digits: int = 2) -> float | None:
    if col not in row or pd.isna(row[col]):
        return None
    return round(float(row[col]), digits)


@app.get("/chart-data")
def chart_data(days: int = 60):
    """Returns historical NIFTY 50 OHLC, moving averages, and RSI for native charting."""
    if features_df is None:
        raise HTTPException(status_code=500, detail="Feature data not loaded on server.")

    tail_df = features_df.tail(min(max(days, 15), 365))
    points = [
        {
            "date": str(row["Date"].date()),
            "open": _safe_round(row, "Open", 2),
            "high": _safe_round(row, "High", 2),
            "low": _safe_round(row, "Low", 2),
            "close": round(float(row["Close"]), 2),
            "ma_10": _safe_round(row, "MA_10", 2),
            "ma_20": _safe_round(row, "MA_20", 2),
            "ma_50": _safe_round(row, "MA_50", 2),
            "rsi_14": _safe_round(row, "RSI_14", 1),
            "daily_return_pct": _safe_round(row, "Daily_Return_Pct", 2),
        }
        for _, row in tail_df.iterrows()
    ]
    return {"days": len(points), "points": points}


@app.post("/refresh-data")
def refresh_data():
    """Force-refresh the data pipeline and clear cached live quotes."""
    global _last_sync_attempt

    with _sync_lock:
        _last_sync_attempt = time.time()
        try:
            logs = _run_pipeline()
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc))

    with _quote_lock:
        _quote_cache["ts"] = 0.0
        _quote_cache["data"] = None

    return {
        "status": "success",
        "message": "Data refreshed successfully.",
        "new_latest_date": str(features_df["Date"].iloc[-1].date()),
        "steps_run": logs,
    }
