import { useSyncExternalStore } from "react";
import type { LibraryPart } from "@/data/library";
import { customParts } from "./library";
import { projects, type Project } from "./projects";

/**
 * Keeps a copy of every project and custom part outside the browser, so clearing the browser's
 * storage loses nothing. The copy goes to a folder the person chooses on the Local Storage page
 * (written straight from the browser), or else to studio-data/ through the dev server
 * (server/studio-data.ts). On connecting, anything the folder has that the browser lacks comes back.
 *
 * Folder layout, the same either way: projects/<id>.json, custom-parts.json, .deleted/<id>.json.
 */

export type FolderStatus =
  | { state: "checking" }
  /** Nowhere outside the browser yet. */
  | { state: "off" }
  | { state: "on"; kind: Backend["kind"]; name: string; count: number; restored: number }
  /** A chosen folder whose permission has to be granted again, which needs a click. */
  | { state: "needs-permission"; name: string }
  | { state: "error"; kind: Backend["kind"]; name: string; message: string };

/** Whether this browser can open a folder picker (Chrome, Edge, Arc… not Firefox or Safari). */
export const canChooseFolder = "showDirectoryPicker" in window;

type Contents = { projects: Project[]; customParts: LibraryPart[] | null };

/** Somewhere outside the browser that holds a copy of everything. */
type Backend = {
  kind: "server" | "folder";
  /** Shown to people: "studio-data" or the chosen folder's name. */
  name: string;
  load(): Promise<Contents>;
  putProject(p: Project, leaving: boolean): Promise<void>;
  deleteProject(id: string, leaving: boolean): Promise<void>;
  putParts(parts: LibraryPart[], leaving: boolean): Promise<void>;
};

/** The dev server's studio-data/ folder: undefined while checking, null when there's no dev server. */
type DefaultFolder = { name: string; path: string } | null | undefined;

let status: FolderStatus = { state: "checking" };
let defaultFolder: DefaultFolder;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const setStatus = (next: FolderStatus) => {
  status = next;
  notify();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useFolderStatus = () => useSyncExternalStore(subscribe, () => status);
export const useDefaultFolder = () => useSyncExternalStore(subscribe, () => defaultFolder);

/* ---------- Syncing ---------- */

const DELAY = 300;
let backend: Backend | null = null;
// What the backend holds now: each project's updatedAt, and the custom parts as JSON.
let saved = new Map<string, number>();
let savedParts = "null";
let restored = 0;
let started = false;
let subscribed = false;
let timer: number | undefined;
let queue = Promise.resolve();
let waiting: DirHandle | null = null;

/** Picks where to keep the copy (a remembered folder, else the dev server) and connects. Safe to call twice. */
export function startFolderSync() {
  if (started) return;
  started = true;
  void (async () => {
    defaultFolder = await probeServer();
    notify();
    const handle = await loadHandle();
    if (handle) {
      if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") return connect(folderBackend(handle));
      waiting = handle;
      return setStatus({ state: "needs-permission", name: handle.name });
    }
    await connectDefault();
  })();
}

/** Opens the folder picker (call it from a click), then saves everything there from now on. */
export async function chooseFolder() {
  const pick = (window as unknown as { showDirectoryPicker: (o: object) => Promise<DirHandle> }).showDirectoryPicker;
  const handle = await pick({ id: "breadboard-studio", mode: "readwrite", startIn: "documents" });
  await saveHandle(handle);
  waiting = null;
  await connect(folderBackend(handle));
}

/** Asks again for permission to the remembered folder (call it from a click). */
export async function reconnectFolder() {
  if (!waiting) return;
  if ((await waiting.requestPermission({ mode: "readwrite" })) !== "granted") return;
  const handle = waiting;
  waiting = null;
  await connect(folderBackend(handle));
}

/** Forgets the chosen folder (its files stay) and goes back to the dev server's folder, if there is one. */
export async function stopUsingFolder() {
  await forgetHandle();
  waiting = null;
  await connectDefault();
}

async function connectDefault() {
  if (!defaultFolder) {
    backend = null;
    return setStatus({ state: "off" });
  }
  await connect(serverBackend(defaultFolder));
}

/** Merges the backend's copy with this browser's, then keeps the backend up to date. */
async function connect(next: Backend) {
  backend = null;
  let remote: Contents;
  try {
    remote = await next.load();
  } catch (e) {
    return setStatus({ state: "error", kind: next.kind, name: next.name, message: messageOf(e) });
  }
  backend = next;
  saved = new Map(remote.projects.map((p) => [p.id, p.updatedAt]));
  savedParts = JSON.stringify(remote.customParts);

  // The newer copy of each project wins; projects only in the folder come back.
  const local = projects.get();
  const fromFolder = new Map(remote.projects.map((p) => [p.id, p]));
  const merged = local.map((p) => {
    const other = fromFolder.get(p.id);
    return other && other.updatedAt > p.updatedAt ? other : p;
  });
  const missing = remote.projects.filter((p) => !local.some((l) => l.id === p.id));
  restored = missing.length;
  if (missing.length || merged.some((p, i) => p !== local[i])) projects.set([...merged, ...missing]);

  // Custom parts have no timestamps: keep every part from both, this browser's copy first.
  const mine = customParts.get();
  const extra = (remote.customParts ?? []).filter((p) => !mine.some((m) => m.id === p.id));
  if (extra.length) customParts.set([...mine, ...extra]);

  if (!subscribed) {
    subscribed = true;
    projects.subscribe(schedule);
    customParts.subscribe(schedule);
    // A tab closing right after a change still gets it saved where it can.
    window.addEventListener("pagehide", () => void flush(true));
  }
  setStatus({ state: "on", kind: next.kind, name: next.name, count: saved.size, restored });
  await flush();
}

function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    queue = queue.then(() => flush());
  }, DELAY);
}

