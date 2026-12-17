"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { notifyAlertsChanged } from "@/lib/alerts-events";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import type { AlertItem } from "@/lib/types";

interface AlertsResponse {
  alerts: AlertItem[];
  unreadCount: number;
}

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; alerts: AlertItem[]; unreadCount: number };

const TYPE_LABEL: Record<AlertItem["type"], string> = {
  regression: "Slower than usual",
  poor: "Poor range",
  down: "Site down",
};

const TYPE_STYLE: Record<AlertItem["type"], string> = {
  regression: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  poor: "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300",
  down: "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300",
};

const fetchAlerts = () => api.get<AlertsResponse>("/api/alerts?limit=100");

export function AlertsList() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAlerts()
      .then((data) => active && setState({ status: "ready", ...data }))
      .catch((err: Error) => active && setState({ status: "error", message: err.message }));
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    const data = await fetchAlerts();
    setState({ status: "ready", ...data });
    notifyAlertsChanged();
  }, []);

  async function change(task: () => Promise<unknown>) {
    setWorking(true);
    setError(null);
    try {
      await task();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setWorking(false);
    }
  }

  if (state.status === "loading") return <p className="text-sm text-zinc-500">Loading alerts...</p>;
  if (state.status === "error") {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
        {state.message}
      </p>
    );
  }

  const shown = onlyUnread ? state.alerts.filter((a) => !a.readAt) : state.alerts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Alerts</h1>
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">
            {state.unreadCount > 0 ? `${state.unreadCount} unread` : "You are all caught up."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant={onlyUnread ? "primary" : "secondary"} onClick={() => setOnlyUnread((v) => !v)} aria-pressed={onlyUnread}>
            Unread only
          </Button>
          <Button
            variant="secondary"
            disabled={working || state.unreadCount === 0}
            onClick={() => change(() => api.post("/api/alerts/read-all"))}
          >
            Mark all read
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
          <h2 className="font-medium">{onlyUnread ? "No unread alerts" : "No alerts yet"}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            An alert appears when a metric gets clearly worse than a site&apos;s recent average, moves into Google&apos;s
            poor range, or the site cannot be measured twice in a row.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((alert) => (
            <li
              key={alert.id}
              className={`rounded-2xl border p-4 ${
                alert.readAt
                  ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  : "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_STYLE[alert.type]}`}>
                  {TYPE_LABEL[alert.type]}
                </span>
                <Link href={`/dashboard/sites/${alert.siteId}`} className="font-medium hover:underline">
                  {alert.siteName}
                </Link>
                <span className="text-sm text-zinc-500">{timeAgo(alert.createdAt)}</span>
                {!alert.readAt && <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">New</span>}
              </div>
              <p className="mt-2 text-sm">{alert.message}</p>
              <div className="mt-3 flex gap-2">
                <Link
                  href={`/dashboard/sites/${alert.siteId}`}
                  className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  View history
                </Link>
                {!alert.readAt && (
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => change(() => api.patch(`/api/alerts/${alert.id}/read`, {}))}
                    className="text-sm text-zinc-600 hover:underline disabled:opacity-60 dark:text-zinc-400"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
