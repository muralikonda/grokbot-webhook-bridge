import type { AudioFormat, Env, STTProvider } from "../types";
import { ServiceError, UnsupportedMediaError } from "../errors";

export class WorkersAIWhisperProvider implements STTProvider {
  constructor(private ai: Ai) {}

  async transcribe(audio: ArrayBuffer, format: AudioFormat): Promise<string> {
    if (format === "unknown") {
      throw new UnsupportedMediaError("unknown", ["audio/wav", "audio/opus"]);
    }

    try {
      const result = await this.ai.run("@cf/openai/whisper", {
        audio: [...new Uint8Array(audio)],
      });

      if (!result || typeof result.text !== "string") {
        throw new ServiceError("STT", "Invalid response from Whisper model");
      }

      return result.text.trim();
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      const message = error instanceof Error ? error.message : "Unknown STT error";
      throw new ServiceError("STT", message);
    }
  }
}

export class MockSTTProvider implements STTProvider {
  constructor(private mockTranscript: string = "This is a mock transcription.") {}

  async transcribe(_audio: ArrayBuffer, format: AudioFormat): Promise<string> {
    if (format === "unknown") {
      throw new UnsupportedMediaError("unknown", ["audio/wav", "audio/opus"]);
    }
    return this.mockTranscript;
  }
}

export function createSTTProvider(env: Env): STTProvider {
  if (env.AI) {
    return new WorkersAIWhisperProvider(env.AI);
  }
  console.warn("Workers AI not configured, using mock STT provider");
  return new MockSTTProvider();
}
