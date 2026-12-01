import { describe, expect, it } from "vitest";

import { ApiError, getToken, setToken, toApiError, unwrap } from "@/lib/api/client";

describe("api client helpers", () => {
  it("unwraps successful responses", async () => {
    await expect(unwrap<{ tier: string }>(Promise.resolve({ data: { tier: "pro" }, response: new Response() }))).resolves.toEqual({
      tier: "pro",
    });
  });

  it("accepts empty 204 responses", async () => {
    await expect(unwrap(Promise.resolve({ data: undefined, response: new Response(null, { status: 204 }) }))).resolves.toBeUndefined();
  });

  it("preserves HTTP status on errors", async () => {
    const request = Promise.resolve({
      error: { detail: "Audit quota exhausted" },
      response: new Response(null, { status: 402 }),
    });
    await expect(unwrap(request)).rejects.toMatchObject({
      name: "ApiError",
      message: "Audit quota exhausted",
      status: 402,
    });
  });

  it("extracts structured upgrade errors", () => {
    const error = toApiError(
      { detail: { detail: "Pro required", code: "upgrade_required", upgrade_url: "/pricing" } },
      403,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("upgrade_required");
    expect(error.upgradeUrl).toBe("/pricing");
    expect(error.status).toBe(403);
  });

  it("round-trips the bearer token", () => {
    setToken("token-123");
    expect(getToken()).toBe("token-123");
    setToken(null);
    expect(getToken()).toBeNull();
  });
});
