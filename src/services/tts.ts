import type { TTSProvider } from "../types";
import { ServiceError } from "../errors";

export class PlaceholderTTSProvider implements TTSProvider {
  async synthesize(_text: string): Promise<ArrayBuffer> {
    throw new ServiceError("TTS", "TTS not configured - implement a TTSProvider");
  }

  contentType(): string {
    return "audio/wav";
  }
}

export class MockTTSProvider implements TTSProvider {
  async synthesize(text: string): Promise<ArrayBuffer> {
    const header = new Uint8Array([
      0x52, 0x49, 0x46, 0x46,
      0x24, 0x00, 0x00, 0x00,
      0x57, 0x41, 0x56, 0x45,
      0x66, 0x6d, 0x74, 0x20,
      0x10, 0x00, 0x00, 0x00,
      0x01, 0x00,
      0x01, 0x00,
      0x80, 0x3e, 0x00, 0x00,
      0x00, 0x7d, 0x00, 0x00,
      0x02, 0x00,
      0x10, 0x00,
      0x64, 0x61, 0x74, 0x61,
      0x00, 0x00, 0x00, 0x00,
    ]);

    console.log(`Mock TTS would synthesize: "${text.substring(0, 50)}..."`);
    return header.buffer;
  }

  contentType(): string {
    return "audio/wav";
  }
}

export function createTTSProvider(): TTSProvider {
  console.warn("Using placeholder TTS provider - implement a real TTSProvider for audio output");
  return new PlaceholderTTSProvider();
}
