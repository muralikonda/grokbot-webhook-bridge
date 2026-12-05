import { describe, it, expect } from "vitest";
import type { ApiResponse } from "../src/types";
import {
  ApiException,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  PayloadTooLargeError,
  RateLimitError,
  successResponse,
} from "../src/errors";

describe("ApiException", () => {
  it("creates error with correct properties", () => {
    const error = new ApiException("TEST_ERROR", "Test message", 400, { foo: "bar" });
    expect(error.code).toBe("TEST_ERROR");
    expect(error.message).toBe("Test message");
    expect(error.status).toBe(400);
    expect(error.details).toEqual({ foo: "bar" });
  });

  it("generates valid API error response", () => {
    const error = new ApiException("TEST_ERROR", "Test message", 400);
    const apiError = error.toApiError();
    expect(apiError.code).toBe("TEST_ERROR");
    expect(apiError.message).toBe("Test message");
  });

  it("generates valid HTTP response", async () => {
    const error = new ApiException("TEST_ERROR", "Test message", 400);
    const response = error.toResponse();
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toBe("application/json");

    const body = (await response.json()) as ApiResponse;
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe("TEST_ERROR");
  });
});

describe("AuthenticationError", () => {
  it("has correct status and code", () => {
    const error = new AuthenticationError();
    expect(error.status).toBe(401);
    expect(error.code).toBe("AUTHENTICATION_REQUIRED");
  });
});

describe("AuthorizationError", () => {
  it("has correct status and code", () => {
    const error = new AuthorizationError();
    expect(error.status).toBe(403);
    expect(error.code).toBe("UNAUTHORIZED");
  });
});

describe("NotFoundError", () => {
  it("includes resource in message", () => {
    const error = new NotFoundError("Reply", "req_123");
    expect(error.message).toContain("Reply");
    expect(error.message).toContain("req_123");
    expect(error.status).toBe(404);
  });
});

describe("ValidationError", () => {
  it("has correct status and code", () => {
    const error = new ValidationError("Invalid input");
    expect(error.status).toBe(400);
    expect(error.code).toBe("VALIDATION_ERROR");
  });
});

describe("PayloadTooLargeError", () => {
  it("includes size info in details", () => {
    const error = new PayloadTooLargeError(1000, 2000);
    expect(error.status).toBe(413);
    expect(error.details?.max_size).toBe(1000);
    expect(error.details?.actual_size).toBe(2000);
  });
});

describe("RateLimitError", () => {
  it("includes retry after in details", () => {
    const error = new RateLimitError(60);
    expect(error.status).toBe(429);
    expect(error.details?.retry_after).toBe(60);
  });
});

describe("successResponse", () => {
  it("creates success response with data", async () => {
    const response = successResponse({ foo: "bar" });
    expect(response.status).toBe(200);

    const body = (await response.json()) as ApiResponse<{ foo: string }>;
    expect(body.success).toBe(true);
    expect(body.data).toEqual({ foo: "bar" });
  });

  it("supports custom status code", () => {
    const response = successResponse({ created: true }, 201);
    expect(response.status).toBe(201);
  });
});
