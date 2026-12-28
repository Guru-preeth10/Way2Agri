"use client";

import React, { useCallback, useEffect, useState } from "react";
import PriceChart, { ForecastPoint, HistoryPoint } from "@/components/PriceChart";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000";

interface HistoryResponse {
  model_version: string;
  data_up_to: string;
  history: HistoryPoint[];
}

interface ForecastResponse {
  model_version: string;
  data_up_to: string;
  forecast: ForecastPoint[];
}

function formatMonthLabel(isoDate: string): string {
  const [year, month] = isoDate.split("-");
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const idx = Number(month) - 1;
  return `${months[idx] ?? month} ${year}`;
}

function formatNumber(val: number): string {
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function HomePage() {
  const [months, setMonths] = useState<number>(12);
  const [historyData, setHistoryData] = useState<HistoryPoint[]>([]);
  const [forecastData, setForecastData] = useState<ForecastPoint[]>([]);
  const [dataUpTo, setDataUpTo] = useState<string>("2025-09-01");
  const [modelVersion, setModelVersion] = useState<string>("v1");

  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [forecastLoading, setForecastLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitial = useCallback(async (selectedMonths: number) => {
    setInitialLoading(true);
    setError(null);
    try {
      const [histRes, fcRes] = await Promise.all([
        fetch(`${API_BASE}/v1/history`),
        fetch(`${API_BASE}/v1/forecast?months=${selectedMonths}`),
      ]);
      if (!histRes.ok || !fcRes.ok) {
        throw new Error("Could not load data from the forecasting API.");
      }
      const histJson: HistoryResponse = await histRes.json();
      const fcJson: ForecastResponse = await fcRes.json();
      setHistoryData(histJson.history);
      setForecastData(fcJson.forecast);
      setDataUpTo(fcJson.data_up_to);
      setModelVersion(fcJson.model_version);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the forecasting API."
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial(12);
  }, [loadInitial]);

  const handleMonthsChange = async (nextMonths: number) => {
    setMonths(nextMonths);
    setForecastLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/v1/forecast?months=${nextMonths}`);
      if (!res.ok) {
        throw new Error("Failed to update forecast horizon.");
      }
      const json: ForecastResponse = await res.json();
      setForecastData(json.forecast);
      setDataUpTo(json.data_up_to);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update forecast horizon."
      );
    } finally {
      setForecastLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#142419]">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {/* 1. Title, one-line description, and "Data up to September 2025" */}
        <header className="border-b border-[#E2E8E4] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center rounded border border-[#115E2B]/25 bg-[#E9F4EA] px-2.5 py-1 text-xs font-medium text-[#115E2B]">
              Data up to {formatMonthLabel(dataUpTo)}
            </span>
            <span className="text-xs text-[#4B5D52]">
              Model {modelVersion} · Anonymized index
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#142419] sm:text-3xl">
            Monthly Price Forecast
          </h1>
          <p className="mt-2 text-sm text-[#4B5D52] sm:text-base">
            12-month outlook from a blend of last price and AR(1) mean
            reversion, with nominal 80% error bands (actual coverage in testing
            was lower).
          </p>
        </header>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadInitial(months)}
              className="rounded border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-900 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {/* 2. Chart: genuine history, gap for the 30 copied months, then forecast with range */}
        <section className="mt-8" aria-labelledby="chart-heading">
          <h2
            id="chart-heading"
            className="mb-3 text-base font-semibold text-[#142419]"
          >
            History and Forecast
          </h2>
          {initialLoading ? (
            <div className="flex h-80 items-center justify-center rounded-lg border border-[#E2E8E4] bg-[#F8FAF8] text-sm text-[#4B5D52]">
              Loading series from model.joblib...
            </div>
          ) : (
            <PriceChart history={historyData} forecast={forecastData} />
          )}
        </section>

        {/* 3. Month selector (1 to 12) and table of forecast, low and high */}
        <section className="mt-10" aria-labelledby="table-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2
              id="table-heading"
              className="text-base font-semibold text-[#142419]"
            >
              Forecast Table
            </h2>
            <label className="flex items-center gap-2 text-sm text-[#4B5D52]">
              <span>Months:</span>
              <select
                aria-label="Forecast horizon in months"
                value={months}
                disabled={initialLoading || forecastLoading}
                onChange={(e) => handleMonthsChange(Number(e.target.value))}
                className="rounded-md border border-[#C5D0C8] bg-white px-3 py-1.5 text-sm font-medium text-[#142419] focus:border-[#115E2B] focus:outline-none disabled:opacity-60"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {m} {m === 1 ? "month" : "months"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#E2E8E4]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8E4] bg-[#F8FAF8] text-xs font-semibold uppercase tracking-wide text-[#4B5D52]">
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3 text-right">Forecast</th>
                  <th className="px-4 py-3 text-right">Low (80%)</th>
                  <th className="px-4 py-3 text-right">High (80%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDE9]">
                {initialLoading || forecastLoading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-[#4B5D52]"
                    >
                      Loading forecast...
                    </td>
                  </tr>
                ) : forecastData.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-[#4B5D52]"
                    >
                      No forecast rows available.
                    </td>
                  </tr>
                ) : (
                  forecastData.map((row) => (
                    <tr key={row.month} className="hover:bg-[#F8FAF8]">
                      <td className="px-4 py-2.5 font-medium text-[#142419]">
                        {formatMonthLabel(row.month)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#115E2B]">
                        {formatNumber(row.price)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#4B5D52]">
                        {formatNumber(row.low_80)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#4B5D52]">
                        {formatNumber(row.high_80)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. "How far to trust this" */}
        <section
          className="mt-10 rounded-lg border border-[#E2E8E4] bg-[#F8FAF8] p-5"
          aria-labelledby="trust-heading"
        >
          <h2
            id="trust-heading"
            className="text-base font-semibold text-[#142419]"
          >
            How far to trust this
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#4B5D52]">
            <li>
              <strong className="text-[#142419]">
                The 80% range covered only about 42% on unseen later windows
              </strong>
              , because volatility increased in later years. Treat the low and
              high bounds as narrow and optimistic.
            </li>
            <li>
              <strong className="text-[#142419]">
                No model clearly beat the last price
              </strong>{" "}
              across 26 rolling-origin 12-month windows (AR(1) MAPE 9.22%, Blend
              MAPE 9.39%, Last price benchmark MAPE 10.01%).
            </li>
            <li>
              Near-term months (1–3) had about 5.04% average error, while
              months 10–12 had about 12.96% average error. Re-forecast monthly as
              new data arrives.
            </li>
          </ul>
        </section>

        {/* 5. Short notes on the data fault and method, plus GitHub */}
        <footer className="mt-10 border-t border-[#E2E8E4] pt-6 text-sm text-[#4B5D52]">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-[#142419]">Data fault</h3>
              <p className="mt-1.5 leading-relaxed">
                An automated replay check (<code>replayed_months</code>)
                flagged 30 consecutive months (June 2021 to November 2023) as
                exact copies of October 2007 to August 2010. Those months are
                masked as missing (<code>null</code>) rather than filled with an
                interpolated line.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-[#142419]">Method</h3>
              <p className="mt-1.5 leading-relaxed">
                The point forecast is the geometric mean of the last genuine
                price and a log-scale AR(1) mean-reverting model. The 80% range
                uses empirical 10th and 90th percentile errors from the
                rolling-origin backtest. Commodity, market, currency, and unit
                are not specified in the dataset.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EDE9] pt-4 text-xs">
            <span>Built around the assignment notebook &amp; model.joblib</span>
            <a
              href="https://github.com/Guru-preeth10"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#115E2B] underline underline-offset-4 hover:text-[#0D4A22]"
            >
              github.com/Guru-preeth10
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
