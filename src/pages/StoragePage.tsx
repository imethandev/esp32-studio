import { useState, type ReactNode } from "react";
import { FolderCheckIcon, FolderOpenIcon, HardDriveIcon, Loader2Icon, RotateCcwIcon, TriangleAlertIcon } from "lucide-react";
import { Header } from "@/components/Header";
import { SectionTitle } from "@/components/SectionTitle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  canChooseFolder,
  chooseFolder,
  reconnectFolder,
  stopUsingFolder,
  useDefaultFolder,
  useFolderStatus,
  type FolderStatus,
} from "@/lib/folderSync";

const code = "rounded bg-muted px-1 font-mono text-xs";

/** Turns a folder-picker failure into advice; a cancelled picker isn't an error. */
function problem(e: unknown): string | null {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "AbortError") return null;
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "The browser won’t let the app use that folder (it blocks system folders and a few top-level ones). Pick or create a folder inside Documents instead.";
  }
  return e instanceof Error ? e.message : "Couldn’t use that folder.";
}

/** Where projects are copied outside the browser: the dev server's studio-data/ folder, or one the person picks. */
export function StoragePage() {
  const status = useFolderStatus();
  const def = useDefaultFolder();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<void>) => async () => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  };

  const usingDefault = status.state === "on" && status.kind === "server";
  const chosen =
    status.state === "needs-permission" ? status.name
    : (status.state === "on" || status.state === "error") && status.kind === "folder" ? status.name
    : null;

  return (
    <>
      <Header eyebrow="Workspace" />
      <main className="wrap flex max-w-2xl flex-col gap-4 py-6">
        <SectionTitle as="h1" className="mb-0">Local Storage</SectionTitle>
        <p className="max-w-prose text-muted-foreground">
          Projects are always kept in this browser. A copy also goes to a folder on your computer, so clearing the browser’s
          data doesn’t lose them. Keep the default, or choose a folder anywhere, like Documents or a synced drive.
        </p>

        <Card>
          <CardHeader>
            <CardTitle>Save folder</CardTitle>
            <CardDescription>Every change is copied there within a moment.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Summary status={status} />

            <ul className="divide-y rounded-lg border">
              <Location
                icon={<HardDriveIcon />}
                title="Default folder"
                badge={usingDefault ? "In use" : undefined}
                detail={
                  def === undefined ? "Checking…"
                  : def ? (
                    <>
                      <code className={code}>{def.name}/</code> in the app’s folder, kept by the dev server while you run{" "}
                      <code className={code}>npm run dev</code>. It’s git-ignored, so it stays out of the repo.
                      <span className="mt-1 block font-mono text-xs break-all">{def.path}</span>
                    </>
                  ) : (
                    "Not available here: the dev server isn’t running (this is a static build)."
                  )
                }
              />
              <Location
                icon={<FolderOpenIcon />}
                title="Your folder"
                badge={status.state === "needs-permission" ? "Needs permission" : chosen ? "In use" : undefined}
                detail={
                  chosen ? (
                    <>“{chosen}”, chosen in the browser. Browsers only share a folder’s name with web pages, not its full path.</>
                  ) : canChooseFolder ? (
                    "None chosen. Pick any folder outside the app, for example one in Documents or a synced drive."
                  ) : (
                    "This browser can’t open a folder picker. Use Chrome, Edge or Arc to choose a folder."
                  )
                }
              />
            </ul>

            <div className="flex flex-wrap gap-2">
              {status.state === "needs-permission" && (
                <Button onClick={run(reconnectFolder)} disabled={busy}><RotateCcwIcon />Reconnect “{status.name}”</Button>
              )}
              {canChooseFolder && (
                <Button variant={status.state === "needs-permission" ? "outline" : "default"} onClick={run(chooseFolder)} disabled={busy}>
                  {busy ? <Loader2Icon className="animate-spin" /> : <FolderOpenIcon />}
                  {chosen ? "Choose another folder…" : "Choose folder…"}
                </Button>
              )}
              {chosen && (
                <Button variant="ghost" onClick={run(stopUsingFolder)} disabled={busy}>
                  {def ? "Use the default folder" : "Stop using this folder"}
                </Button>
              )}
            </div>
            {error && (
              <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>What’s in the folder</CardTitle>
            <CardDescription>Plain JSON files you can open, back up or copy to another computer.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-sm">
              <li><code className={code}>projects/&lt;id&gt;.json</code>: one file per project, with its parts, layout, chat, code versions and notes.</li>
              <li><code className={code}>custom-parts.json</code>: parts you’ve added to the parts library.</li>
              <li><code className={code}>.deleted/</code>: projects you delete, moved here in case you want one back.</li>
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">
              Choosing a folder that already has projects in it brings them back: the newer copy of each project wins. Your API key
              is never written to the folder.
            </p>
          </CardContent>
        </Card>
      </main>
    </>
  );
}

function Location({ icon, title, badge, detail }: { icon: ReactNode; title: string; badge?: string; detail: ReactNode }) {
  return (
    <li className="flex gap-3 p-3 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground">
      {icon}
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex items-center gap-2 font-medium">
          {title}
          {badge && <Badge variant={badge === "In use" ? "default" : "outline"}>{badge}</Badge>}
        </div>
        <div className="mt-0.5 text-muted-foreground">{detail}</div>
      </div>
    </li>
  );
}

/** One line on where things stand right now. */
function Summary({ status }: { status: FolderStatus }) {
  const row = "flex items-start gap-2 text-sm";
  const icon = "mt-0.5 size-4 shrink-0";
  switch (status.state) {
    case "checking":
      return <p className={`${row} text-muted-foreground`}><Loader2Icon className={`${icon} animate-spin`} />Checking where projects are saved…</p>;
    case "off":
      return <p className={`${row} text-muted-foreground`}><HardDriveIcon className={icon} />Only in this browser for now. Choose a folder so clearing the browser doesn’t lose your projects.</p>;
    case "needs-permission":
      return <p role="alert" className={`${row} text-destructive`}><TriangleAlertIcon className={icon} />The browser needs your permission again to save to “{status.name}”. Until then, changes stay in this browser.</p>;
    case "error":
      return <p role="alert" className={`${row} text-destructive`}><TriangleAlertIcon className={icon} />Couldn’t save to “{status.name}”: {status.message} Your changes are still in this browser.</p>;
    case "on":
      return (
        <p className={row}>
          <FolderCheckIcon className={`${icon} text-primary`} />
          <span>
            Saving to {status.kind === "server" ? <code className={code}>{status.name}/</code> : <>“{status.name}”</>}: {status.count} project
            {status.count === 1 ? "" : "s"} there now{status.restored ? `, ${status.restored} of them brought back from it` : ""}.
          </span>
        </p>
      );
  }
}
