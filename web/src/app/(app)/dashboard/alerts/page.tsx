import type { Metadata } from "next";
import Link from "next/link";
import { AlertsList } from "@/components/alerts-list";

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
