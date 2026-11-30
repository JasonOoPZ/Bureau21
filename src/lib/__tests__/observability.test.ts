import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHealthReport, checkDatabase } from "@/lib/health";
import { MAX_MESSAGE_LENGTH, buildRequestErrorLog, logRequestError } from "@/lib/request-error-log";

afterEach(() => {
  vi.useRealTimers();
});

describe("buildRequestErrorLog", () => {
  it("records route, method, digest and message", () => {
    const error = Object.assign(new Error("boom"), { digest: "12345" });
    const log = buildRequestErrorLog(
      error,
      { path: "/api/game/bank", method: "POST" },
      { routePath: "/api/game/bank", routeType: "route" },
      "abc123"
    );
    expect(log).toEqual({
      level: "error",
      event: "request_error",
      route: "/api/game/bank",
      path: "/api/game/bank",
      method: "POST",
      routeType: "route",
      digest: "12345",
      name: "Error",
      message: "boom",
      commit: "abc123",
    });
  });

  it("drops the query string and fragment (tokens live there)", () => {
    const log = buildRequestErrorLog(new Error("x"), { path: "/reset-password?token=secret#a", method: "GET" }, undefined);
    expect(log.path).toBe("/reset-password");
    expect(JSON.stringify(log)).not.toContain("secret");
  });

  it("never includes request headers such as cookies", () => {
    const request = { path: "/lobby", method: "GET", headers: { cookie: "next-auth.session-token=TOPSECRET" } };
    expect(JSON.stringify(buildRequestErrorLog(new Error("x"), request, undefined))).not.toContain("TOPSECRET");
  });

  it("truncates long messages", () => {
    const log = buildRequestErrorLog(new Error("a".repeat(5_000)), undefined, undefined);
    expect(log.message.length).toBe(MAX_MESSAGE_LENGTH + 1);
  });

  it("handles non-Error throwables", () => {
    const log = buildRequestErrorLog("plain string", undefined, undefined);
    expect(log).toMatchObject({ name: "string", message: "plain string", digest: null, route: null, path: null });
  });

  it("logs a single JSON line to console.error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logRequestError(new Error("boom"), { path: "/x", method: "GET" }, { routePath: "/x", routeType: "render" });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(spy.mock.calls[0][0] as string)).toMatchObject({ event: "request_error", message: "boom" });
  });
});

describe("checkDatabase", () => {
  it("is ok when the query resolves", async () => {
    await expect(checkDatabase(async () => [{ "?column?": 1 }])).resolves.toBe("ok");
  });

  it("is error when the query rejects", async () => {
    await expect(checkDatabase(async () => Promise.reject(new Error("down")))).resolves.toBe("error");
  });

  it("is timeout when the query hangs past the limit", async () => {
    vi.useFakeTimers();
    const result = checkDatabase(() => new Promise(() => {}), 2_000);
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(result).resolves.toBe("timeout");
  });
});

describe("buildHealthReport", () => {
  it("is ok only when the database is ok", () => {
    expect(buildHealthReport("ok", "sha")).toEqual({ ok: true, db: "ok", version: "sha" });
    expect(buildHealthReport("timeout", "sha")).toEqual({ ok: false, db: "timeout", version: "sha" });
  });

  it("falls back to 'dev' without a Vercel commit sha", () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", undefined);
    expect(buildHealthReport("ok").version).toBe("dev");
    vi.unstubAllEnvs();
  });
});
