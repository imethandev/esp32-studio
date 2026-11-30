/** Gemini models people can pick, best first. Used when GEMINI_MODEL / the Settings choice is unset. */
export const MODELS = [
  { id: "gemini-4-argon", label: "Gemini 4 Argon", note: "Best board layouts. About 2.7× the price of Flash." },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", note: "Faster and cheaper. Fine for questions and small boards." },
  { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (preview)", note: "Previous-generation Pro model." },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];

export const DEFAULT_MODEL: ModelId = "gemini-4-argon";

export const isModelId = (v: unknown): v is ModelId => MODELS.some((m) => m.id === v);
