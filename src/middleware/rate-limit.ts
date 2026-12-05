import type { RateLimitResult } from "../types";
import { RateLimitError } from "../errors";

export interface RateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

export class InMemoryRateLimiter implements RateLimiter {
  private requests = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private limit: number = 100,
    private windowMs: number = 60000
  ) {}

  async check(key: string): Promise<RateLimitResult> {
    const now = Date.now();
    const entry = this.requests.get(key);

    if (!entry || now > entry.resetAt) {
      this.requests.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: this.limit - 1, reset_at: now + this.windowMs };
    }

    if (entry.count >= this.limit) {
      return { allowed: false, remaining: 0, reset_at: entry.resetAt };
    }

    entry.count++;
    return { allowed: true, remaining: this.limit - entry.count, reset_at: entry.resetAt };
  }

  clear(): void {
    this.requests.clear();
  }
}

const globalRateLimiter = new InMemoryRateLimiter(100, 60000);

export async function checkRateLimit(
  identifier: string,
  limiter: RateLimiter = globalRateLimiter
): Promise<void> {
  const result = await limiter.check(identifier);

  if (!result.allowed) {
    const retryAfter = result.reset_at
      ? Math.ceil((result.reset_at - Date.now()) / 1000)
      : 60;
    throw new RateLimitError(retryAfter);
  }
}

export function createRateLimiter(limit = 100, windowMs = 60000): RateLimiter {
  return new InMemoryRateLimiter(limit, windowMs);
}
