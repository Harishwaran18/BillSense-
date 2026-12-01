"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, getToken, setToken, toApiError, unwrap } from "@/lib/api/client";
import type { TokenResponse, User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, fullName: string) => Promise<User>;
  demo: () => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const loadMe = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await unwrap<User>(api.GET("/api/v1/auth/me"));
      setUser(data);
    } catch (caught) {
      setToken(null);
      setUser(null);
      const apiError = toApiError(caught);
      if (apiError.status !== 401) console.warn("Session refresh failed", apiError.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Session hydration is a one-shot effect; state changes after the /auth/me request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener("billsense:unauthorized", onUnauthorized);
    return () => window.removeEventListener("billsense:unauthorized", onUnauthorized);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error, response } = await api.POST("/api/v1/auth/login", {
      body: { email, password },
    });
    if (error || !data) throw toApiError(error, response.status);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (email: string, password: string, fullName: string) => {
    const { data, error, response } = await api.POST("/api/v1/auth/register", {
      body: { email, password, full_name: fullName },
    });
    if (error || !data) throw toApiError(error, response.status);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const demo = useCallback(async () => {
    const data = await unwrap<TokenResponse>(api.POST("/api/v1/auth/demo"));
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    router.push("/");
    router.refresh();
  }, [router]);

  const refresh = useCallback(async () => {
    await loadMe();
  }, [loadMe]);

  const value = useMemo(
    () => ({ user, loading, login, register, demo, logout, refresh }),
    [user, loading, login, register, demo, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