async function flush(leaving = false) {
  const target = backend;
  if (!target) return;
  const list = projects.get();
  const jobs: Promise<void>[] = [];
  for (const p of list) {
    if (saved.get(p.id) === p.updatedAt) continue;
    jobs.push(target.putProject(p, leaving).then(() => void saved.set(p.id, p.updatedAt)));
  }
  for (const id of [...saved.keys()]) {
    if (list.some((p) => p.id === id)) continue;
    jobs.push(target.deleteProject(id, leaving).then(() => void saved.delete(id)));
  }
  const parts = customParts.get();
  const partsJson = JSON.stringify(parts);
  if (partsJson !== savedParts) jobs.push(target.putParts(parts, leaving).then(() => void (savedParts = partsJson)));
  if (!jobs.length) return;
  try {
    await Promise.all(jobs);
    if (backend === target) setStatus({ state: "on", kind: target.kind, name: target.name, count: saved.size, restored });
  } catch (e) {
    if (backend === target) setStatus({ state: "error", kind: target.kind, name: target.name, message: messageOf(e) });
  }
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Couldn’t save.");

const isProject = (v: unknown): v is Project =>
  !!v && typeof (v as Project).id === "string" && Array.isArray((v as Project).parts) && typeof (v as Project).updatedAt === "number";

/* ---------- The dev server's studio-data/ folder ---------- */

const API = "/api/studio-data";

/** Whether the dev server is there to keep studio-data/ (a static build has none). */
async function probeServer(): Promise<DefaultFolder> {
  try {
    const res = await fetch(`${API}/info`);
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return null;
    const info = (await res.json()) as { dir: string; path: string };
    return { name: info.dir, path: info.path };
  } catch {
    return null;
  }
}

function serverBackend(folder: NonNullable<DefaultFolder>): Backend {
  const send = async (method: "PUT" | "DELETE", path: string, body: unknown, leaving: boolean) => {
    const text = body === undefined ? undefined : JSON.stringify(body);
    const r = await fetch(API + path, {
      method,
      headers: text ? { "content-type": "application/json" } : undefined,
      body: text,
      // Browsers only let small requests finish after the page is gone.
      keepalive: leaving && (text?.length ?? 0) < 60_000,
    });
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `The dev server answered ${r.status}.`);
  };
  return {
    kind: "server",
    name: folder.name,
    load: async () => {
      const res = await fetch(API);
      if (!res.ok) throw new Error(`The dev server answered ${res.status}.`);
      const data = (await res.json()) as Contents;
      return { projects: data.projects.filter(isProject), customParts: data.customParts };
    },
    putProject: (p, leaving) => send("PUT", `/projects/${encodeURIComponent(p.id)}`, p, leaving),
    deleteProject: (id, leaving) => send("DELETE", `/projects/${encodeURIComponent(id)}`, undefined, leaving),
    putParts: (parts, leaving) => send("PUT", "/custom-parts", parts, leaving),
  };
}

