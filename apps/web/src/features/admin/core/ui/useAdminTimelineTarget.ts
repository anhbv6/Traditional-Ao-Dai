"use client";

import { useCallback } from "react";

/** Cuộn tới mục được chọn khi nó xuất hiện trong hộp thoại. */
export function useAdminTimelineTarget() {
  return useCallback((element: HTMLElement | null) => {
    if (!element) return;
    let highlight: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ block: "center", behavior: reducedMotion ? "instant" : "smooth" });
      highlight = element.animate(
        [
          { boxShadow: "inset 0 0 0 1px transparent" },
          { boxShadow: "inset 0 0 0 1px #d97706", offset: 0.22 },
          { boxShadow: "inset 0 0 0 1px transparent" },
        ],
        { duration: reducedMotion ? 1 : 1600, easing: "ease-out" },
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      highlight?.cancel();
    };
  }, []);
}
