import createClient from "openapi-fetch";

import type { paths } from "./schema";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const TOKEN_KEY = "billsense_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export const api = createClient<paths>({ baseUrl: API_BASE_URL });

api.use({
  onRequest({ request }) {
    const token = getToken();
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    request.headers.set("x-trace-id", crypto.randomUUID().replaceAll("-", ""));
    return request;
  },
  onResponse({ response }) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("billsense:unauthorized"));
    }
    return response;
  },
});

export class ApiError extends Error {
  status: number;
  code?: string;
  upgradeUrl?: string;

  constructor(message: string, status: number, code?: string, upgradeUrl?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.upgradeUrl = upgradeUrl;
  }
}

export function toApiError(error: unknown, status = 500): ApiError {
  if (error instanceof ApiError) return error;
  if (error && typeof error === "object") {
    const detail = (error as { detail?: unknown }).detail;
    if (typeof detail === "string") return new ApiError(detail, status);
    if (detail && typeof detail === "object") {
      const payload = detail as { detail?: string; code?: string; upgrade_url?: string };
      return new ApiError(payload.detail ?? "Something went wrong", status, payload.code, payload.upgrade_url);
    }
    if (typeof (error as { message?: unknown }).message === "string") {
      return new ApiError((error as { message: string }).message, status);
    }
  }
  return new ApiError("Something went wrong. Please try again.", status);
}

type CallResult<T> = { data?: T; error?: unknown; response: Response };

/** Unwrap an openapi-fetch call, preserving the HTTP status for error UX. */
export async function unwrap<T>(request: Promise<unknown>): Promise<T> {
  const result = (await request) as CallResult<T>;
  if (result.error) throw toApiError(result.error, result.response?.status ?? 500);
  if (result.data === undefined) {
    if (result.response?.ok) return undefined as T;
    throw toApiError(undefined, result.response?.status ?? 500);
  }
  return result.data;
}
