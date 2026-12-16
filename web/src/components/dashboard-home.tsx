"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./auth-provider";
import { api } from "@/lib/api";
import type { Site } from "@/lib/types";

type SitesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; sites: Site[]; limit: number };

export function DashboardHome() {
  const { user } = useAuth();
  const [state, setState] = useState<SitesState>({ status: "loading" });

  // A protected API call: if the access token has expired, lib/api refreshes it and retries.
  useEffect(() => {
    let active = true;
    api
      .get<{ sites: Site[]; limit: number }>("/api/sites")
      .then((data) => active && setState({ status: "ready", ...data }))
      .catch((err: Error) => active && setState({ status: "error", message: err.message }));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user?.name}</h1>
        <p className="mt-1 text-zinc-600 dark:text-zinc-400">
          Here are the websites you are watching.
        </p>
      </div>

      {state.status === "loading" && (
        <p className="text-sm text-zinc-500">Loading your sites...</p>
      )}

      {state.status === "error" && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.message}
        </p>
      )}

      {state.status === "ready" && state.sites.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
          <h2 className="font-medium">No sites yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-600 dark:text-zinc-400">
            Adding a site, running checks and the trend charts arrive in the next step.
          </p>
        </div>
      )}

      {state.status === "ready" && state.sites.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {state.sites.map((site) => (
            <li key={site.id} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate font-medium">{site.name}</p>
                <p className="truncate text-sm text-zinc-500">{site.url}</p>
              </div>
              <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {site.strategy}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
