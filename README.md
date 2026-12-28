# Monthly Price Forecast App

A clean web app built around the monthly price forecasting assignment.

- **Data up to:** September 2025
- **Anonymized series:** Commodity, market, currency, and unit are not specified in the dataset.
- **Honest limitations:**
  - `replayed_months` flagged 30 consecutive months (June 2021 to November 2023) as exact copies of October 2007 to August 2010. Those months are masked as `NaN` (`null` in the API) rather than interpolated.
  - Across 26 rolling-origin 12-month windows, no model clearly beat the last-price benchmark (AR(1) MAPE 9.22%, Blend MAPE 9.39%, Last price MAPE 10.01%).
  - Built on older windows, the 80% error range covered only about 42% of unseen later windows, so treat the bounds as narrow and optimistic.

---

## What Each File Does (Simple Explanation)

### Backend (Repository Root)

- **`forecaster.py`**: Contains the core math and data-safety logic. `replayed_months` scans for copied multi-month runs; `naive` repeats the last genuine price; `mean_reverting` fits a log-scale AR(1) model via `SARIMAX`; `blend` takes their geometric mean.
- **`model.joblib`**: The saved artifact created by the notebook (`version`, `log_series` with the 30 copied months masked as `NaN`, and `errors` from the rolling-origin backtest).
- **`service.py`**: Loads `model.joblib` and exposes two read-only functions:
  - `forecast(months=12)`: Computes the 1–12 month point forecast and empirical 10th/90th percentile bounds (`low_80`, `high_80`).
  - `history()`: Returns the historical series from `model.joblib` with missing/excluded months as `null`.
- **`api.py`**: The FastAPI app exposing `GET /v1/forecast?months=1..12` and `GET /v1/history`, with CORS enabled.
- **`django_app.py`**: Single-file Django equivalent exposing `GET /api/forecast/?months=1..12` and `GET /api/history/` using the exact same `service.py` and `forecaster.py`.
- **`requirements.txt`**: Pinned Python package versions so `model.joblib` deserializes reliably.

### Frontend (`frontend/`)

- **`frontend/src/app/page.tsx`**: The single-page Next.js (App Router) UI. Fetches `/v1/history` and `/v1/forecast`, renders the header, chart, 1–12 month selector and table, trust caveats, data fault/method notes, and GitHub link, with loading and error states.
- **`frontend/src/components/PriceChart.tsx`**: Responsive SVG chart that plots genuine history, leaves a visible gap for the 30 excluded months (June 2021 – November 2023), and plots the dashed forecast with its shaded 80% range.
- **`frontend/src/app/layout.tsx` & `globals.css`**: Page metadata, clean white background, and Tailwind base styles.

---

## Run Locally

### 1. Backend (FastAPI)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn api:app --reload --port 8000
```

Test endpoints:
- `http://127.0.0.1:8000/v1/history`
- `http://127.0.0.1:8000/v1/forecast?months=12`

### 2. Django Alternative (Local)

```bash
source .venv/bin/activate
python -m django runserver 8001 --settings=django_app
```
Or via Gunicorn/WSGI: `django_app:application`
- `http://127.0.0.1:8001/api/history/`
- `http://127.0.0.1:8001/api/forecast/?months=12`

### 3. Frontend (Next.js)

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## Deploy

> Before pushing to GitHub, verify `.gitignore` excludes `.env*`, `.venv/`, `node_modules/`, `.next/`, `*.pdf`, and `*.ipynb` so no secrets or personal documents are committed.

### Deploy FastAPI on Render

1. Push this repo to GitHub.
2. In Render, click **New + -> Web Service** and connect your GitHub repository.
3. Configure:
   - **Root Directory:** *(leave blank / repo root)*
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn api:app --host 0.0.0.0 --port $PORT`
4. Environment variables (optional):
   - `CORS_ORIGINS`: set to your Vercel URL (e.g., `https://your-app.vercel.app`) once deployed, or leave unset (`*`).
5. Deploy and copy your Render service URL (e.g., `https://your-api.onrender.com`).

### Deploy Next.js on Vercel

1. In Vercel, click **Add New -> Project** and import the same GitHub repository.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Next.js`
3. Add Environment Variable:
   - `NEXT_PUBLIC_API_URL` = `https://your-api.onrender.com` *(no trailing slash)*
4. Click **Deploy**.
