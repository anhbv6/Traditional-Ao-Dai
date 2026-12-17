"use client";

import { useSyncExternalStore } from "react";
import { type StorefrontSeason } from "@repo/shared/storefront-settings";
import { useStorefrontSettings } from "@/components/providers/SiteBrandContext";
import { readActiveSeason } from "@/lib/season-theme";

function subscribeSeason(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-season", "data-season-event"],
  });
  return () => observer.disconnect();
}

/** Theo dõi mùa đã áp dụng để banner và hiệu ứng đổi cùng bảng màu. */
export function useActiveStorefrontSeason(): StorefrontSeason {
  const theme = useStorefrontSettings()?.theme;
  return useSyncExternalStore(subscribeSeason, readActiveSeason, () =>
    theme?.activeSeason ?? "DEFAULT"
  );
}
