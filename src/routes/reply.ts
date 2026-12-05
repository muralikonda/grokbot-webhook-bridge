import type { Env, ReplyPayload, ReplyResult, StoredReply } from "../types";
import { ValidationError, NotFoundError } from "../errors";
import { successResponse } from "../errors";
import { authenticateReplyCallback } from "../middleware/auth";
import { createReplyStore, waitForReply } from "../services/reply-store";
import { createTTSProvider } from "../services/tts";
import { getEnvNumber } from "../utils";

export async function handleReplyCallback(
  request: Request,
  env: Env,
  requestId: string
): Promise<Response> {
  authenticateReplyCallback(request, env);

  if (!requestId || !/^req_[a-z0-9_]+$/.test(requestId)) {
    throw new ValidationError("Invalid request_id format");
  }

  let body: ReplyPayload;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError("Invalid JSON body");
  }

  if (!body.text || typeof body.text !== "string") {
    throw new ValidationError("'text' field is required and must be a string");
  }

  const replyStore = createReplyStore(env);
  const ttlSeconds = getEnvNumber(env as unknown as Record<string, string>, "REPLY_TTL_SECONDS", 3600);

  const storedReply: StoredReply = {
    text: body.text.trim(),
    metadata: body.metadata,
    created_at: Date.now(),
    device_id: "",
  };

  await replyStore.save(requestId, storedReply, ttlSeconds);

  return successResponse({ request_id: requestId, status: "stored" }, 201);
}

export async function handleGetReply(
  request: Request,
  env: Env,
  requestId: string
): Promise<Response> {
  if (!requestId || !/^req_[a-z0-9_]+$/.test(requestId)) {
    throw new ValidationError("Invalid request_id format");
  }

  const replyStore = createReplyStore(env);
  const url = new URL(request.url);
  const longPoll = url.searchParams.get("wait") === "true";
  const wantAudio = url.searchParams.get("format") === "audio";

  let reply: StoredReply | null = null;

  if (longPoll) {
    const timeoutMs = getEnvNumber(
      env as unknown as Record<string, string>,
      "LONG_POLL_TIMEOUT_MS",
      30000
    );
    try {
      reply = await waitForReply(replyStore, requestId, timeoutMs);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return new Response(JSON.stringify({ success: true, data: { status: "pending" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw error;
    }
  } else {
    reply = await replyStore.get(requestId);
    if (!reply) {
      throw new NotFoundError("Reply", requestId);
    }
  }

  if (wantAudio) {
    try {
      const ttsProvider = createTTSProvider();
      const audioBuffer = await ttsProvider.synthesize(reply.text);
      return new Response(audioBuffer, {
        status: 200,
        headers: {
          "Content-Type": ttsProvider.contentType(),
          "X-Request-Id": requestId,
        },
      });
    } catch (error) {
      console.warn("TTS synthesis failed, returning text:", error);
    }
  }

  const result: ReplyResult = {
    request_id: requestId,
    text: reply.text,
    metadata: reply.metadata,
  };

  return successResponse(result);
}
