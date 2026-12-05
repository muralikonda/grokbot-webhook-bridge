export interface Env {
  // KV namespace for storing replies
  REPLY_STORE: KVNamespace;

  // Workers AI binding (optional, for Whisper STT)
  AI?: Ai;

  // Secrets
  DEVICE_TOKENS: string;
  ROUTINE_KEY: string;
  ROUTINE_URL: string;
  REPLY_AUTH_TOKEN: string;

  // Configuration variables
  MAX_AUDIO_SIZE_BYTES: string;
  MAX_TEXT_LENGTH: string;
  REPLY_TTL_SECONDS: string;
  LONG_POLL_TIMEOUT_MS: string;
}

export interface DeviceTokenMap {
  [token: string]: string;
}

export interface WebhookPayload {
  device_id: string;
  transcript: string;
  request_id: string;
  reply_url: string;
}

export interface ReplyPayload {
  text: string;
  metadata?: Record<string, unknown>;
}

export interface StoredReply {
  text: string;
  metadata?: Record<string, unknown>;
  created_at: number;
  device_id: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface VoiceRequestResult {
  request_id: string;
  transcript: string;
  status: "pending" | "submitted";
}

export interface ReplyResult {
  request_id: string;
  text: string;
  metadata?: Record<string, unknown>;
  audio_url?: string;
}

export interface TextRequestResult {
  request_id: string;
  status: "pending" | "submitted";
}

export interface STTProvider {
  transcribe(audio: ArrayBuffer, format: AudioFormat): Promise<string>;
}

export interface TTSProvider {
  synthesize(text: string): Promise<ArrayBuffer>;
  contentType(): string;
}

export type AudioFormat = "wav" | "opus" | "unknown";

export interface RateLimitResult {
  allowed: boolean;
  remaining?: number;
  reset_at?: number;
}
