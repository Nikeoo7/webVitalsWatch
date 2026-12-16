"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { noErrors, toFormErrors } from "@/lib/form-errors";

export function RegisterForm() {
  const { register } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState(noErrors);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrors(noErrors);
    try {
      await register(
        String(form.get("name")),
        String(form.get("email")),
        String(form.get("password")),
      );
    } catch (err) {
      setErrors(toFormErrors(err));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {errors.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {errors.message}
        </p>
      )}
      <Field name="name" label="Name" autoComplete="name" required error={errors.fields.name} />
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        error={errors.fields.email}
      />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters"
        error={errors.fields.password}
      />
      <Button type="submit" loading={submitting} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          Log in
        </Link>
      </p>
    </form>
  );
}
