"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ComparePanel } from "@/components/compare-panel";
import { MetricTile } from "@/components/metric-tile";
import { TrendChart } from "@/components/trend-chart";
import type { ChartPoint } from "@/components/trend-chart";
import { Button } from "@/components/ui/button";
import { notifyAlertsChanged } from "@/lib/alerts-events";
import { api } from "@/lib/api";
import type { Measurement, Site } from "@/lib/types";
import { formatCls, formatMs, formatScore, formatSeconds, rateMetric, rateScore } from "@/lib/vitals";

const RANGES = [7, 30, 90] as const;
const DAY_MS = 24 * 60 * 60 * 1000;
const whenFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

type MetricKey = "performanceScore" | "lcp" | "tbt" | "cls";

const CHARTS: {
  key: MetricKey;
  title: string;
  format: (v: number) => string;
  good: number;
  fixedMax?: number;
}[] = [
  { key: "performanceScore", title: "Performance score", format: (v) => String(Math.round(v)), good: 90, fixedMax: 100 },
  { key: "lcp", title: "Largest Contentful Paint (LCP)", format: (v) => formatSeconds(v), good: 2500 },
  { key: "tbt", title: "Total Blocking Time (TBT)", format: (v) => formatMs(v), good: 200 },
  { key: "cls", title: "Cumulative Layout Shift (CLS)", format: (v) => formatCls(v), good: 0.1 },
];

interface Loaded {
  site: Site;
  measurements: Measurement[]; // oldest first
  from: number; // start of the chosen period (ms)
  to: number; // end of the chosen period (ms)
}

export function SiteDetail({ siteId }: { siteId: string }) {
  const [days, setDays] = useState<number>(30);
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  // Loads the site and its history again whenever the period changes or a check finishes.
  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<{ site: Site }>(`/api/sites/${siteId}`),
      api.get<{ measurements: Measurement[] }>(`/api/sites/${siteId}/measurements?days=${days}&limit=1000`),
    ])
      .then(([siteRes, measurementsRes]) => {
        if (!active) return;
        const to = Date.now();
        setData({ site: siteRes.site, measurements: measurementsRes.measurements, from: to - days * DAY_MS, to });
        setError(null);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [siteId, days, reloadKey]);

  const successes = useMemo(() => data?.measurements.filter((m) => m.status === "success") ?? [], [data]);
  const failedAt = useMemo(
    () => data?.measurements.filter((m) => m.status === "failed").map((m) => Date.parse(m.timestamp)) ?? [],
    [data],
  );

  function pointsFor(key: MetricKey): ChartPoint[] {
    return successes.flatMap((m) => {
      const value = m[key];
      return value === null ? [] : [{ t: Date.parse(m.timestamp), value }];
    });
  }

  function selectRange(next: number) {
    if (next === days) return;
    setLoading(true);
    setDays(next);
  }

  async function runCheck() {
    setChecking(true);
    setCheckError(null);
    try {
      await api.post(`/api/sites/${siteId}/checks`);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setChecking(false);
      notifyAlertsChanged(); // the check may have created alerts
      setReloadKey((k) => k + 1); // a failed check is saved too, so reload either way
    }
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
          &larr; All sites
        </Link>
        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </p>
        ) : (
          <p className="text-sm text-zinc-500">Loading...</p>
        )}
      </div>
    );
  }

  const { site } = data;
  const latest = successes[successes.length - 1] ?? null;
  const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

  return (
    <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
      <Link href="/dashboard" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
        &larr; All sites
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{site.name}</h1>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {site.strategy}
            </span>
          </div>
          <a href={site.url} target="_blank" rel="noreferrer" className="block truncate text-sm text-zinc-500 hover:underline">
            {site.url}
          </a>
          {latest && <p className="mt-1 text-sm text-zinc-500">Latest successful check: {whenFmt.format(new Date(latest.timestamp))}</p>}
        </div>
        <Button onClick={runCheck} loading={checking}>
          {checking ? "Checking..." : "Run check"}
        </Button>
      </div>

      {checking && <p className="text-sm text-zinc-500">Measuring the page. This can take up to a minute.</p>}
      {checkError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {checkError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricTile label="Score" value={formatScore(latest?.performanceScore ?? null)} rating={rateScore(latest?.performanceScore ?? null)} />
        <MetricTile label="LCP" value={formatSeconds(latest?.lcp ?? null)} rating={rateMetric("lcp", latest?.lcp ?? null)} />
        <MetricTile label="TBT" value={formatMs(latest?.tbt ?? null)} rating={rateMetric("tbt", latest?.tbt ?? null)} />
        <MetricTile label="CLS" value={formatCls(latest?.cls ?? null)} rating={rateMetric("cls", latest?.cls ?? null)} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-medium">Period</span>
        {RANGES.map((range) => (
          <Button key={range} variant={range === days ? "primary" : "secondary"} onClick={() => selectRange(range)} aria-pressed={range === days}>
            {range} days
          </Button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {CHARTS.map((chart) => (
          <section key={chart.key} className={card}>
            <h2 className="mb-3 text-sm font-medium">{chart.title}</h2>
            <TrendChart
              title={chart.title}
              points={pointsFor(chart.key)}
              failedAt={failedAt}
              format={chart.format}
              from={data.from}
              to={data.to}
              good={chart.good}
              fixedMax={chart.fixedMax}
            />
          </section>
        ))}
      </div>
      <p className="text-xs text-zinc-500">
        The dashed line marks the &quot;good&quot; level. Red dots on the bottom edge mark checks that failed.
      </p>

      <section className={card}>
        <h2 className="mb-4 font-medium">Compare two checks</h2>
        <ComparePanel measurements={data.measurements} />
      </section>

      <details className={card}>
        <summary className="cursor-pointer font-medium">View data table</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-2 pr-4 font-medium">When</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">Score</th>
                <th className="py-2 pr-4 font-medium">LCP</th>
                <th className="py-2 pr-4 font-medium">TBT</th>
                <th className="py-2 font-medium">CLS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {[...data.measurements].reverse().slice(0, 100).map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-4">{whenFmt.format(new Date(m.timestamp))}</td>
                  <td className={`py-2 pr-4 ${m.status === "failed" ? "text-red-600" : ""}`}>{m.status === "failed" ? `Failed: ${m.error ?? ""}` : "OK"}</td>
                  <td className="py-2 pr-4">{formatScore(m.performanceScore)}</td>
                  <td className="py-2 pr-4">{formatSeconds(m.lcp)}</td>
                  <td className="py-2 pr-4">{formatMs(m.tbt)}</td>
                  <td className="py-2">{formatCls(m.cls)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
