import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.toml" },
        miniflare: {
          bindings: {
            DEVICE_TOKENS: "test-token-abc123:device-001,test-token-xyz789:device-002",
            ROUTINE_KEY: "",
            ROUTINE_URL: "",
            REPLY_AUTH_TOKEN: "test-reply-auth-token",
            MAX_AUDIO_SIZE_BYTES: "10485760",
            MAX_TEXT_LENGTH: "10000",
            REPLY_TTL_SECONDS: "3600",
            LONG_POLL_TIMEOUT_MS: "30000",
          },
          kvNamespaces: ["REPLY_STORE"],
        },
      },
    },
    include: ["test/**/*.test.ts"],
    globals: true,
  },
});
