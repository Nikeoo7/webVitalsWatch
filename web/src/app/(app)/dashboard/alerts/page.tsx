import type { Metadata } from "next";
import Link from "next/link";
import { AlertsList } from "@/components/alerts-list";

// These pages sit behind a client-side login guard (RequireAuth / GuestOnly) that shows a spinner
// until the session is known, so Next.js cannot validate instant navigation for them.
export const instant = false;

export const metadata: Metadata = { title: "Alerts" };

export default function AlertsPage() {
  return (
    <div className="space-y-6">
      <Link href="/dashboard" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
        &larr; All sites
      </Link>
      <AlertsList />
    </div>
  );
}
