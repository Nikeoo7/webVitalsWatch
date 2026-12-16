"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { api } from "@/lib/api";
import { noErrors, toFormErrors } from "@/lib/form-errors";

/** "example.com" becomes "https://example.com" so people do not have to type the scheme. */
function withScheme(value: string): string {
  const trimmed = value.trim();
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function AddSiteForm({
  onAdded,
  onCancel,
}: {
  onAdded: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState(noErrors);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget; // currentTarget is empty after an await
    const form = new FormData(formElement);

    setSubmitting(true);
    setErrors(noErrors);
    try {
      await api.post("/api/sites", {
        name: String(form.get("name")),
        url: withScheme(String(form.get("url"))),
        strategy: String(form.get("strategy")),
      });
      formElement.reset();
      await onAdded();
    } catch (err) {
      setErrors(toFormErrors(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 className="font-medium">Add a site to watch</h2>

      {errors.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {errors.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Name" placeholder="My portfolio" required error={errors.fields.name} />
        <Field
          name="url"
          label="Page URL"
          placeholder="example.com"
          required
          error={errors.fields.url}
          hint="The exact page to measure, for example your home page"
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Measure as</legend>
        <div className="flex gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="strategy" value="mobile" defaultChecked className="accent-emerald-600" />
            Mobile
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="strategy" value="desktop" className="accent-emerald-600" />
            Desktop
          </label>
        </div>
      </fieldset>

      <div className="flex gap-3">
        <Button type="submit" loading={submitting}>
          Add site
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
