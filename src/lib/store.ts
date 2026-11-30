import { useSyncExternalStore } from "react";

type Store<T> = {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (listener: () => void) => () => void;
};

/**
 * A tiny app-wide store persisted to localStorage, shared by every component that reads it.
 * Falls back to `initial` when storage is blocked or holds something unexpected.
 */
export function createStore<T>(key: string, initial: T, isValid: (v: unknown) => v is T): Store<T> {
  let state = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) {
      const value: unknown = JSON.parse(raw);
      if (isValid(value)) state = value;
    }
  } catch {
    // Private mode or bad JSON: start fresh.
  }
  const listeners = new Set<() => void>();

  return {
    get: () => state,
    set(next) {
      state = typeof next === "function" ? (next as (prev: T) => T)(state) : next;
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // Storage full or blocked: keep working in memory.
      }
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const useStore = <T,>(store: Store<T>) => useSyncExternalStore(store.subscribe, store.get);
