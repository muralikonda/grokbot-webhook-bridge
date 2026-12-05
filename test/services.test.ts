import { describe, it, expect, beforeEach } from "vitest";
import { MockSTTProvider } from "../src/services/stt";
import { MockTTSProvider } from "../src/services/tts";
import { MockWebhookClient } from "../src/services/webhook";
import { InMemoryReplyStore, waitForReply } from "../src/services/reply-store";
import { UnsupportedMediaError, NotFoundError } from "../src/errors";
import type { StoredReply } from "../src/types";

describe("MockSTTProvider", () => {
  it("returns configured transcript", async () => {
    const provider = new MockSTTProvider("Hello, world!");
    const result = await provider.transcribe(new ArrayBuffer(100), "wav");
    expect(result).toBe("Hello, world!");
  });

  it("throws for unknown format", async () => {
    const provider = new MockSTTProvider();
    await expect(provider.transcribe(new ArrayBuffer(100), "unknown")).rejects.toThrow(
      UnsupportedMediaError
    );
  });
});

describe("MockTTSProvider", () => {
  it("returns WAV header", async () => {
    const provider = new MockTTSProvider();
    const result = await provider.synthesize("Test text");
    expect(result.byteLength).toBeGreaterThan(0);
  });

  it("reports correct content type", () => {
    const provider = new MockTTSProvider();
    expect(provider.contentType()).toBe("audio/wav");
  });
});

describe("MockWebhookClient", () => {
  it("stores last payload", async () => {
    const client = new MockWebhookClient();
    const payload = {
      device_id: "device-001",
      transcript: "Hello",
      request_id: "req_123",
      reply_url: "https://example.com/reply/req_123",
    };

    await client.sendToRoutine(payload);
    expect(client.lastPayload).toEqual(payload);
  });
});

describe("InMemoryReplyStore", () => {
  let store: InMemoryReplyStore;

  beforeEach(() => {
    store = new InMemoryReplyStore();
  });

  it("saves and retrieves replies", async () => {
    const reply: StoredReply = {
      text: "Hello, world!",
      created_at: Date.now(),
      device_id: "device-001",
    };

    await store.save("req_123", reply, 3600);
    const retrieved = await store.get("req_123");

    expect(retrieved).toEqual(reply);
  });

  it("returns null for missing replies", async () => {
    const result = await store.get("nonexistent");
    expect(result).toBeNull();
  });

  it("deletes replies", async () => {
    const reply: StoredReply = {
      text: "Hello",
      created_at: Date.now(),
      device_id: "device-001",
    };

    await store.save("req_123", reply, 3600);
    await store.delete("req_123");
    const result = await store.get("req_123");

    expect(result).toBeNull();
  });

  it("clears all replies", async () => {
    const reply: StoredReply = {
      text: "Hello",
      created_at: Date.now(),
      device_id: "device-001",
    };

    await store.save("req_1", reply, 3600);
    await store.save("req_2", reply, 3600);
    store.clear();

    expect(await store.get("req_1")).toBeNull();
    expect(await store.get("req_2")).toBeNull();
  });
});

describe("waitForReply", () => {
  it("returns immediately if reply exists", async () => {
    const store = new InMemoryReplyStore();
    const reply: StoredReply = {
      text: "Hello",
      created_at: Date.now(),
      device_id: "device-001",
    };

    await store.save("req_123", reply, 3600);
    const result = await waitForReply(store, "req_123", 1000);

    expect(result).toEqual(reply);
  });

  it("throws NotFoundError after timeout", async () => {
    const store = new InMemoryReplyStore();

    await expect(waitForReply(store, "req_123", 100, 50)).rejects.toThrow(NotFoundError);
  });

  it("waits for reply to appear", async () => {
    const store = new InMemoryReplyStore();
    const reply: StoredReply = {
      text: "Delayed reply",
      created_at: Date.now(),
      device_id: "device-001",
    };

    setTimeout(() => store.save("req_123", reply, 3600), 50);

    const result = await waitForReply(store, "req_123", 1000, 25);
    expect(result.text).toBe("Delayed reply");
  });
});
