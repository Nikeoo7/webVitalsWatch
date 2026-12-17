"use client";

import Link from "next/link";
import { useState } from "react";
import { MetricTile } from "@/components/metric-tile";
import { Button, buttonStyles } from "@/components/ui/button";
import { notifyAlertsChanged } from "@/lib/alerts-events";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import type { SiteWithLatest } from "@/lib/types";
import {
  formatCls,
  formatMs,
  formatScore,
  formatSeconds,
  rateMetric,
  rateScore,
} from "@/lib/vitals";

type Action = "check" | "toggle" | "alerts" | "delete";

export function SiteCard({
  site,
  onChanged,
  onDeleted,
}: {
  site: SiteWithLatest;
  onChanged: () => Promise<void>; // asks the parent to reload the list
  onDeleted: (id: string) => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function run(kind: Action, task: () => Promise<void>) {
    setAction(kind);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setAction(null);
    }
  }

  const runCheck = () =>
    run("check", async () => {
      try {
        await api.post(`/api/sites/${site.id}/checks`);
      } finally {
        notifyAlertsChanged(); // the check may have created alerts
        await onChanged(); // a failed check is saved too, so reload either way
      }
    });

  const togglePaused = () =>
    run("toggle", async () => {
      await api.patch(`/api/sites/${site.id}`, { isActive: !site.isActive });
      await onChanged();
    });

  const toggleAlerts = () =>
    run("alerts", async () => {
      await api.patch(`/api/sites/${site.id}`, { alertsEnabled: !site.alertsEnabled });
      await onChanged();
    });

  const remove = () =>
    run("delete", async () => {
      await api.delete(`/api/sites/${site.id}`);
      onDeleted(site.id);
    });

  const m = site.latestSuccess;
  const busy = action !== null;

  return (
    <li className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-medium">{site.name}</h3>
            <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {site.strategy}
            </span>
            {!site.isActive && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                Paused
              </span>
            )}
            {!site.alertsEnabled && (
              <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                Alerts muted
              </span>
            )}
            {site.unreadAlerts > 0 && (
              <Link
                href="/dashboard/alerts"
                className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700"
              >
                {site.unreadAlerts} new {site.unreadAlerts === 1 ? "alert" : "alerts"}
              </Link>
            )}
          </div>
          <a
            href={site.url}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-sm text-zinc-500 hover:underline"
          >
            {site.url}
          </a>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/sites/${site.id}`} className={buttonStyles("secondary")}>
            View history
          </Link>
          <Button onClick={runCheck} loading={action === "check"} disabled={busy}>
            {action === "check" ? "Checking..." : "Run check"}
          </Button>
          <Button variant="secondary" onClick={togglePaused} loading={action === "toggle"} disabled={busy}>
            {site.isActive ? "Pause" : "Resume"}
          </Button>
          <Button variant="ghost" onClick={toggleAlerts} loading={action === "alerts"} disabled={busy}>
            {site.alertsEnabled ? "Mute alerts" : "Unmute alerts"}
          </Button>
          <Button variant="ghost" onClick={() => setConfirmingDelete(true)} disabled={busy}>
            Delete
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricTile label="Score" value={formatScore(m?.performanceScore ?? null)} rating={rateScore(m?.performanceScore ?? null)} />
        <MetricTile label="LCP" value={formatSeconds(m?.lcp ?? null)} rating={rateMetric("lcp", m?.lcp ?? null)} />
        <MetricTile label="TBT" value={formatMs(m?.tbt ?? null)} rating={rateMetric("tbt", m?.tbt ?? null)} />
        <MetricTile label="CLS" value={formatCls(m?.cls ?? null)} rating={rateMetric("cls", m?.cls ?? null)} />
      </div>

      <div className="mt-3 text-sm">
        {action === "check" ? (
          <p className="text-zinc-500">Measuring the page. This can take up to a minute.</p>
        ) : !site.latest ? (
          <p className="text-zinc-500">Not checked yet. Run a check to get the first numbers.</p>
        ) : site.latest.status === "failed" ? (
          <p className="text-red-600 dark:text-red-400">
            Last check failed {timeAgo(site.latest.timestamp)}: {site.latest.error}
            {m && <span className="text-zinc-500"> (numbers above are from {timeAgo(m.timestamp)})</span>}
          </p>
        ) : (
          <p className="text-zinc-500">Last checked {timeAgo(site.latest.timestamp)}</p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {confirmingDelete && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm dark:bg-red-950/40">
          <span>Delete this site and all of its history? This cannot be undone.</span>
          <Button variant="danger" onClick={remove} loading={action === "delete"} disabled={busy}>
            Yes, delete
          </Button>
          <Button variant="ghost" onClick={() => setConfirmingDelete(false)} disabled={busy}>
            Cancel
          </Button>
        </div>
      )}
    </li>
  );
}
