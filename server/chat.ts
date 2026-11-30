import { createUIMessageStreamResponse, type UIMessage } from "ai";
import { geminiModel, streamChat, type ChatBody } from "../src/ai/chat";
import { DEFAULT_MODEL, isModelId } from "../src/ai/models";

/**
 * Handler for POST /api/chat: the fallback when the browser has no Gemini key of its own. Uses the
 * server's key from .env.local. Errors come back as plain text, which useChat shows as the error.
 */
export function createChatHandler({ apiKey, model }: { apiKey?: string; model?: string }) {
  return async (req: Request): Promise<Response> => {
    if (!apiKey) {
      return new Response(
        "No Gemini key yet. Add your own on the API Key page (it stays in your browser), or set GOOGLE_GENERATIVE_AI_API_KEY in .env.local and restart the dev server.",
        { status: 401 },
      );
    }
    const { messages, ...body } = (await req.json()) as ChatBody & { messages: UIMessage[] };
    // A model picked on the API Key page wins, then GEMINI_MODEL, then the default.
    const modelId = isModelId(body.model) ? body.model : model || DEFAULT_MODEL;
    try {
      return createUIMessageStreamResponse({ stream: await streamChat(geminiModel(apiKey, modelId), messages, body, req.signal) });
    } catch (error) {
      return new Response(error instanceof Error ? error.message : "Something went wrong.", { status: 400 });
    }
  };
}
