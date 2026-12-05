import type { Env, DeviceTokenMap } from "../types";
import { AuthenticationError, AuthorizationError } from "../errors";
import { extractBearerToken, parseDeviceTokens } from "../utils";

export interface AuthResult {
  deviceId: string;
}

export function authenticateDevice(request: Request, env: Env): AuthResult {
  const authHeader = request.headers.get("Authorization");
  const token = extractBearerToken(authHeader);

  if (!token) {
    throw new AuthenticationError("Bearer token required");
  }

  const deviceTokens: DeviceTokenMap = parseDeviceTokens(env.DEVICE_TOKENS);
  const deviceId = deviceTokens[token];

  if (!deviceId) {
    throw new AuthorizationError("Invalid device token");
  }

  return { deviceId };
}

export function authenticateReplyCallback(request: Request, env: Env): void {
  const authHeader = request.headers.get("Authorization");
  const token = extractBearerToken(authHeader);

  if (!token) {
    throw new AuthenticationError("Bearer token required");
  }

  if (token !== env.REPLY_AUTH_TOKEN) {
    throw new AuthorizationError("Invalid reply authentication token");
  }
}
