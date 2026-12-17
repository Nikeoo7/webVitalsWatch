"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ALERTS_CHANGED } from "@/lib/alerts-events";
import { api } from "@/lib/api";

export function AlertsBell() {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      api
        .get<{ unreadCount: number }>("/api/alerts/unread-count")
        .then((data) => active && setUnread(data.unreadCount))
        .catch(() => undefined); // the bell is optional, never show an error for it
    };

    refresh();
    const timer = setInterval(refresh, 60_000); // check again every minute
    window.addEventListener(ALERTS_CHANGED, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(ALERTS_CHANGED, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return (
    <Link
      href="/dashboard/alerts"
      aria-label={unread > 0 ? `Alerts, ${unread} unread` : "Alerts"}
      className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
