import type { Env, WebhookPayload } from "../types";
import { ServiceError } from "../errors";

export interface WebhookClient {
  sendToRoutine(payload: WebhookPayload): Promise<void>;
}

export class GrokBotWebhookClient implements WebhookClient {
  constructor(
    private routineUrl: string,
    private routineKey: string
  ) {}

  async sendToRoutine(payload: WebhookPayload): Promise<void> {
    try {
      const response = await fetch(this.routineUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.routineKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        throw new ServiceError(
          "Webhook",
          `Routine returned ${response.status}: ${errorText.substring(0, 200)}`
        );
      }
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      const message = error instanceof Error ? error.message : "Unknown webhook error";
      throw new ServiceError("Webhook", message);
    }
  }
}

export class MockWebhookClient implements WebhookClient {
  public lastPayload: WebhookPayload | null = null;

  async sendToRoutine(payload: WebhookPayload): Promise<void> {
    console.log("Mock webhook call:", JSON.stringify(payload));
    this.lastPayload = payload;
  }
}

export function createWebhookClient(env: Env): WebhookClient {
  if (!env.ROUTINE_URL || !env.ROUTINE_KEY) {
    console.warn("Webhook not configured, using mock client");
    return new MockWebhookClient();
  }
  return new GrokBotWebhookClient(env.ROUTINE_URL, env.ROUTINE_KEY);
}
