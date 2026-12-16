"use client";

import { useCallback, useEffect, useState } from "react";
import { AddSiteForm } from "@/components/add-site-form";
import { useAuth } from "@/components/auth-provider";
import { SiteCard } from "@/components/site-card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { SiteWithLatest } from "@/lib/types";

interface SitesResponse {
  sites: SiteWithLatest[];
  limit: number;
}

type SitesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; sites: SiteWithLatest[]; limit: number };

const fetchSites = () => api.get<SitesResponse>("/api/sites");

export function DashboardHome() {
  const { user } = useAuth();
  const [state, setState] = useState<SitesState>({ status: "loading" });
  const [showForm, setShowForm] = useState(false);

  // First load of the list.
  useEffect(() => {
    let active = true;
    fetchSites()
      .then((data) => active && setState({ status: "ready", ...data }))
      .catch((err: Error) => active && setState({ status: "error", message: err.message }));
    return () => {
      active = false;
    };
  }, []);

  // Reload after something changed (site added, check finished, paused...).
  const reload = useCallback(async () => {
    try {
      const data = await fetchSites();
      setState({ status: "ready", ...data });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load your sites";
      setState((prev) => (prev.status === "ready" ? prev : { status: "error", message }));
    }
  }, []);

  const removeFromList = useCallback((id: string) => {
    setState((prev) =>
      prev.status === "ready" ? { ...prev, sites: prev.sites.filter((s) => s.id !== id) } : prev,
    );
  }, []);

  const sites = state.status === "ready" ? state.sites : [];
  const limit = state.status === "ready" ? state.limit : 10;
  const atLimit = sites.length >= limit;
  const formOpen = state.status === "ready" && (showForm || sites.length === 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user?.name}</h1>
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">
            {state.status === "ready"
              ? `You are watching ${sites.length} of ${limit} sites.`
              : "Here are the websites you are watching."}
          </p>
        </div>
        {state.status === "ready" && sites.length > 0 && !formOpen && (
          <Button onClick={() => setShowForm(true)} disabled={atLimit}>
            {atLimit ? "Site limit reached" : "Add site"}
          </Button>
        )}
      </div>

      {state.status === "loading" && <p className="text-sm text-zinc-500">Loading your sites...</p>}

      {state.status === "error" && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.message}
        </p>
      )}

      {formOpen && (
        <AddSiteForm
          onAdded={async () => {
            setShowForm(false);
            await reload();
          }}
          onCancel={sites.length > 0 ? () => setShowForm(false) : undefined}
        />
      )}

      {state.status === "ready" && sites.length > 0 && (
        <ul className="space-y-4">
          {sites.map((site) => (
            <SiteCard key={site.id} site={site} onChanged={reload} onDeleted={removeFromList} />
          ))}
        </ul>
      )}
    </div>
  );
}
