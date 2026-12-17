"use client";

import { AlertsBell } from "./alerts-bell";
import { useAuth } from "./auth-provider";
import { Logo } from "./logo";
import { Button } from "./ui/button";

export function AppNavbar() {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-2">
          <AlertsBell />
          <span className="hidden px-1 text-sm text-zinc-600 sm:inline dark:text-zinc-400">{user?.name}</span>
          {/* After logout the auth state changes and RequireAuth sends the user to /login. */}
          <Button variant="secondary" onClick={() => logout()}>
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
