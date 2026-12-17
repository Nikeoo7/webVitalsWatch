import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { noErrors, toFormErrors } from "./form-errors";

describe("toFormErrors", () => {
  it("shows a generic message for errors that did not come from the API", () => {
    expect(toFormErrors(new TypeError("boom"))).toEqual({
      fields: {},
      message: "Something went wrong. Please try again.",
    });
  });

  it("puts validation messages under their fields and shows no general message", () => {
    const err = new ApiError(400, "Validation failed", [
      { path: "email", message: "Enter a valid email" },
      { path: "password", message: "Password must be at least 8 characters" },
    ]);

    expect(toFormErrors(err)).toEqual({
      fields: {
        email: "Enter a valid email",
        password: "Password must be at least 8 characters",
      },
      message: null,
    });
  });

  it("keeps only the first message for a field", () => {
    const err = new ApiError(400, "Validation failed", [
      { path: "url", message: "first" },
      { path: "url", message: "second" },
    ]);
    expect(toFormErrors(err).fields.url).toBe("first");
  });

  it("uses the API message when there are no field details", () => {
    const err = new ApiError(409, "You are already monitoring this URL");
    expect(toFormErrors(err)).toEqual({ fields: {}, message: "You are already monitoring this URL" });
  });

  it("exports an empty state to reset the form", () => {
    expect(noErrors).toEqual({ fields: {}, message: null });
  });
});
