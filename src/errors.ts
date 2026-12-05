import type { ApiError, ApiResponse } from "./types";

export class ApiException extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiException";
  }

  toApiError(): ApiError {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }

  toResponse(): Response {
    const body: ApiResponse = {
      success: false,
      error: this.toApiError(),
    };
    return new Response(JSON.stringify(body), {
      status: this.status,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export class AuthenticationError extends ApiException {
  constructor(message = "Authentication required") {
    super("AUTHENTICATION_REQUIRED", message, 401);
  }
}

export class AuthorizationError extends ApiException {
  constructor(message = "Invalid or expired token") {
    super("UNAUTHORIZED", message, 403);
  }
}

export class NotFoundError extends ApiException {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} '${id}' not found` : `${resource} not found`;
    super("NOT_FOUND", message, 404, { resource, id });
  }
}

export class ValidationError extends ApiException {
  constructor(message: string, details?: Record<string, unknown>) {
    super("VALIDATION_ERROR", message, 400, details);
  }
}

export class PayloadTooLargeError extends ApiException {
  constructor(maxSize: number, actualSize?: number) {
    super("PAYLOAD_TOO_LARGE", `Request body exceeds maximum size of ${maxSize} bytes`, 413, {
      max_size: maxSize,
      actual_size: actualSize,
    });
  }
}

export class RateLimitError extends ApiException {
  constructor(retryAfter?: number) {
    super("RATE_LIMIT_EXCEEDED", "Too many requests, please try again later", 429, {
      retry_after: retryAfter,
    });
  }
}

export class UnsupportedMediaError extends ApiException {
  constructor(contentType: string, supported: string[]) {
    super("UNSUPPORTED_MEDIA_TYPE", `Content type '${contentType}' is not supported`, 415, {
      content_type: contentType,
      supported,
    });
  }
}

export class ServiceError extends ApiException {
  constructor(service: string, message: string) {
    super("SERVICE_ERROR", `${service}: ${message}`, 502, { service });
  }
}

export class InternalError extends ApiException {
  constructor(message = "An internal error occurred") {
    super("INTERNAL_ERROR", message, 500);
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiException) {
    return error.toResponse();
  }

  console.error("Unhandled error:", error);
  return new InternalError().toResponse();
}

export function successResponse<T>(data: T, status = 200): Response {
  const body: ApiResponse<T> = {
    success: true,
    data,
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
