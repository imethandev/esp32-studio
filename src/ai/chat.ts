import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import { convertToModelMessages, stepCountIs, streamText, toUIMessageStream, type LanguageModel, type UIMessage } from "ai";
import { isSizeKey } from "../data/board";
import { buildSpec } from "../data/spec";
import { projectInstructions, projectSchema, projectTools } from "./design";

/**
 * The chat itself, shared by the dev server's /api/chat route and the browser (when someone uses
 * their own Gemini key, the browser runs this directly and talks to Google; see transport.ts).
 */

const GUIDE_INSTRUCTIONS = `You are the build assistant inside an ESP32 breadboard wiring guide.
Answer questions about this specific build, using the layout spec below as the source of truth for hole positions, pins, parts and code.
- When you mention a connection, give the exact holes (like "j12") and the ESP32 pin, and the P/W number from the table when there is one.
- If the user's hardware or question goes beyond the spec, say so, then give general ESP32 and electronics guidance.
- The ESP32 runs at 3.3 V. Never suggest connecting 5 V (VIN) to a GPIO pin.
- Keep answers short and practical. Use short lists for steps.`;

/** Extra fields each chat request carries: the starter guide sends its board size, a project its parts and layout. */
export type ChatBody = { mode?: "guide" | "project"; sizeKey?: unknown; project?: unknown; model?: unknown };

export const geminiModel = (apiKey: string, modelId: string): LanguageModel => createGoogleGenerativeAI({ apiKey })(modelId);

/** Streams a reply as UI message chunks. Throws on a malformed project, which callers show as the error. */
export async function streamChat(model: LanguageModel, messages: UIMessage[], body: ChatBody, abortSignal?: AbortSignal) {
  let result;
  if (body.mode === "project") {
    const parsed = projectSchema.safeParse(body.project);
    if (!parsed.success) throw new Error("The project details sent with the message were malformed.");
    const project = parsed.data;
    const tools = projectTools(project);
    result = streamText({
      model,
      instructions: projectInstructions(project),
      messages: await convertToModelMessages(messages, { tools }),
      tools,
      // Room to design, fix whatever validation finds, update the code, and then explain.
      stopWhen: stepCountIs(8),
      // Thought summaries stream to the chat so a long design shows progress instead of silence.
      providerOptions: { google: { thinkingConfig: { includeThoughts: true } } satisfies GoogleLanguageModelOptions },
      abortSignal,
    });
  } else {
    result = streamText({
      model,
      instructions: `${GUIDE_INSTRUCTIONS}\n\n${buildSpec(isSizeKey(body.sizeKey) ? body.sizeKey : "half")}`,
      messages: await convertToModelMessages(messages),
      abortSignal,
    });
  }

  return toUIMessageStream({
    stream: result.stream,
    // Pass the provider's reason through (bad key, quota, unknown model…); people need it to fix their setup.
    onError: (error) => {
      console.error("[chat]", error);
      return error instanceof Error ? error.message : "Something went wrong.";
    },
  });
}
