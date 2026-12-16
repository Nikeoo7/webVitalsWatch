import { ApiError } from "./api";

export interface FormErrors {
  fields: Record<string, string>; // message under a specific input
  message: string | null; // general message above the form
}

export const noErrors: FormErrors = { fields: {}, message: null };

/** Turns an API error into messages for the form. Field errors come from the API validation. */
export function toFormErrors(err: unknown): FormErrors {
  if (!(err instanceof ApiError)) {
    return { fields: {}, message: "Something went wrong. Please try again." };
  }
  const fields: Record<string, string> = {};
  for (const issue of err.details ?? []) {
    if (issue.path && !fields[issue.path]) fields[issue.path] = issue.message;
  }
  return { fields, message: Object.keys(fields).length > 0 ? null : err.message };
}
