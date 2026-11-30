import { useChat } from "@ai-sdk/react";
import type { ChatOnFinishCallback, UIMessage } from "ai";
import { chatTransport } from "@/ai/transport";

type Options = {
  /** One conversation per id: "guide", or a project id. */
  id: string;
  /** Sent with every request so the server knows what the chat is about. */
  body: Record<string, unknown>;
  messages?: UIMessage[];
  onFinish?: ChatOnFinishCallback<UIMessage>;
  onClear?: () => void;
};

/** useChat plus the page-level actions ChatSidebar needs, all carrying the page's context. */
export function usePageChat({ id, body, messages, onFinish, onClear }: Options) {
  const chat = useChat({ id, transport: chatTransport, messages, onFinish });
  return {
    chat,
    send: (text: string) => void chat.sendMessage({ text }, { body }),
    retry: () => void chat.regenerate({ body }),
    newChat: () => {
      void chat.stop();
      chat.setMessages([]);
      chat.clearError();
      onClear?.();
    },
  };
}
