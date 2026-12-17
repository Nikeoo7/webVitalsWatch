import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms/register-form";

// These pages sit behind a client-side login guard (RequireAuth / GuestOnly) that shows a spinner
// until the session is known, so Next.js cannot validate instant navigation for them.
export const instant = false;

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-6 mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Start tracking the speed of your websites.
      </p>
      <RegisterForm />
    </>
  );
}
