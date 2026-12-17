import type { Metadata } from "next";
import { LoginForm } from "@/components/forms/login-form";

// These pages sit behind a client-side login guard (RequireAuth / GuestOnly) that shows a spinner
// until the session is known, so Next.js cannot validate instant navigation for them.
export const instant = false;

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Log in to see how your sites are performing.
      </p>
      <LoginForm />
    </>
  );
}
