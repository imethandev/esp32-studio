import { useEffect, useState } from "react";
import { DEFAULT_MODEL, MODELS, isModelId, type ModelId } from "@/ai/models";
import { createStore, useStore } from "./store";

/**
 * Bring-your-own-key settings. The key lives only in this browser and goes only to Google's Gemini
 * API, so whoever hosts the app never pays for (or sees) anyone's chat.
 */
type AiSettings = {
  apiKey: string;
  /** null = the default model (or the server's GEMINI_MODEL when using the server's key). */
  model: ModelId | null;
};

const isSettings = (v: unknown): v is AiSettings =>
  !!v && typeof (v as AiSettings).apiKey === "string" && ((v as AiSettings).model === null || isModelId((v as AiSettings).model));

export const aiSettings = createStore<AiSettings>("breadboard-studio/ai-settings", { apiKey: "", model: null }, isSettings);

export const useAiSettings = () => useStore(aiSettings);

export const updateAiSettings = (change: Partial<AiSettings>) => aiSettings.set((s) => ({ ...s, ...change }));

export const modelLabel = (id: string) => MODELS.find((m) => m.id === id)?.label ?? id;

/** Whether the dev server has a key of its own. A static build has no server, which reads as "no". */
type ServerChat = { serverKey: boolean; model: string };

let serverChat: Promise<ServerChat> | undefined;
const fetchServerChat = () =>
  (serverChat ??= fetch("/api/chat-status")
    .then((r) => (r.ok ? r.json() : null))
    .then((v: Partial<ServerChat> | null) => ({ serverKey: v?.serverKey === true, model: typeof v?.model === "string" ? v.model : DEFAULT_MODEL }))
    .catch(() => ({ serverKey: false, model: DEFAULT_MODEL })));

/** Where chat messages go right now, for the status line and Settings. undefined while checking. */
export function useChatRoute() {
  const { apiKey, model } = useAiSettings();
  const [server, setServer] = useState<ServerChat>();
  useEffect(() => {
    let live = true;
    void fetchServerChat().then((s) => live && setServer(s));
    return () => {
      live = false;
    };
  }, []);

  if (apiKey) return { via: "browser" as const, model: model ?? DEFAULT_MODEL };
  if (!server) return undefined;
  return server.serverKey ? { via: "server" as const, model: model ?? server.model } : { via: "none" as const, model: model ?? DEFAULT_MODEL };
}
