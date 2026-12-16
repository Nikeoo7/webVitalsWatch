import type { ReactNode } from "react";
import { GuestOnly } from "@/components/auth-guards";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <GuestOnly>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mb-8 text-lg">
          <Logo />
        </div>
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
          {children}
        </div>
      </main>
    </GuestOnly>
  );
}
