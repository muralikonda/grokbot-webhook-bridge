import { describe, it, expect } from "vitest";
import { SELF } from "cloudflare:test";
import type { ApiResponse, VoiceRequestResult, TextRequestResult } from "../src/types";

interface HealthData {
  service: string;
  status: string;
}

interface ReplyStatusData {
  request_id: string;
  status: string;
}

interface ReplyData {
  text: string;
}

describe("Health endpoint", () => {
  it("returns healthy status", async () => {
    const response = await SELF.fetch("https://example.com/health");
    expect(response.status).toBe(200);

    const body = (await response.json()) as ApiResponse<HealthData>;
    expect(body.success).toBe(true);
    expect(body.data?.service).toBe("grokbot-webhook-bridge");
    expect(body.data?.status).toBe("healthy");
  });

  it("root returns healthy status", async () => {
    const response = await SELF.fetch("https://example.com/");
    expect(response.status).toBe(200);
  });
});

describe("CORS", () => {
  it("responds to OPTIONS with CORS headers", async () => {
    const response = await SELF.fetch("https://example.com/v1/voice", {
      method: "OPTIONS",
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  });
});

describe("POST /v1/voice", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await SELF.fetch("https://example.com/v1/voice", {
      method: "POST",
      body: new ArrayBuffer(100),
    });

    expect(response.status).toBe(401);
    const body = (await response.json()) as ApiResponse;
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("rejects invalid tokens", async () => {
    const response = await SELF.fetch("https://example.com/v1/voice", {
      method: "POST",
      headers: { Authorization: "Bearer invalid-token" },
      body: new ArrayBuffer(100),
    });

    expect(response.status).toBe(403);
    const body = (await response.json()) as ApiResponse;
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("rejects empty audio", async () => {
    const response = await SELF.fetch("https://example.com/v1/voice", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token-abc123",
        "Content-Type": "audio/wav",
      },
      body: new ArrayBuffer(0),
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as ApiResponse;
    expect(body.error?.code).toBe("VALIDATION_ERROR");
  });

  it("accepts valid audio and returns transcript", async () => {
    const wavHeader = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);

    const response = await SELF.fetch("https://example.com/v1/voice", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token-abc123",
        "Content-Type": "audio/wav",
      },
      body: wavHeader.buffer,
    });

    expect(response.status).toBe(202);
    const body = (await response.json()) as ApiResponse<VoiceRequestResult>;
    expect(body.success).toBe(true);
    expect(body.data?.request_id).toMatch(/^req_/);
    expect(body.data?.transcript).toBeDefined();
    expect(body.data?.status).toBe("submitted");
  });
});

describe("POST /v1/text", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await SELF.fetch("https://example.com/v1/text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Hello" }),
    });

    expect(response.status).toBe(401);
  });

  it("rejects invalid JSON", async () => {
    const response = await SELF.fetch("https://example.com/v1/text", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token-abc123",
        "Content-Type": "application/json",
      },
      body: "not json",
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as ApiResponse;
    expect(body.error?.code).toBe("VALIDATION_ERROR");
  });

  it("rejects missing text field", async () => {
    const response = await SELF.fetch("https://example.com/v1/text", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token-abc123",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(400);
  });

  it("accepts valid text request", async () => {
    const response = await SELF.fetch("https://example.com/v1/text", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token-abc123",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: "Hello, Grok!" }),
    });

    expect(response.status).toBe(202);
    const body = (await response.json()) as ApiResponse<TextRequestResult>;
    expect(body.success).toBe(true);
    expect(body.data?.request_id).toMatch(/^req_/);
    expect(body.data?.status).toBe("submitted");
  });
});

describe("Reply endpoints", () => {
  it("POST /v1/reply/:id rejects unauthenticated requests", async () => {
    const response = await SELF.fetch("https://example.com/v1/reply/req_test123", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Reply text" }),
    });

    expect(response.status).toBe(401);
  });

  it("POST /v1/reply/:id accepts valid reply", async () => {
    const response = await SELF.fetch("https://example.com/v1/reply/req_test123", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-reply-auth-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: "This is the reply" }),
    });

    expect(response.status).toBe(201);
    const body = (await response.json()) as ApiResponse<ReplyStatusData>;
    expect(body.success).toBe(true);
    expect(body.data?.status).toBe("stored");
  });

  it("GET /v1/reply/:id returns stored reply", async () => {
    await SELF.fetch("https://example.com/v1/reply/req_gettest", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-reply-auth-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: "Stored reply" }),
    });

    const response = await SELF.fetch("https://example.com/v1/reply/req_gettest", {
      method: "GET",
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as ApiResponse<ReplyData>;
    expect(body.success).toBe(true);
    expect(body.data?.text).toBe("Stored reply");
  });

  it("GET /v1/reply/:id returns 404 for missing reply", async () => {
    const response = await SELF.fetch("https://example.com/v1/reply/req_notfound", {
      method: "GET",
    });

    expect(response.status).toBe(404);
    const body = (await response.json()) as ApiResponse;
    expect(body.error?.code).toBe("NOT_FOUND");
  });

  it("validates request_id format", async () => {
    const response = await SELF.fetch("https://example.com/v1/reply/invalid!", {
      method: "GET",
    });

    expect(response.status).toBe(404);
  });
});

describe("404 handling", () => {
  it("returns 404 for unknown endpoints", async () => {
    const response = await SELF.fetch("https://example.com/unknown");

    expect(response.status).toBe(404);
    const body = (await response.json()) as ApiResponse;
    expect(body.error?.code).toBe("NOT_FOUND");
  });
});
