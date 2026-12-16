"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, refreshSession, setAccessToken } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "anonymous"; user: null }
  | { status: "authenticated"; user: User };

interface AuthContextValue {
  status: AuthState["status"];
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  // On every page load: if the refresh cookie is still valid, we are logged in.
  useEffect(() => {
    let active = true;
    refreshSession().then((session) => {
      if (!active) return;
      setState(
        session
          ? { status: "authenticated", user: session.user }
          : { status: "anonymous", user: null },
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const startSession = useCallback((session: AuthResponse) => {
    setAccessToken(session.accessToken);
    setState({ status: "authenticated", user: session.user });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await api.post<AuthResponse>(
        "/api/auth/login",
        { email, password },
        { retryOnUnauthorized: false },
      );
      startSession(session);
    },
    [startSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const session = await api.post<AuthResponse>(
        "/api/auth/register",
        { name, email, password },
        { retryOnUnauthorized: false },
      );
      startSession(session);
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout", undefined, { retryOnUnauthorized: false });
    } catch {
      // Even if the server is unreachable, forget the session on this device.
    }
    setAccessToken(null);
    setState({ status: "anonymous", user: null });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status: state.status, user: state.user, login, register, logout }),
    [state, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
