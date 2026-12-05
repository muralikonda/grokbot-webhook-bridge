import { describe, it, expect } from "vitest";
import {
  generateRequestId,
  parseDeviceTokens,
  extractBearerToken,
  detectAudioFormat,
  sanitizeText,
} from "../src/utils";

describe("generateRequestId", () => {
  it("generates unique request IDs", () => {
    const id1 = generateRequestId();
    const id2 = generateRequestId();
    expect(id1).not.toBe(id2);
  });

  it("generates IDs with correct prefix", () => {
    const id = generateRequestId();
    expect(id).toMatch(/^req_[a-z0-9]+_[a-z0-9]+$/);
  });
});

describe("parseDeviceTokens", () => {
  it("parses comma-separated token:device pairs", () => {
    const tokens = parseDeviceTokens("token1:device1,token2:device2");
    expect(tokens).toEqual({
      token1: "device1",
      token2: "device2",
    });
  });

  it("handles empty string", () => {
    const tokens = parseDeviceTokens("");
    expect(tokens).toEqual({});
  });

  it("handles whitespace", () => {
    const tokens = parseDeviceTokens(" token1 : device1 , token2 : device2 ");
    expect(tokens).toEqual({
      token1: "device1",
      token2: "device2",
    });
  });

  it("ignores malformed pairs", () => {
    const tokens = parseDeviceTokens("token1:device1,invalidpair,token2:device2");
    expect(tokens).toEqual({
      token1: "device1",
      token2: "device2",
    });
  });
});

describe("extractBearerToken", () => {
  it("extracts token from Bearer header", () => {
    const token = extractBearerToken("Bearer my-token-123");
    expect(token).toBe("my-token-123");
  });

  it("handles case-insensitive Bearer", () => {
    const token = extractBearerToken("bearer my-token-123");
    expect(token).toBe("my-token-123");
  });

  it("returns null for missing header", () => {
    const token = extractBearerToken(null);
    expect(token).toBeNull();
  });

  it("returns null for non-Bearer auth", () => {
    const token = extractBearerToken("Basic dXNlcjpwYXNz");
    expect(token).toBeNull();
  });
});

describe("detectAudioFormat", () => {
  it("detects WAV from content type", () => {
    expect(detectAudioFormat("audio/wav")).toBe("wav");
    expect(detectAudioFormat("audio/wave")).toBe("wav");
    expect(detectAudioFormat("audio/x-wav")).toBe("wav");
  });

  it("detects Opus from content type", () => {
    expect(detectAudioFormat("audio/opus")).toBe("opus");
    expect(detectAudioFormat("audio/ogg; codecs=opus")).toBe("opus");
  });

  it("detects WAV from magic bytes", () => {
    const wavHeader = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
    expect(detectAudioFormat(null, wavHeader.buffer)).toBe("wav");
  });

  it("detects Opus/OGG from magic bytes", () => {
    const oggHeader = new Uint8Array([0x4f, 0x67, 0x67, 0x53]);
    expect(detectAudioFormat(null, oggHeader.buffer)).toBe("opus");
  });

  it("returns unknown for unrecognized format", () => {
    expect(detectAudioFormat(null)).toBe("unknown");
    expect(detectAudioFormat("text/plain")).toBe("unknown");
  });
});

describe("sanitizeText", () => {
  it("trims whitespace", () => {
    expect(sanitizeText("  hello world  ", 1000)).toBe("hello world");
  });

  it("truncates to max length", () => {
    expect(sanitizeText("hello world", 5)).toBe("hello");
  });

  it("handles empty string", () => {
    expect(sanitizeText("", 100)).toBe("");
  });
});
