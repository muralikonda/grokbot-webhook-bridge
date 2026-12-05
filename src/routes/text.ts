import type { Env, TextRequestResult } from "../types";
import { ValidationError } from "../errors";
import { successResponse } from "../errors";
import { authenticateDevice } from "../middleware/auth";
import { checkRateLimit } from "../middleware/rate-limit";
import { createWebhookClient } from "../services/webhook";
import {
  generateRequestId,
  buildReplyUrl,
  getEnvNumber,
  sanitizeText,
} from "../utils";

interface TextRequestBody {
  text: string;
}

export async function handleTextRequest(request: Request, env: Env): Promise<Response> {
  const { deviceId } = authenticateDevice(request, env);

  await checkRateLimit(deviceId);

  let body: TextRequestBody;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError("Invalid JSON body");
  }

  if (!body.text || typeof body.text !== "string") {
    throw new ValidationError("'text' field is required and must be a string");
  }

  const maxLength = getEnvNumber(env as unknown as Record<string, string>, "MAX_TEXT_LENGTH", 10000);
  const text = sanitizeText(body.text, maxLength);

  if (!text) {
    throw new ValidationError("Text content is empty");
  }

  const requestId = generateRequestId();
  const replyUrl = buildReplyUrl(request, requestId);

  const webhookClient = createWebhookClient(env);
  await webhookClient.sendToRoutine({
    device_id: deviceId,
    transcript: text,
    request_id: requestId,
    reply_url: replyUrl,
  });

  const result: TextRequestResult = {
    request_id: requestId,
    status: "submitted",
  };

  return successResponse(result, 202);
}
