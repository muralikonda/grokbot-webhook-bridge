import { describe, it, expect } from "vitest";
import { authenticateDevice, authenticateReplyCallback } from "../src/middleware/auth";
import { createRateLimiter, checkRateLimit } from "../src/middleware/rate-limit";
import { AuthenticationError, AuthorizationError, RateLimitError } from "../src/errors";
import type { Env } from "../src/types";

function createMockEnv(overrides: Partial<Env> = {}): Env {
  return {
    REPLY_STORE: {} as KVNamespace,
    DEVICE_TOKENS: "test-token-abc123:device-001,test-token-xyz789:device-002",
    ROUTINE_KEY: "test-routine-key",
    ROUTINE_URL: "https://example.com/webhook",
    REPLY_AUTH_TOKEN: "test-reply-auth-token",
    MAX_AUDIO_SIZE_BYTES: "10485760",
    MAX_TEXT_LENGTH: "10000",
    REPLY_TTL_SECONDS: "3600",
    LONG_POLL_TIMEOUT_MS: "30000",
    ...overrides,
  };
}

describe("authenticateDevice", () => {
  it("authenticates valid device token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com", {
      headers: { Authorization: "Bearer test-token-abc123" },
    });

    const result = authenticateDevice(request, env);
    expect(result.deviceId).toBe("device-001");
  });

  it("throws AuthenticationError for missing token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com");

    expect(() => authenticateDevice(request, env)).toThrow(AuthenticationError);
  });

  it("throws AuthorizationError for invalid token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com", {
      headers: { Authorization: "Bearer invalid-token" },
    });

    expect(() => authenticateDevice(request, env)).toThrow(AuthorizationError);
  });
});

describe("authenticateReplyCallback", () => {
  it("authenticates valid reply token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com", {
      headers: { Authorization: "Bearer test-reply-auth-token" },
    });

    expect(() => authenticateReplyCallback(request, env)).not.toThrow();
  });

  it("throws AuthenticationError for missing token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com");

    expect(() => authenticateReplyCallback(request, env)).toThrow(AuthenticationError);
  });

  it("throws AuthorizationError for invalid token", () => {
    const env = createMockEnv();
    const request = new Request("https://example.com", {
      headers: { Authorization: "Bearer wrong-token" },
    });

    expect(() => authenticateReplyCallback(request, env)).toThrow(AuthorizationError);
  });
});

describe("RateLimiter", () => {
  it("allows requests under limit", async () => {
    const limiter = createRateLimiter(5, 60000);

    for (let i = 0; i < 5; i++) {
      const result = await limiter.check("user-1");
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4 - i);
    }
  });

  it("blocks requests over limit", async () => {
    const limiter = createRateLimiter(2, 60000);

    await limiter.check("user-1");
    await limiter.check("user-1");
    const result = await limiter.check("user-1");

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("tracks different users separately", async () => {
    const limiter = createRateLimiter(1, 60000);

    const result1 = await limiter.check("user-1");
    const result2 = await limiter.check("user-2");

    expect(result1.allowed).toBe(true);
    expect(result2.allowed).toBe(true);
  });

  it("checkRateLimit throws on exceeded limit", async () => {
    const limiter = createRateLimiter(1, 60000);
    await limiter.check("user-1");

    await expect(checkRateLimit("user-1", limiter)).rejects.toThrow(RateLimitError);
  });
});
