"use client";

import React, { useMemo, useState } from "react";

export interface HistoryPoint {
  month: string;
  price: number | null;
}

export interface ForecastPoint {
  month: string;
  price: number;
  low_80: number;
  high_80: number;
}

interface PriceChartProps {
  history: HistoryPoint[];
  forecast: ForecastPoint[];
}

type CombinedPoint = {
  month: string;
  kind: "history" | "gap" | "forecast";
  price: number | null;
  low_80?: number;
  high_80?: number;
};

function formatMonthShort(iso: string): string {
  const [y, m] = iso.split("-");
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m} ${y}`;
}

function formatNumber(val: number): string {
  return val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PriceChart({ history, forecast }: PriceChartProps) {
  const [range, setRange] = useState<"all" | "recent">("all");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const combined = useMemo<CombinedPoint[]>(() => {
    const filteredHistory =
      range === "recent"
        ? history.filter((pt) => pt.month >= "2018-01-01")
        : history;

    const histPoints: CombinedPoint[] = filteredHistory.map((pt) => ({
      month: pt.month,
      kind: pt.price === null ? "gap" : "history",
      price: pt.price,
    }));

    const fcPoints: CombinedPoint[] = forecast.map((pt) => ({
      month: pt.month,
      kind: "forecast",
      price: pt.price,
      low_80: pt.low_80,
      high_80: pt.high_80,
    }));

    return [...histPoints, ...fcPoints];
  }, [history, forecast, range]);

  const { minVal, maxVal, yTicks } = useMemo(() => {
    const values: number[] = [];
    for (const pt of combined) {
      if (pt.price !== null) values.push(pt.price);
      if (pt.low_80 !== undefined) values.push(pt.low_80);
      if (pt.high_80 !== undefined) values.push(pt.high_80);
    }
    if (values.length === 0) {
      return { minVal: 0, maxVal: 100, yTicks: [0, 50, 100] };
    }
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const pad = (rawMax - rawMin) * 0.08 || 100;
    const lo = Math.floor((rawMin - pad) / 1000) * 1000;
    const targetHi = Math.ceil((rawMax + pad) / 1000) * 1000;
    const step = Math.max(1000, Math.round((targetHi - lo) / 4 / 500) * 500);
    const ticks: number[] = [];
    let v = lo;
    while (v < targetHi) {
      ticks.push(v);
      v += step;
    }
    ticks.push(v);
    return { minVal: lo, maxVal: v, yTicks: ticks };
  }, [combined]);

  const width = 920;
  const height = 360;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const n = combined.length;
  const xAt = (i: number) =>
    n <= 1 ? padLeft : padLeft + (i / (n - 1)) * plotW;
  const yAt = (val: number) => {
    if (maxVal === minVal) return padTop + plotH / 2;
    return padTop + ((maxVal - val) / (maxVal - minVal)) * plotH;
  };

  // Build SVG paths for genuine history (breaking on null gap)
  const historySegments = useMemo(() => {
    const segments: string[] = [];
    let current = "";
    combined.forEach((pt, idx) => {
      if (pt.kind === "history" && pt.price !== null) {
        const x = xAt(idx).toFixed(1);
        const y = yAt(pt.price).toFixed(1);
        current += current === "" ? `M ${x} ${y}` : ` L ${x} ${y}`;
      } else if (current !== "") {
        segments.push(current);
        current = "";
      }
    });
    if (current !== "") segments.push(current);
    return segments;
  }, [combined, minVal, maxVal]);

  // Gap bounds
  const gapBounds = useMemo(() => {
    const first = combined.findIndex((p) => p.kind === "gap");
    let last = -1;
    for (let i = combined.length - 1; i >= 0; i--) {
      if (combined[i].kind === "gap") {
        last = i;
        break;
      }
    }
    if (first === -1 || last === -1) return null;
    return { x1: xAt(first), x2: xAt(last), mid: (xAt(first) + xAt(last)) / 2 };
  }, [combined]);

  // Forecast path & 80% confidence band polygon (anchored at last history point)
  const { forecastPath, bandPolygon } = useMemo(() => {
    const firstFcIdx = combined.findIndex((p) => p.kind === "forecast");
    if (firstFcIdx === -1) return { forecastPath: "", bandPolygon: "" };

    const anchorIdx = firstFcIdx - 1;
    const hasAnchor =
      anchorIdx >= 0 &&
      combined[anchorIdx].kind === "history" &&
      combined[anchorIdx].price !== null;

    let path = "";
    const upper: string[] = [];
    const lower: string[] = [];

    if (hasAnchor) {
      const ax = xAt(anchorIdx).toFixed(1);
      const ay = yAt(combined[anchorIdx].price as number).toFixed(1);
      path = `M ${ax} ${ay}`;
      upper.push(`${ax},${ay}`);
      lower.unshift(`${ax},${ay}`);
    }

    for (let i = firstFcIdx; i < combined.length; i++) {
      const pt = combined[i];
      if (pt.price === null) continue;
      const x = xAt(i).toFixed(1);
      const y = yAt(pt.price).toFixed(1);
      path += path === "" ? `M ${x} ${y}` : ` L ${x} ${y}`;
      if (pt.high_80 !== undefined && pt.low_80 !== undefined) {
        upper.push(`${x},${yAt(pt.high_80).toFixed(1)}`);
        lower.unshift(`${x},${yAt(pt.low_80).toFixed(1)}`);
      }
    }

    return {
      forecastPath: path,
      bandPolygon:
        upper.length > 0 && lower.length > 0
          ? [...upper, ...lower].join(" ")
          : "",
    };
  }, [combined, minVal, maxVal]);

  // X-axis year ticks
  const xTicks = useMemo(() => {
    const ticks: { idx: number; label: string }[] = [];
    const stepYears = range === "all" ? 3 : 1;
    combined.forEach((pt, idx) => {
      const [year, month] = pt.month.split("-");
      if (month === "01" && Number(year) % stepYears === 0) {
        ticks.push({ idx, label: year });
      }
    });
    return ticks;
  }, [combined, range]);

  const activePoint = hoverIdx !== null ? combined[hoverIdx] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (n === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(width - padRight, relX));
    const idx = Math.round(((clamped - padLeft) / plotW) * (n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  };

  return (
    <div className="rounded-lg border border-[#E2E8E4] bg-white p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#4B5D52]">
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5 bg-[#115E2B]" />
            Genuine history
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border border-dashed border-[#9CA8A0] bg-[#F3F6F4]" />
            Excluded gap (Jun 2021 – Nov 2023)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-[#115E2B]" />
            Forecast
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-4 rounded-sm bg-[#115E2B]/15" />
            80% range
          </span>
        </div>

        <div className="inline-flex rounded-md border border-[#E2E8E4] bg-[#F8FAF8] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setRange("all")}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              range === "all"
                ? "bg-[#115E2B] text-white"
                : "text-[#4B5D52] hover:text-[#142419]"
            }`}
          >
            2005–2026
          </button>
          <button
            type="button"
            onClick={() => setRange("recent")}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              range === "recent"
                ? "bg-[#115E2B] text-white"
                : "text-[#4B5D52] hover:text-[#142419]"
            }`}
          >
            2018–2026
          </button>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Historical price index with excluded gap and 12-month forecast"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E8EDE9"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#4B5D52] text-[11px]"
                >
                  {tick.toLocaleString("en-US")}
                </text>
              </g>
            );
          })}

          {/* Gap highlight band */}
          {gapBounds && (
            <g>
              <rect
                x={gapBounds.x1}
                y={padTop}
                width={Math.max(2, gapBounds.x2 - gapBounds.x1)}
                height={plotH}
                fill="#F3F6F4"
              />
              <line
                x1={gapBounds.x1}
                y1={padTop}
                x2={gapBounds.x1}
                y2={padTop + plotH}
                stroke="#C5D0C8"
                strokeDasharray="3 3"
              />
              <line
                x1={gapBounds.x2}
                y1={padTop}
                x2={gapBounds.x2}
                y2={padTop + plotH}
                stroke="#C5D0C8"
                strokeDasharray="3 3"
              />
              <text
                x={gapBounds.mid}
                y={padTop + 18}
                textAnchor="middle"
                className="fill-[#4B5D52] text-[10px] font-medium"
              >
                30 copied months
              </text>
            </g>
          )}

          {/* 80% forecast range band */}
          {bandPolygon && (
            <polygon points={bandPolygon} fill="#115E2B" fillOpacity="0.14" />
          )}

          {/* Genuine history lines */}
          {historySegments.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke="#115E2B"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/* Forecast line */}
          {forecastPath && (
            <path
              d={forecastPath}
              fill="none"
              stroke="#115E2B"
              strokeWidth="2.25"
              strokeDasharray="6 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* X-axis ticks */}
          {xTicks.map((t) => (
            <g key={t.idx}>
              <line
                x1={xAt(t.idx)}
                y1={padTop + plotH}
                x2={xAt(t.idx)}
                y2={padTop + plotH + 5}
                stroke="#C5D0C8"
              />
              <text
                x={xAt(t.idx)}
                y={padTop + plotH + 20}
                textAnchor="middle"
                className="fill-[#4B5D52] text-[11px]"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* Hover crosshair */}
          {hoverIdx !== null && activePoint && (
            <g>
              <line
                x1={xAt(hoverIdx)}
                y1={padTop}
                x2={xAt(hoverIdx)}
                y2={padTop + plotH}
                stroke="#142419"
                strokeOpacity="0.25"
                strokeWidth="1"
              />
              {activePoint.price !== null && (
                <circle
                  cx={xAt(hoverIdx)}
                  cy={yAt(activePoint.price)}
                  r="4"
                  fill="#115E2B"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}
        </svg>

        {/* Readout bar below chart for hovered month */}
        <div className="mt-2 flex min-h-[28px] flex-wrap items-center justify-between gap-2 border-t border-[#E8EDE9] pt-2 text-xs text-[#4B5D52]">
          {activePoint ? (
            <>
              <span className="font-medium text-[#142419]">
                {formatMonthShort(activePoint.month)}
                {activePoint.kind === "forecast" ? " (Forecast)" : ""}
                {activePoint.kind === "gap" ? " (Excluded)" : ""}
              </span>
              {activePoint.kind === "gap" ? (
                <span>Copied data masked as missing</span>
              ) : activePoint.kind === "forecast" ? (
                <span>
                  Forecast:{" "}
                  <strong className="text-[#142419]">
                    {formatNumber(activePoint.price!)}
                  </strong>{" "}
                  | 80% range: {formatNumber(activePoint.low_80!)} to{" "}
                  {formatNumber(activePoint.high_80!)}
                </span>
              ) : (
                <span>
                  Index value:{" "}
                  <strong className="text-[#142419]">
                    {formatNumber(activePoint.price!)}
                  </strong>
                </span>
              )}
            </>
          ) : (
            <span>Hover over the chart to inspect monthly values.</span>
          )}
        </div>
      </div>
    </div>
  );
}
