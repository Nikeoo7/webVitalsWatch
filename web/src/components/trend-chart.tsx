"use client";

import { useState } from "react";
import type { PointerEvent } from "react";

export interface ChartPoint {
  t: number; // time in ms
  value: number;
}

const W = 640;
const H = 220;
const PAD = { left: 56, right: 16, top: 14, bottom: 30 };
const INNER_W = W - PAD.left - PAD.right;
const INNER_H = H - PAD.top - PAD.bottom;

const dayFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** Rounds up to a "nice" axis maximum: 0.0138 -> 0.02, 2430 -> 5000 (1, 2, 5 or 10 times a power of ten). */
function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const n = value / magnitude;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * magnitude;
}

interface TrendChartProps {
  title: string;
  points: ChartPoint[]; // successful checks only
  failedAt: number[]; // times of failed checks, drawn as red marks on the bottom axis
  format: (value: number) => string;
  from: number; // left edge of the chart (ms)
  to: number; // right edge of the chart (ms)
  good?: number; // value at or below which the result is "good" (dashed line)
  fixedMax?: number; // use for scales with a known top, like the 0-100 score
}

export function TrendChart({ title, points, failedAt, format, from, to, good, fixedMax }: TrendChartProps) {
  const [hover, setHover] = useState<ChartPoint | null>(null);

  const maxValue = Math.max(0, good ?? 0, ...points.map((p) => p.value));
  const yMax = fixedMax ?? niceCeil(maxValue * 1.1);

  const x = (t: number) => PAD.left + Math.min(1, Math.max(0, (t - from) / (to - from))) * INNER_W;
  const y = (v: number) => PAD.top + INNER_H - Math.min(1, v / yMax) * INNER_H;

  const sorted = [...points].sort((a, b) => a.t - b.t);
  const path = sorted.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const ticks = [0, 1, 2, 3, 4].map((i) => (yMax * i) / 4);
  const latest = sorted[sorted.length - 1];

  function onMove(event: PointerEvent<SVGSVGElement>) {
    if (sorted.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W; // mouse position in chart units
    let nearest = sorted[0];
    for (const p of sorted) {
      if (Math.abs(x(p.t) - px) < Math.abs(x(nearest.t) - px)) nearest = p;
    }
    setHover(nearest);
  }

  const label = latest
    ? `${title}. ${sorted.length} checks in this period, latest ${format(latest.value)}.`
    : `${title}. No successful checks in this period.`;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {/* grid lines and y-axis labels */}
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-zinc-200 dark:stroke-zinc-800" />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-zinc-500 text-[11px]">
              {format(tick)}
            </text>
          </g>
        ))}

        {/* x-axis labels: start, middle, end of the period */}
        {[from, (from + to) / 2, to].map((t, i) => (
          <text
            key={i}
            x={x(t)}
            y={H - 8}
            textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
            className="fill-zinc-500 text-[11px]"
          >
            {dayFmt.format(t)}
          </text>
        ))}

        {/* the "good" target */}
        {good !== undefined && good <= yMax && (
          <g>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(good)} y2={y(good)} strokeDasharray="5 5" className="stroke-emerald-500/70" />
            <text x={W - PAD.right} y={y(good) - 5} textAnchor="end" className="fill-emerald-600 text-[11px]">
              good
            </text>
          </g>
        )}

        {/* failed checks */}
        {failedAt.map((t) => (
          <circle key={t} cx={x(t)} cy={H - PAD.bottom} r={3.5} className="fill-red-500" />
        ))}

        {/* the data */}
        {sorted.length > 1 && (
          <path d={path} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-emerald-600" />
        )}
        {sorted.map((p) => (
          <circle key={p.t} cx={x(p.t)} cy={y(p.value)} r={sorted.length > 40 ? 2 : 3.5} className="fill-emerald-600" />
        ))}

        {/* hover marker */}
        {hover && (
          <g>
            <line x1={x(hover.t)} x2={x(hover.t)} y1={PAD.top} y2={H - PAD.bottom} className="stroke-zinc-400" strokeDasharray="3 3" />
            <circle cx={x(hover.t)} cy={y(hover.value)} r={6} className="fill-emerald-600 stroke-white dark:stroke-zinc-900" strokeWidth={2} />
          </g>
        )}
      </svg>

      {sorted.length === 0 && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-zinc-500">
          No successful checks in this period
        </p>
      )}

      {hover && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs text-white shadow dark:bg-zinc-100 dark:text-zinc-900"
          style={{ left: `${Math.min(88, Math.max(12, (x(hover.t) / W) * 100))}%` }}
        >
          <p className="font-semibold">{format(hover.value)}</p>
          <p className="opacity-80">{dateTimeFmt.format(hover.t)}</p>
        </div>
      )}
    </div>
  );
}
