import { useMemo } from "react";
import { BUILT_IN_PARTS, type LibraryPart } from "@/data/library";
import { createStore, useStore } from "./store";

const isPartList = (v: unknown): v is LibraryPart[] =>
  Array.isArray(v) && v.every((p) => p && typeof p.id === "string" && Array.isArray(p.pins));

/** Parts the user added to the library. Built-in parts live in data/library.ts. */
export const customParts = createStore<LibraryPart[]>("breadboard-studio/custom-parts", [], isPartList);

/** Built-in plus custom parts, built-ins first. */
export function useLibrary() {
  const custom = useStore(customParts);
  return useMemo(() => {
    const all = [...BUILT_IN_PARTS, ...custom];
    return { all, byId: new Map(all.map((p) => [p.id, p])) };
  }, [custom]);
}

export function saveCustomPart(part: LibraryPart) {
  customParts.set((list) => (list.some((p) => p.id === part.id) ? list.map((p) => (p.id === part.id ? part : p)) : [...list, part]));
}

export function deleteCustomPart(id: string) {
  customParts.set((list) => list.filter((p) => p.id !== id));
}
