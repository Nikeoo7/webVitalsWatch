import type { AuthResponse } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface FieldIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: FieldIssue[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// The access token lives only in memory: gone on refresh (we get a new one from the cookie),
// and out of reach of anything that can read localStorage.
let accessToken: string | null = null;
export function setAccessToken(token: string | null) {
  accessToken = token;
}

/**
 * Asks the API for a new access token using the httpOnly refresh cookie.
 * Refresh tokens rotate (each works once), so two calls at the same moment would make the
 * second one look like a stolen token. Sharing the in-flight promise prevents that, and it also
 * covers React Strict Mode running effects twice in development.
 */
let inFlightRefresh: Promise<AuthResponse | null> | null = null;
export function refreshSession(): Promise<AuthResponse | null> {
  inFlightRefresh ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      setAccessToken(data.accessToken);
      return data;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  /** Set to false for login/register, where a 401 means "wrong password", not "token expired". */
  retryOnUnauthorized?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}, isRetry = false): Promise<T> {
  const { method = "GET", body, retryOnUnauthorized = true } = options;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the API running?");
  }

  // Access token expired: get a new one and replay the request once.
  if (res.status === 401 && retryOnUnauthorized && !isRetry) {
    const session = await refreshSession();
    if (session) return request<T>(path, options, true);
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.message ?? "Something went wrong", data?.error?.details);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown, options?: Pick<RequestOptions, "retryOnUnauthorized">) =>
    request<T>(path, { method: "POST", body, ...options }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T = void>(path: string) => request<T>(path, { method: "DELETE" }),
};
