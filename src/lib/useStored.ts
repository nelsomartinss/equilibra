"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const cache = new Map<string, unknown>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function read<T>(key: string, fallback: T): T {
  if (!cache.has(key)) {
    let value: unknown = fallback;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
      // Dado salvo de outra versão ou corrompido: ignora em vez de quebrar a tela.
      if (
        parsed !== null &&
        typeof parsed === typeof fallback &&
        Array.isArray(parsed) === Array.isArray(fallback)
      )
        value = parsed;
    } catch {}
    cache.set(key, value);
  }
  return cache.get(key) as T;
}

/** Estado persistido em localStorage. `fallback` deve ser uma referência estável (constante de módulo). */
export function useStored<T>(key: string, fallback: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const v = typeof next === "function" ? (next as (p: T) => T)(read(key, fallback)) : next;
      cache.set(key, v);
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {} // modo privado/cota cheia: segue só em memória
      listeners.forEach((l) => l());
    },
    [key, fallback],
  );
  return [value, set] as const;
}
