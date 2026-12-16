import type { ReactNode } from "react";
import { AppNavbar } from "@/components/app-navbar";
import { RequireAuth } from "@/components/auth-guards";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AppNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
    </RequireAuth>
  );
}
