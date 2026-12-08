import { describe, expect, test } from "bun:test";
import { authErrorCode, authErrorSummary, isDefinitiveAuthFailure, isNetworkFailure, isTransientAuthFailure } from "./auth-errors";

describe("auth error classification", () => {
  test("reads the LINE error code from the flat data payload", () => {
    expect(authErrorCode({ data: { code: "NOT_AUTHORIZED_DEVICE" } })).toBe("NOT_AUTHORIZED_DEVICE");
  });

  test("reads the LINE error code from a nested thrift exception", () => {
    expect(authErrorCode({ data: { e: { code: "AUTHENTICATION_FAILED" } } })).toBe("AUTHENTICATION_FAILED");
  });

  test("treats revoked or invalid sessions as definitive failures", () => {
    for (const code of ["NOT_AUTHORIZED_DEVICE", "AUTHENTICATION_FAILED", "INVALID_TOKEN"]) {
      expect(isDefinitiveAuthFailure({ data: { code } })).toBe(true);
    }
  });

  test("keeps the stored credential for network or unknown failures", () => {
    expect(isDefinitiveAuthFailure(new Error("fetch failed"))).toBe(false);
    expect(isDefinitiveAuthFailure({ data: { code: "INTERNAL_ERROR" } })).toBe(false);
    expect(isDefinitiveAuthFailure(null)).toBe(false);
  });

  test("reads the LINE code from the message when the payload is empty", () => {
    const error = new Error(
      'Request internal failed, getMessageReadRange(/S4) -> {"code":"NOT_AUTHORIZED_DEVICE","reason":"V3_TOKEN_CLIENT_LOGGED_OUT"}',
    );
    expect(authErrorCode(error)).toBe("NOT_AUTHORIZED_DEVICE");
    expect(isDefinitiveAuthFailure(error)).toBe(true);
  });

  test("does not treat a transient HTTP failure as a revoked credential", () => {
    const notFound = new Error('Request internal failed: status=404 headers=[["server","legy"]] body=<>');
    const unavailable = new Error("Request internal failed: status=503");
    const network = new Error("fetch failed");

    expect(authErrorCode(notFound)).toBe("");
    expect(isTransientAuthFailure(notFound)).toBe(true);
    expect(isTransientAuthFailure(unavailable)).toBe(true);
    expect(isTransientAuthFailure(network)).toBe(true);
    expect(isTransientAuthFailure(new Error("Login key does not match"))).toBe(false);
  });

  test("recognizes a dropped connection, including undici's cause", () => {
    expect(isNetworkFailure(new Error("fetch failed"))).toBe(true);
    expect(isNetworkFailure(new TypeError("fetch failed", {
      cause: Object.assign(new Error("getaddrinfo EAI_AGAIN api.line.me"), { code: "EAI_AGAIN" }),
    }))).toBe(true);
    expect(isNetworkFailure(new Error("connect ECONNREFUSED 1.2.3.4:443"))).toBe(true);
    expect(isNetworkFailure(new Error("Connect Timeout Error"))).toBe(true);
    expect(isNetworkFailure({ message: "fetch failed", cause: { code: "ENOTFOUND" } })).toBe(true);
  });

  test("does not call a LINE rejection or an HTTP error a network failure", () => {
    expect(isNetworkFailure({ data: { code: "NOT_AUTHORIZED_DEVICE" } })).toBe(false);
    expect(isNetworkFailure(new Error("Request internal failed: status=503"))).toBe(false);
    expect(isNetworkFailure(new Error("Login key does not match"))).toBe(false);
  });

  test("never retries a definitive rejection", () => {
    expect(isTransientAuthFailure(new Error(
      'Request internal failed: status=404 -> {"code":"NOT_AUTHORIZED_DEVICE"}',
    ))).toBe(false);
  });

  test("redacts the whole header list, not only the first nested array", () => {
    const summary = authErrorSummary(new Error(
      'Request internal failed: status=404 headers=[["content-length","0"],["server","legy"],["x-line-access","abc123secret"]] body=<68 74 6d 6c>',
    ));

    expect(summary.status).toBe("404");
    expect(summary.message).toContain("status=404");
    expect(summary.message).not.toContain("legy");
    expect(summary.message).not.toContain("abc123secret");
    expect(summary.message).not.toContain("68 74");
  });

  test("summarizes a failed QR request without leaking headers or bodies", () => {
    const summary = authErrorSummary(new Error(
      'Request internal failed: status=429 headers=[["set-cookie","secret=abc"],["x-line-access","0123456789abcdef0123456789abcdef0123456789"]] body=<68 74 6d 6c>',
    ));

    expect(summary.status).toBe("429");
    expect(summary.code).toBe("unknown");
    expect(summary.message).not.toContain("set-cookie");
    expect(summary.message).not.toContain("0123456789abcdef");
    expect(summary.message).not.toContain("68 74 6d 6c");
  });
});
