import type { UIMessage } from "ai";
import type { ProjectBoard, Workspace } from "@/data/board";
import type { AdapterWiring, BoardLayout } from "@/data/layout";
import { BUILT_IN_PARTS, isAdapterPart } from "@/data/library";
import { createStore, useStore } from "./store";

export type ProjectPart = { partId: string; qty: number };

/** One saved version of the project's sketch. Versions are never edited, only added. */
export type CodeVersion = {
  /** 1, 2, 3… in the order they were saved. */
  n: number;
  code: string;
  /** What changed, in the designer's words, or "Restored v2". */
  summary: string;
  createdAt: number;
  /** The chat tool call that wrote it, so the chat can open it. */
  toolCallId?: string;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  /** Includes at most one breadboard, which sets the board the project is built on. */
  parts: ProjectPart[];
  /** Breadboard switched off: every part wires straight to the terminal adapter, even with a breadboard in the parts list. */
  noBreadboard?: boolean;
  /** Where wires go on the terminal adapter first: its screw terminals (the default) or the spare sockets beside the ESP32. */
  adapterWiring?: AdapterWiring;
  layout: BoardLayout | null;
  /** The board the layout was designed on. It's only shown while the project uses that board. */
  layoutBoard: Workspace | null;
  /** The parts list the current layout was designed for, to flag when it goes stale. */
  layoutParts: string | null;
  /** The layout designer chat for this project. */
  messages: UIMessage[];
  /** Free-form working notes. Missing on projects made before notes existed. */
  notes?: string;
  /** The sketch's version history, oldest first. Missing on projects made before code existed. */
  code?: CodeVersion[];
  createdAt: number;
  updatedAt: number;
};

const isProjectList = (v: unknown): v is Project[] =>
  Array.isArray(v) && v.every((p) => p && typeof p.id === "string" && Array.isArray(p.parts));

export const projects = createStore<Project[]>("breadboard-studio/projects", [], isProjectList);

/** Breadboard part id → board size. Breadboards are built in, so this never changes. */
const BOARD_PARTS = new Map(BUILT_IN_PARTS.flatMap((p) => (p.board ? [[p.id, p.board] as const] : [])));
export const isBoardPart = (partId: string) => BOARD_PARTS.has(partId);

/** How many of a breadboard a project can use: two half boards clip together end to end; one full board. */
export const maxBoards = (partId: string) => (BOARD_PARTS.get(partId) === "half" ? 2 : 1);

/** The breadboard in a project's parts list, if any. Two halves make "halves". */
export function breadboardOf(parts: ProjectPart[]): ProjectBoard | null {
  const board = parts.find((p) => BOARD_PARTS.has(p.partId));
  if (!board) return null;
  const size = BOARD_PARTS.get(board.partId)!;
  return size === "half" && board.qty >= 2 ? "halves" : size;
}

export const hasAdapter = (parts: ProjectPart[]) => parts.some((p) => isAdapterPart(p.partId));

/**
 * What a project is built on: its breadboard, or the ESP32-S3 terminal adapter when it has one and
 * either no breadboard or the breadboard switched off.
 */
export function workspaceOf(p: Pick<Project, "parts" | "noBreadboard">): Workspace | null {
  const adapter = hasAdapter(p.parts);
  if (adapter && p.noBreadboard) return "adapter";
  return breadboardOf(p.parts) ?? (adapter ? "adapter" : null);
}

/** Whether a layout designed on one board still fits another: the same board, or one half inside two. */
export const layoutFits = (designedOn: Workspace | null, board: Workspace | null) =>
  designedOn === board || (designedOn === "half" && board === "halves");

/** The layout, if it fits the board the project uses now. Otherwise it waits until they swap back. */
export const shownLayout = (p: Project) => (p.layout && layoutFits(p.layoutBoard, workspaceOf(p)) ? p.layout : null);

// Projects used to pick their board in settings. Turn that into a breadboard in the parts list.
type OldProject = Omit<Project, "layoutBoard"> & { board?: ProjectBoard; layoutBoard?: ProjectBoard | null };
if (projects.get().some((p) => "board" in p)) {
  projects.set((list) =>
    (list as OldProject[]).map(({ board, ...p }) => {
      if (!board) return p as Project;
      const parts = p.parts.some((x) => isBoardPart(x.partId)) ? p.parts : [{ partId: `breadboard-${board}`, qty: 1 }, ...p.parts];
      return { ...p, parts, layoutBoard: p.layout ? board : null };
    }),
  );
}

export const useProjects = () => useStore(projects);
export const useProject = (id: string | undefined) => useStore(projects).find((p) => p.id === id);

/** The parts a layout depends on. The breadboard is tracked by layoutBoard instead. */
export const partsKey = (parts: ProjectPart[]) =>
  JSON.stringify(parts.filter((p) => !isBoardPart(p.partId)).sort((a, b) => a.partId.localeCompare(b.partId)));

/** New projects start on a half breadboard, which people can swap like any other part. */
export function createProject(fields: { name: string; description: string }): Project {
  const now = Date.now();
  const project: Project = {
    id: crypto.randomUUID(),
    ...fields,
    parts: [{ partId: "breadboard-half", qty: 1 }],
    layout: null,
    layoutParts: null,
    layoutBoard: null,
    messages: [],
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
  projects.set((list) => [project, ...list]);
  return project;
}

export function updateProject(id: string, change: (p: Project) => Partial<Project>) {
  projects.set((list) => list.map((p) => (p.id === id ? { ...p, ...change(p), updatedAt: Date.now() } : p)));
}

export function deleteProject(id: string) {
  projects.set((list) => list.filter((p) => p.id !== id));
}

/** Saves new versions of the sketch after the existing ones. */
export function addCodeVersions(id: string, versions: Omit<CodeVersion, "n" | "createdAt">[]) {
  if (!versions.length) return;
  const now = Date.now();
  updateProject(id, (p) => {
    const code = p.code ?? [];
    return { code: [...code, ...versions.map((v, i) => ({ ...v, n: code.length + i + 1, createdAt: now }))] };
  });
}

/** Brings back an old version by saving a copy of it as the newest. */
export function restoreCodeVersion(id: string, n: number) {
  const old = projects.get().find((p) => p.id === id)?.code?.find((v) => v.n === n);
  if (old) addCodeVersions(id, [{ code: old.code, summary: `Restored v${n}` }]);
}

/** Saves the project's notes, skipping the write (and the "updated" bump) when nothing changed. */
export function setProjectNotes(id: string, notes: string) {
  if ((projects.get().find((p) => p.id === id)?.notes ?? "") === notes) return;
  updateProject(id, () => ({ notes }));
}

/** Adds one of a part (or bumps its quantity); a quantity of 0 removes it. A different breadboard replaces the current one. */
export function setPartQty(id: string, partId: string, qty: number) {
  updateProject(id, (p) => {
    const isBoard = isBoardPart(partId);
    const parts = isBoard && qty > 0 ? p.parts.filter((x) => x.partId === partId || !isBoardPart(x.partId)) : p.parts;
    const rest = parts.filter((x) => x.partId !== partId);
    const existing = parts.find((x) => x.partId === partId);
    if (qty <= 0) return { parts: rest };
    if (isBoard) return { parts: [{ partId, qty: Math.min(qty, maxBoards(partId)) }, ...rest] };
    return { parts: existing ? parts.map((x) => (x.partId === partId ? { ...x, qty } : x)) : [...parts, { partId, qty }] };
  });
}
