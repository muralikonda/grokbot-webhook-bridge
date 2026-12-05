import type { Env, StoredReply } from "../types";
import { NotFoundError, InternalError } from "../errors";

export interface ReplyStore {
  save(requestId: string, reply: StoredReply, ttlSeconds: number): Promise<void>;
  get(requestId: string): Promise<StoredReply | null>;
  delete(requestId: string): Promise<void>;
}

export class KVReplyStore implements ReplyStore {
  constructor(private kv: KVNamespace) {}

  private key(requestId: string): string {
    return `reply:${requestId}`;
  }

  async save(requestId: string, reply: StoredReply, ttlSeconds: number): Promise<void> {
    try {
      await this.kv.put(this.key(requestId), JSON.stringify(reply), {
        expirationTtl: ttlSeconds,
      });
    } catch (error) {
      console.error("KV save error:", error);
      throw new InternalError("Failed to save reply");
    }
  }

  async get(requestId: string): Promise<StoredReply | null> {
    try {
      const value = await this.kv.get(this.key(requestId));
      if (!value) return null;
      return JSON.parse(value) as StoredReply;
    } catch (error) {
      console.error("KV get error:", error);
      throw new InternalError("Failed to retrieve reply");
    }
  }

  async delete(requestId: string): Promise<void> {
    try {
      await this.kv.delete(this.key(requestId));
    } catch (error) {
      console.error("KV delete error:", error);
    }
  }
}

export class InMemoryReplyStore implements ReplyStore {
  private store = new Map<string, { reply: StoredReply; expiresAt: number }>();

  async save(requestId: string, reply: StoredReply, ttlSeconds: number): Promise<void> {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    this.store.set(requestId, { reply, expiresAt });
  }

  async get(requestId: string): Promise<StoredReply | null> {
    const entry = this.store.get(requestId);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(requestId);
      return null;
    }
    return entry.reply;
  }

  async delete(requestId: string): Promise<void> {
    this.store.delete(requestId);
  }

  clear(): void {
    this.store.clear();
  }
}

export function createReplyStore(env: Env): ReplyStore {
  if (env.REPLY_STORE) {
    return new KVReplyStore(env.REPLY_STORE);
  }
  console.warn("KV not configured, using in-memory store (data will not persist)");
  return new InMemoryReplyStore();
}

export async function waitForReply(
  store: ReplyStore,
  requestId: string,
  timeoutMs: number,
  pollIntervalMs = 500
): Promise<StoredReply> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const reply = await store.get(requestId);
    if (reply) {
      return reply;
    }

    const remaining = deadline - Date.now();
    if (remaining <= 0) break;

    await new Promise((resolve) => setTimeout(resolve, Math.min(pollIntervalMs, remaining)));
  }

  throw new NotFoundError("Reply", requestId);
}
