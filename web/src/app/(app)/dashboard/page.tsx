import type { Metadata } from "next";
import { DashboardHome } from "@/components/dashboard-home";

// These pages sit behind a client-side login guard (RequireAuth / GuestOnly) that shows a spinner
// until the session is known, so Next.js cannot validate instant navigation for them.
export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <DashboardHome />;
}
