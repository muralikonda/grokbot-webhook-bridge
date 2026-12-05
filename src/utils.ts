import type { AudioFormat, DeviceTokenMap } from "./types";

export function generateRequestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `req_${timestamp}_${random}`;
}

export function parseDeviceTokens(tokenString: string): DeviceTokenMap {
  const tokens: DeviceTokenMap = {};
  if (!tokenString) return tokens;

  for (const pair of tokenString.split(",")) {
    const [token, deviceId] = pair.trim().split(":");
    if (token && deviceId) {
      tokens[token.trim()] = deviceId.trim();
    }
  }
  return tokens;
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

export function detectAudioFormat(contentType: string | null, buffer?: ArrayBuffer): AudioFormat {
  if (contentType) {
    const ct = contentType.toLowerCase();
    if (ct.includes("wav") || ct.includes("wave")) return "wav";
    if (ct.includes("opus") || ct.includes("ogg")) return "opus";
  }

  if (buffer && buffer.byteLength >= 4) {
    const view = new DataView(buffer);
    if (view.getUint32(0, false) === 0x52494646) {
      return "wav";
    }
    if (view.getUint32(0, false) === 0x4f676753) {
      return "opus";
    }
  }

  return "unknown";
}

export function buildReplyUrl(request: Request, requestId: string): string {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}/v1/reply/${requestId}`;
}

export function getEnvNumber(env: Record<string, string>, key: string, defaultValue: number): number {
  const value = env[key];
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

export function sanitizeText(text: string, maxLength: number): string {
  return text.trim().substring(0, maxLength);
}

export function corsHeaders(): HeadersInit {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
