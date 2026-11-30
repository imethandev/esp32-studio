import { DefaultChatTransport, type ChatTransport, type UIMessage } from "ai";
import { aiSettings } from "@/lib/aiSettings";
import type { ChatBody } from "./chat";
import { DEFAULT_MODEL } from "./models";

type SendOptions = Parameters<ChatTransport<UIMessage>["sendMessages"]>[0];

/**
 * Picks where each message goes. With a Gemini key saved on the API Key page, the browser runs the chat
 * itself and talks straight to Google on the person's own key. Without one, it falls back to the
 * dev server's /api/chat, which uses the server's key if it has one.
 */
class BreadboardTransport implements ChatTransport<UIMessage> {
  private server = new DefaultChatTransport({ api: "/api/chat" });

  async sendMessages(options: SendOptions) {
    const { apiKey, model } = aiSettings.get();
    const body = { ...(options.body as ChatBody | undefined), ...(model ? { model } : {}) };
    if (!apiKey) return this.server.sendMessages({ ...options, body });
    // Loaded on first use, so people chatting through the server don't download the Gemini client.
    const { geminiModel, streamChat } = await import("./chat");
    return streamChat(geminiModel(apiKey, model ?? DEFAULT_MODEL), options.messages, body, options.abortSignal);
  }

  async reconnectToStream() {
    return null; // nothing to reconnect to: replies aren't kept anywhere between requests
  }
}

export const chatTransport = new BreadboardTransport();
