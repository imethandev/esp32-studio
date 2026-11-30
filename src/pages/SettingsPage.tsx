import { useState, type ReactNode } from "react";
import { CheckCircle2Icon, EyeIcon, EyeOffIcon, ExternalLinkIcon, Loader2Icon, ShieldCheckIcon, TriangleAlertIcon } from "lucide-react";
import { Header } from "@/components/Header";
import { SectionTitle } from "@/components/SectionTitle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_MODEL, MODELS, isModelId } from "@/ai/models";
import { modelLabel, updateAiSettings, useAiSettings, useChatRoute } from "@/lib/aiSettings";

const AI_STUDIO = "https://aistudio.google.com/apikey";

type Check = { state: "idle" } | { state: "checking" } | { state: "ok"; text: string } | { state: "error"; text: string };

/** Asks Google whether a key can use a model. The key goes in a header, never the URL. */
async function checkKey(apiKey: string, model: string): Promise<Check> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}`, { headers: { "x-goog-api-key": apiKey } });
    if (res.ok) return { state: "ok", text: `Key works. ${modelLabel(model)} is available.` };
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { state: "error", text: body?.error?.message ?? `Google answered ${res.status}.` };
  } catch {
    return { state: "error", text: "Couldn’t reach Google. Check your connection and try again." };
  }
}

/** Bring-your-own-key settings: each person's chat runs on their own Gemini key, kept in this browser. */
export function SettingsPage() {
  const { apiKey, model } = useAiSettings();
  const route = useChatRoute();
  const [draft, setDraft] = useState("");
  const [show, setShow] = useState(false);
  const [check, setCheck] = useState<Check>({ state: "idle" });

  const typed = draft.trim();
  const keyToTest = typed || apiKey;
  const modelToTest = model ?? DEFAULT_MODEL;
  // "Default" follows the server's GEMINI_MODEL when chat runs on the server's key.
  const defaultModel = route?.via === "server" && !model ? route.model : DEFAULT_MODEL;

  const save = () => {
    if (!typed) return;
    updateAiSettings({ apiKey: typed });
    setDraft("");
    setShow(false);
  };
  const test = async () => {
    setCheck({ state: "checking" });
    setCheck(await checkKey(keyToTest, modelToTest));
  };

  return (
    <>
      <Header eyebrow="Workspace" />
      <main className="wrap flex max-w-2xl flex-col gap-4 py-6">
        <SectionTitle as="h1" className="mb-0">AI settings</SectionTitle>
        <p className="max-w-prose text-muted-foreground">
          The chat runs on Google Gemini with your own API key, so you pay Google directly (there’s a free tier) and nobody
          else’s account is involved.
        </p>

        <Card>
          <CardHeader>
            <CardTitle>Gemini API key</CardTitle>
            <CardDescription>
              Create one in{" "}
              <a href={AI_STUDIO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-4 hover:underline">
                Google AI Studio <ExternalLinkIcon className="size-3" />
              </a>
              , then paste it here.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <KeyState apiKey={apiKey} route={route?.via} />

            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <Label htmlFor="gemini-key">{apiKey ? "Replace key" : "API key"}</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="gemini-key"
                    type={show ? "text" : "password"}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setCheck({ state: "idle" });
                    }}
                    placeholder="AIza…"
                    autoComplete="off"
                    spellCheck={false}
                    data-1p-ignore
                    data-lpignore="true"
                    className="pr-9 font-mono"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide key" : "Show key"}
                    title={show ? "Hide key" : "Show key"}
                  >
                    {show ? <EyeOffIcon /> : <EyeIcon />}
                  </Button>
                </div>
                <Button type="submit" disabled={!typed}>Save key</Button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => void test()} disabled={!keyToTest || check.state === "checking"}>
                {check.state === "checking" && <Loader2Icon className="animate-spin" />}
                {typed ? "Test this key" : apiKey ? "Test saved key" : "Test key"}
              </Button>
              {apiKey && (
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    updateAiSettings({ apiKey: "" });
                    setCheck({ state: "idle" });
                  }}
                >
                  Remove key
                </Button>
              )}
            </div>
            {check.state === "ok" && <Note tone="ok">{check.text}</Note>}
            {check.state === "error" && <Note tone="error">{check.text}</Note>}

            <div className="flex gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
              <p>
                Your key is saved only in this browser and sent only to Google (generativelanguage.googleapis.com), never to
                this app’s server. Anyone using this browser profile could read it, so remove it on shared computers.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Model</CardTitle>
            <CardDescription>Used for every chat in this browser.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Label htmlFor="gemini-model" className="sr-only">Model</Label>
            <Select
              value={model ?? "default"}
              onValueChange={(v) => {
                updateAiSettings({ model: isModelId(v) ? v : null });
                setCheck({ state: "idle" });
              }}
            >
              <SelectTrigger id="gemini-model" className="w-full sm:w-80"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default ({modelLabel(defaultModel)})</SelectItem>
                {MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{MODELS.find((m) => m.id === (model ?? defaultModel))?.note}</p>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">
          Running your own copy? Set <code>GOOGLE_GENERATIVE_AI_API_KEY</code> in <code>.env.local</code> and the dev server
          answers for anyone who hasn’t added a key. A key saved here always takes priority.
        </p>
      </main>
    </>
  );
}

function KeyState({ apiKey, route }: { apiKey: string; route?: "browser" | "server" | "none" }) {
  if (apiKey) {
    return <Note tone="ok">Saved in this browser: <span className="font-mono">••••{apiKey.slice(-4)}</span>. Chat uses this key.</Note>;
  }
  if (route === "server") return <Note tone="info">No key saved. Chat is using the dev server’s key for now.</Note>;
  if (route === "none") return <Note tone="error">No key saved. Add one to use the chat.</Note>;
  return null;
}

function Note({ tone, children }: { tone: "ok" | "error" | "info"; children: ReactNode }) {
  const Icon = tone === "error" ? TriangleAlertIcon : CheckCircle2Icon;
  return (
    <p role={tone === "error" ? "alert" : "status"} className="flex items-start gap-2 text-sm">
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone === "ok" ? "text-primary" : tone === "error" ? "text-destructive" : "text-muted-foreground"}`} />
      <span>{children}</span>
    </p>
  );
}
