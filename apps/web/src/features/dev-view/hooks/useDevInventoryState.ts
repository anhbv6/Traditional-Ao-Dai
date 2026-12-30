"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { DevInventoryUserState } from "../types/devView.types";

const STORAGE_KEY = "thiencanh_dev_view_inventory_v1";
const EMPTY_STATE: DevInventoryUserState = { checked: {}, notes: {} };

let cachedRaw: string | null | undefined;
let cachedState: DevInventoryUserState = EMPTY_STATE;
const listeners = new Set<() => void>();

function readSnapshot(): DevInventoryUserState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedState;
    cachedRaw = raw;
    if (!raw) {
      cachedState = EMPTY_STATE;
      return cachedState;
    }
    const parsed = JSON.parse(raw) as Partial<DevInventoryUserState>;
    cachedState = {
      checked: parsed.checked ?? {},
      notes: parsed.notes ?? {},
    };
    return cachedState;
  } catch {
    cachedState = EMPTY_STATE;
    return cachedState;
  }
}

function writeSnapshot(next: DevInventoryUserState) {
  cachedState = next;
  try {
    const raw = JSON.stringify(next);
    cachedRaw = raw;
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
  listeners.forEach((listener) => listener());
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

/**
 * Lưu trạng thái tích hoàn thành đầu việc và ghi chú kiểm soát theo từng màn hình vào localStorage.
 * Dùng useSyncExternalStore để SSR và lần hydrate đầu tiên không bị lệch.
 */
export function useDevInventoryState() {
  const state = useSyncExternalStore(subscribe, readSnapshot, () => EMPTY_STATE);

  const toggleTodo = useCallback((todoId: string) => {
    const current = readSnapshot();
    const nextChecked = { ...current.checked };
    if (nextChecked[todoId]) delete nextChecked[todoId];
    else nextChecked[todoId] = true;
    writeSnapshot({ ...current, checked: nextChecked });
  }, []);

  const setNote = useCallback((screenId: string, note: string) => {
    const current = readSnapshot();
    writeSnapshot({ ...current, notes: { ...current.notes, [screenId]: note } });
  }, []);

  const resetAll = useCallback(() => {
    writeSnapshot(EMPTY_STATE);
  }, []);

  return { state, toggleTodo, setNote, resetAll };
}
