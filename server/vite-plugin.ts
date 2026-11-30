import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv, type Connect, type Plugin } from "vite";
import { DEFAULT_MODEL } from "../src/ai/models.ts";

type Handler = (req: Request) => Promise<Response>;
type ChatModule = typeof import("./chat");

/**
 * Serves POST /api/chat from the Vite dev server: the chat for people who haven't added their own
 * Gemini key on the API Key page. The server's key comes from .env.local (or the shell) and never reaches
 * the browser: it has no VITE_ prefix. Without one, the route asks people to add their own key.
 */
export function chatApi(): Plugin {
  return {
    name: "chat-api",
    configureServer(server) {
      const { mode, envDir, root } = server.config;
      const env = loadEnv(mode, envDir || root, "");
      const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY || env.GEMINI_API_KEY;
      server.config.logger.info(
        `  chat: ${apiKey ? `server key, ${env.GEMINI_MODEL || DEFAULT_MODEL}` : "no server key; people add their own on the API Key page"}`,
      );

      // Lets the chat panel and Settings say whose key a message will use. Never includes the key.
      server.middlewares.use("/api/chat-status", (_req, res) => {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ serverKey: !!apiKey, model: env.GEMINI_MODEL || DEFAULT_MODEL }));
      });

      server.middlewares.use(
        chatMiddleware(async (req) => {
          // Loaded through Vite, so edits to the route or the board data apply without a restart.
          const { createChatHandler } = (await server.ssrLoadModule("/server/chat.ts")) as ChatModule;
          return createChatHandler({ apiKey, model: env.GEMINI_MODEL })(req);
        }),
      );
    },
  };
}

/** Adapts a fetch-style handler to Node's req/res, streaming the response body through. */
function chatMiddleware(handle: Handler): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.url !== "/api/chat") return next();
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.end();
      return;
    }

    // Stop generating if the browser goes away (Stop button, closed tab).
    const abort = new AbortController();
    res.on("close", () => abort.abort());

    try {
      const response = await handle(
        new Request("http://localhost/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: await readBody(req),
          signal: abort.signal,
        }),
      );
      await pipe(response, res);
    } catch (err) {
      if (abort.signal.aborted) return; // client left mid-stream; nothing to report
      next(err);
    }
  };
}

async function pipe(response: Response, res: ServerResponse) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  if (response.body) {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done || res.destroyed) break;
      res.write(value);
    }
  }
  res.end();
}

export function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => (body += chunk));
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}
