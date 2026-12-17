"use client";

import { useState } from "react";
import type { Measurement } from "@/lib/types";
import { formatCls, formatMs, formatScore, formatSeconds } from "@/lib/vitals";

const sign = (d: number) => (d > 0 ? "+" : "");

interface Row {
  label: string;
  pick: (m: Measurement) => number | null;
  fmt: (v: number | null) => string;
  fmtDelta: (d: number) => string;
  higherIsBetter: boolean;
}

const ROWS: Row[] = [
  { label: "Score", pick: (m) => m.performanceScore, fmt: formatScore, fmtDelta: (d) => `${sign(d)}${Math.round(d)}`, higherIsBetter: true },
  { label: "LCP", pick: (m) => m.lcp, fmt: formatSeconds, fmtDelta: (d) => `${sign(d)}${(d / 1000).toFixed(2)} s`, higherIsBetter: false },
  { label: "TBT", pick: (m) => m.tbt, fmt: formatMs, fmtDelta: (d) => `${sign(d)}${Math.round(d)} ms`, higherIsBetter: false },
  { label: "CLS", pick: (m) => m.cls, fmt: formatCls, fmtDelta: (d) => `${sign(d)}${d.toFixed(3)}`, higherIsBetter: false },
];

const whenFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** Pick any two successful checks and see how each metric changed between them. */
export function ComparePanel({ measurements }: { measurements: Measurement[] }) {
  const runs = measurements.filter((m) => m.status === "success"); // oldest first
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);

  if (runs.length < 2) {
    return (
      <p className="text-sm text-zinc-500">
        Run at least two successful checks in this period to compare them.
      </p>
    );
  }

  // Default: first vs latest. If the chosen run is no longer in the list (range changed), fall back.
  const before = runs.find((m) => m.id === beforeId) ?? runs[0];
  const after = runs.find((m) => m.id === afterId) ?? runs[runs.length - 1];

  const selectClass =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium">
          Before
          <select className={selectClass} value={before.id} onChange={(e) => setBeforeId(e.target.value)}>
            {runs.map((m) => (
              <option key={m.id} value={m.id}>
                {whenFmt.format(new Date(m.timestamp))}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          After
          <select className={selectClass} value={after.id} onChange={(e) => setAfterId(e.target.value)}>
            {runs.map((m) => (
              <option key={m.id} value={m.id}>
                {whenFmt.format(new Date(m.timestamp))}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-500">
            <tr>
              <th className="py-2 pr-4 font-medium">Metric</th>
              <th className="py-2 pr-4 font-medium">Before</th>
              <th className="py-2 pr-4 font-medium">After</th>
              <th className="py-2 font-medium">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {ROWS.map((row) => {
              const b = row.pick(before);
              const a = row.pick(after);
              const delta = a !== null && b !== null ? a - b : null;
              const percent = delta !== null && b ? Math.round((delta / b) * 100) : null;
              const better = delta !== null && delta !== 0 && (row.higherIsBetter ? delta > 0 : delta < 0);
              const worse = delta !== null && delta !== 0 && !better;

              return (
                <tr key={row.label}>
                  <td className="py-2.5 pr-4 font-medium">{row.label}</td>
                  <td className="py-2.5 pr-4">{row.fmt(b)}</td>
                  <td className="py-2.5 pr-4">{row.fmt(a)}</td>
                  <td
                    className={`py-2.5 ${
                      better ? "text-emerald-700 dark:text-emerald-400" : worse ? "text-red-700 dark:text-red-400" : "text-zinc-500"
                    }`}
                  >
                    {delta === null ? "-" : delta === 0 ? "No change" : `${row.fmtDelta(delta)}${percent !== null ? ` (${sign(percent)}${percent}%)` : ""} ${better ? "better" : "worse"}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
