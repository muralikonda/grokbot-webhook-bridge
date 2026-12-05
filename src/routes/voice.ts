import type { Env, VoiceRequestResult } from "../types";
import { PayloadTooLargeError, ValidationError } from "../errors";
import { successResponse } from "../errors";
import { authenticateDevice } from "../middleware/auth";
import { checkRateLimit } from "../middleware/rate-limit";
import { createSTTProvider } from "../services/stt";
import { createWebhookClient } from "../services/webhook";
import {
  generateRequestId,
  detectAudioFormat,
  buildReplyUrl,
  getEnvNumber,
} from "../utils";

export async function handleVoiceUpload(request: Request, env: Env): Promise<Response> {
  const { deviceId } = authenticateDevice(request, env);

  await checkRateLimit(deviceId);

  const maxSize = getEnvNumber(env as unknown as Record<string, string>, "MAX_AUDIO_SIZE_BYTES", 10 * 1024 * 1024);
  const contentLength = parseInt(request.headers.get("Content-Length") || "0", 10);

  if (contentLength > maxSize) {
    throw new PayloadTooLargeError(maxSize, contentLength);
  }

  const audioBuffer = await request.arrayBuffer();

  if (audioBuffer.byteLength === 0) {
    throw new ValidationError("Audio data is empty");
  }

  if (audioBuffer.byteLength > maxSize) {
    throw new PayloadTooLargeError(maxSize, audioBuffer.byteLength);
  }

  const contentType = request.headers.get("Content-Type");
  const format = detectAudioFormat(contentType, audioBuffer);

  const sttProvider = createSTTProvider(env);
  const transcript = await sttProvider.transcribe(audioBuffer, format);

  if (!transcript.trim()) {
    throw new ValidationError("Could not transcribe audio - no speech detected");
  }

  const requestId = generateRequestId();
  const replyUrl = buildReplyUrl(request, requestId);

  const webhookClient = createWebhookClient(env);
  await webhookClient.sendToRoutine({
    device_id: deviceId,
    transcript,
    request_id: requestId,
    reply_url: replyUrl,
  });

  const result: VoiceRequestResult = {
    request_id: requestId,
    transcript,
    status: "submitted",
  };

  return successResponse(result, 202);
}
