# GrokBot Webhook Bridge

A serverless bridge that turns voice memos from small devices into Grok Bot webhook routine runs and returns replies to the devices.

Built as a Cloudflare Worker in TypeScript, this bridge enables IoT devices, wearables, and embedded systems to interact with Grok Bot using voice or text input.

## Features

- **Voice Input**: Upload audio (16 kHz PCM WAV or Opus) for speech-to-text transcription
- **Text Input**: Send text directly for text-only devices
- **Pluggable STT**: Workers AI Whisper by default, with a pluggable interface for custom providers
- **Pluggable TTS**: Extensible text-to-speech interface for audio replies
- **Webhook Integration**: Forwards transcripts to configurable Grok Bot webhook routines
- **Reply System**: Webhook callback + polling endpoints for async reply handling
- **Device Authentication**: Per-device bearer tokens for secure access
- **Rate Limiting**: Built-in rate limiting to prevent abuse
- **Structured Errors**: Consistent JSON error responses with error codes

## Architecture

```mermaid
sequenceDiagram
    participant Device
    participant Bridge as GrokBot Bridge<br/>(Cloudflare Worker)
    participant STT as Workers AI<br/>(Whisper)
    participant Routine as Grok Bot<br/>Webhook Routine
    participant KV as Cloudflare KV

    Device->>Bridge: POST /v1/voice<br/>Authorization: Bearer <device_token><br/>[audio data]
    Bridge->>STT: Transcribe audio
    STT-->>Bridge: Transcript text
    Bridge->>Routine: POST webhook<br/>Authorization: Bearer <routine_key><br/>{device_id, transcript, request_id, reply_url}
    Bridge-->>Device: 202 Accepted<br/>{request_id, transcript, status: "submitted"}

    Note over Routine: Process request<br/>Generate reply

    Routine->>Bridge: POST /v1/reply/:request_id<br/>Authorization: Bearer <reply_token><br/>{text: "reply content"}
    Bridge->>KV: Store reply
    Bridge-->>Routine: 201 Created

    Device->>Bridge: GET /v1/reply/:request_id
    Bridge->>KV: Fetch reply
    KV-->>Bridge: Reply data
    Bridge-->>Device: 200 OK<br/>{text: "reply content"}
```

## API Reference

### Authentication

All device endpoints require a bearer token in the `Authorization` header:

```
Authorization: Bearer <device_token>
```

Device tokens are configured as comma-separated `token:device_id` pairs in the `DEVICE_TOKENS` secret.

### Endpoints

#### `POST /v1/voice`

Upload audio for transcription and processing.

**Request:**
- `Content-Type`: `audio/wav` or `audio/opus`
- `Authorization`: `Bearer <device_token>`
- Body: Raw audio data (max 10MB)

**Response (202 Accepted):**
```json
{
  "success": true,
  "data": {
    "request_id": "req_m1abc_xyz123",
    "transcript": "What's the weather today?",
    "status": "submitted"
  }
}
```

#### `POST /v1/text`

Send text directly (for text-only devices).

**Request:**
```json
{
  "text": "What's the weather today?"
}
```

**Response (202 Accepted):**
```json
{
  "success": true,
  "data": {
    "request_id": "req_m1abc_xyz123",
    "status": "submitted"
  }
}
```

#### `POST /v1/reply/:request_id`

Webhook callback endpoint for Grok Bot routines to post replies.

**Request:**
- `Authorization`: `Bearer <reply_auth_token>`
```json
{
  "text": "It's sunny and 72°F today!",
  "metadata": { "confidence": 0.95 }
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "request_id": "req_m1abc_xyz123",
    "status": "stored"
  }
}
```

#### `GET /v1/reply/:request_id`

Poll for a reply. Supports long-polling with `?wait=true`.

**Query Parameters:**
- `wait=true`: Long-poll for up to 30 seconds
- `format=audio`: Return TTS audio instead of JSON (requires TTS provider)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "request_id": "req_m1abc_xyz123",
    "text": "It's sunny and 72°F today!",
    "metadata": { "confidence": 0.95 }
  }
}
```

#### `GET /health`

Health check endpoint.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "service": "grokbot-webhook-bridge",
    "status": "healthy"
  }
}
```

### Error Responses

All errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details": { "additional": "context" }
  }
}
```

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `AUTHENTICATION_REQUIRED` | 401 | Missing bearer token |
| `UNAUTHORIZED` | 403 | Invalid token |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Invalid request data |
| `PAYLOAD_TOO_LARGE` | 413 | Audio exceeds size limit |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Invalid audio format |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `SERVICE_ERROR` | 502 | Upstream service failure |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

## Deployment

### Prerequisites

- Node.js 20+
- Cloudflare account with Workers enabled
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/)

### Setup

1. **Clone and install:**
   ```bash
   git clone https://github.com/muralikonda/grokbot-webhook-bridge.git
   cd grokbot-webhook-bridge
   npm install
   ```

2. **Create KV namespace:**
   ```bash
   wrangler kv:namespace create REPLY_STORE
   # Copy the ID into wrangler.toml
   ```

3. **Configure wrangler.toml:**
   ```toml
   [[kv_namespaces]]
   binding = "REPLY_STORE"
   id = "your-namespace-id"
   
   [ai]
   binding = "AI"
   ```

4. **Set secrets:**
   ```bash
   # Device tokens (format: token1:device1,token2:device2)
   wrangler secret put DEVICE_TOKENS
   
   # Grok Bot webhook routine authentication
   wrangler secret put ROUTINE_KEY
   wrangler secret put ROUTINE_URL
   
   # Token for webhook replies
   wrangler secret put REPLY_AUTH_TOKEN
   ```

5. **Deploy:**
   ```bash
   npm run deploy
   ```

### Local Development

```bash
# Start local dev server
npm run dev

# Run tests
npm test

# Type check
npm run typecheck

# Lint
npm run lint
```

## Usage Examples

### Using curl

**Send voice memo:**
```bash
curl -X POST https://your-worker.workers.dev/v1/voice \
  -H "Authorization: Bearer your-device-token" \
  -H "Content-Type: audio/wav" \
  --data-binary @memo.wav
```

**Send text:**
```bash
curl -X POST https://your-worker.workers.dev/v1/text \
  -H "Authorization: Bearer your-device-token" \
  -H "Content-Type: application/json" \
  -d '{"text": "What time is it?"}'
```

**Poll for reply:**
```bash
curl https://your-worker.workers.dev/v1/reply/req_abc123
```

**Long-poll for reply:**
```bash
curl https://your-worker.workers.dev/v1/reply/req_abc123?wait=true
```

### Using the CLI Client

A convenient CLI client is included for testing:

```bash
# Set environment variables
export BRIDGE_URL=https://your-worker.workers.dev
export DEVICE_TOKEN=your-device-token

# Check health
./scripts/cli-client.sh health

# Send text
./scripts/cli-client.sh text "Hello, Grok!"

# Send voice memo
./scripts/cli-client.sh voice memo.wav

# Poll for reply
./scripts/cli-client.sh poll req_abc123

# Long-poll (wait up to 30s)
./scripts/cli-client.sh wait req_abc123
```

## Webhook Payload

When your device sends a voice or text request, the bridge forwards it to your configured Grok Bot webhook routine:

**Request to routine:**
```
POST <ROUTINE_URL>
Authorization: Bearer <ROUTINE_KEY>
Content-Type: application/json

{
  "device_id": "device-001",
  "transcript": "What's the weather today?",
  "request_id": "req_m1abc_xyz123",
  "reply_url": "https://your-worker.workers.dev/v1/reply/req_m1abc_xyz123"
}
```

The routine should process the request and POST the reply to `reply_url`:

```
POST <reply_url>
Authorization: Bearer <REPLY_AUTH_TOKEN>
Content-Type: application/json

{
  "text": "It's sunny and 72°F!",
  "metadata": { "source": "weather-api" }
}
```

## Extending

### Custom STT Provider

Implement the `STTProvider` interface:

```typescript
import type { STTProvider, AudioFormat } from "./types";

class MySTTProvider implements STTProvider {
  async transcribe(audio: ArrayBuffer, format: AudioFormat): Promise<string> {
    // Your implementation
    return "transcribed text";
  }
}
```

### Custom TTS Provider

Implement the `TTSProvider` interface:

```typescript
import type { TTSProvider } from "./types";

class MyTTSProvider implements TTSProvider {
  async synthesize(text: string): Promise<ArrayBuffer> {
    // Your implementation
    return audioBuffer;
  }
  
  contentType(): string {
    return "audio/wav";
  }
}
```

## Related Projects

- **[muralikonda/grok-pocket](https://github.com/muralikonda/grok-pocket)** - Companion firmware for pocket-sized voice assistant devices that communicate with this bridge

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.
