import type { Env } from "./types";
import { errorResponse, NotFoundError } from "./errors";
import { corsHeaders } from "./utils";
import { handleVoiceUpload } from "./routes/voice";
import { handleTextRequest } from "./routes/text";
import { handleReplyCallback, handleGetReply } from "./routes/reply";

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname;

      if (path === "/" || path === "/health") {
        return new Response(
          JSON.stringify({
            success: true,
            data: { service: "grokbot-webhook-bridge", status: "healthy" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (path === "/v1/voice" && request.method === "POST") {
        return await handleVoiceUpload(request, env);
      }

      if (path === "/v1/text" && request.method === "POST") {
        return await handleTextRequest(request, env);
      }

      const replyMatch = path.match(/^\/v1\/reply\/([a-z0-9_]+)$/);
      if (replyMatch) {
        const requestId = replyMatch[1];

        if (request.method === "POST") {
          return await handleReplyCallback(request, env, requestId);
        }

        if (request.method === "GET") {
          return await handleGetReply(request, env, requestId);
        }

        return new Response(null, {
          status: 405,
          headers: { Allow: "GET, POST, OPTIONS" },
        });
      }

      throw new NotFoundError("Endpoint", path);
    } catch (error) {
      const response = errorResponse(error);
      const headers = new Headers(response.headers);
      Object.entries(corsHeaders()).forEach(([key, value]) => {
        headers.set(key, value);
      });
      return new Response(response.body, {
        status: response.status,
        headers,
      });
    }
  },
};

export type { Env } from "./types";
