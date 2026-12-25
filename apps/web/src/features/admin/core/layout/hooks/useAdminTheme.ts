"use client";

import { useEffect, useSyncExternalStore } from "react";

export type AdminTheme = "light" | "dark";

const STORAGE_KEY = "aodai-admin-theme";
const listeners = new Set<() => void>();

function readTheme(): AdminTheme {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyThemeToDom(theme: AdminTheme) {
  if (typeof document === "undefined") return;
  if (theme === "dark") {
    document.documentElement.dataset.adminTheme = "dark";
  } else {
    delete document.documentElement.dataset.adminTheme;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      applyThemeToDom(readTheme());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setAdminTheme(next: AdminTheme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Bỏ qua khi trình duyệt chặn storage
  }
  applyThemeToDom(next);
  listeners.forEach((listener) => listener());
}

/**
 * Chủ đề Sáng / Tối riêng cho khu quản trị (độc lập hoàn toàn với Storefront).
 * Đồng bộ qua thuộc tính `data-admin-theme` trên `<html>` để mọi portal (Dialog, Dropdown, Popover) đổi màu theo.
 */
export function useAdminTheme() {
  const theme = useSyncExternalStore<AdminTheme>(subscribe, readTheme, () => "light");

  useEffect(() => {
    applyThemeToDom(theme);
    return () => {
      // Rời khỏi khu admin thì gỡ thuộc tính để không ảnh hưởng trang khác
      if (typeof document !== "undefined" && !document.querySelector(".admin-shell")) {
        delete document.documentElement.dataset.adminTheme;
      }
    };
  }, [theme]);

  return {
    theme,
    isDark: theme === "dark",
    setTheme: setAdminTheme,
    toggleTheme: () => setAdminTheme(theme === "dark" ? "light" : "dark"),
  };
}