/* ---------- A folder chosen in the browser (File System Access API) ---------- */

type Permission = { mode: "readwrite" };
type DirHandle = FileSystemDirectoryHandle & {
  queryPermission(p: Permission): Promise<PermissionState>;
  requestPermission(p: Permission): Promise<PermissionState>;
  values(): AsyncIterable<FileSystemHandle>;
};

function folderBackend(root: DirHandle): Backend {
  const sub = (name: string) => root.getDirectoryHandle(name, { create: true }) as Promise<DirHandle>;
  const write = async (dir: FileSystemDirectoryHandle, file: string, text: string) => {
    // createWritable() saves to a temporary file and swaps it in on close, so a half-written project never shows up.
    const w = await (await dir.getFileHandle(file, { create: true })).createWritable();
    await w.write(text);
    await w.close();
  };
  const json = (data: unknown) => `${JSON.stringify(data, null, 2)}\n`;
  const read = async (file: FileSystemFileHandle): Promise<unknown> => JSON.parse(await (await file.getFile()).text());

  return {
    kind: "folder",
    name: root.name,
    async load() {
      const list: Project[] = [];
      for await (const entry of (await sub("projects")).values()) {
        if (entry.kind !== "file" || !entry.name.endsWith(".json")) continue;
        const data = await read(entry as FileSystemFileHandle).catch(() => null);
        if (isProject(data)) list.push(data);
      }
      const parts = await root.getFileHandle("custom-parts.json").then(read, () => null);
      return { projects: list, customParts: Array.isArray(parts) ? (parts as LibraryPart[]) : null };
    },
    putProject: async (p) => write(await sub("projects"), `${p.id}.json`, json(p)),
    // Moved to .deleted/ rather than erased, so a project deleted by mistake can be brought back by hand.
    async deleteProject(id) {
      const from = await sub("projects");
      const file = await from.getFileHandle(`${id}.json`).catch(() => null);
      if (!file) return;
      await write(await sub(".deleted"), `${id}.json`, await (await file.getFile()).text());
      await from.removeEntry(`${id}.json`);
    },
    putParts: async (parts) => write(root, "custom-parts.json", json(parts)),
  };
}

/* ---------- Remembering the chosen folder (handles only fit in IndexedDB) ---------- */

const DB = "breadboard-studio";
const STORE = "handles";
const KEY = "save-folder";

function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = run(open.result.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => {
        resolve(req.result as T);
        open.result.close();
      };
      req.onerror = () => reject(req.error);
    };
  });
}

const loadHandle = () => idb<DirHandle | undefined>("readonly", (s) => s.get(KEY)).catch(() => undefined);
const saveHandle = (handle: DirHandle) => idb("readwrite", (s) => s.put(handle, KEY));
const forgetHandle = () => idb("readwrite", (s) => s.delete(KEY)).catch(() => undefined);
