"use client";

import Link from "next/link";
import { useAuth } from "./auth-provider";
import { buttonStyles } from "./ui/button";

export function LandingActions({ size = "normal" }: { size?: "normal" | "large" }) {
  const { status } = useAuth();
  const extra = size === "large" ? "px-6 py-3 text-base" : "";

  if (status === "loading") return <div className="h-10" aria-hidden="true" />;

  if (status === "authenticated") {
    return (
      <Link href="/dashboard" className={buttonStyles("primary", extra)}>
        Go to dashboard
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link href="/login" className={buttonStyles("ghost", extra)}>
        Log in
      </Link>
      <Link href="/register" className={buttonStyles("primary", extra)}>
        Get started
      </Link>
    </div>
  );
}
