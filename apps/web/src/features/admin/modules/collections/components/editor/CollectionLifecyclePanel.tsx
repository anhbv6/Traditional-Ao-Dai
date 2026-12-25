"use client";

import { Check, ChevronDown } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu } from "@/components/shared/AppMenu";
import { cn } from "@/lib/utils";
import { type AdminCollectionItem, type CollectionStatus } from "../../types/collections.types";
import { COLLECTION_STATUSES, COLLECTION_TRANSITIONS, daysUntil } from "../../utils/collectionLifecycle";
import { COLLECTION_STATUS_META } from "../../utils/collectionStatusMeta";

/**
 * Chọn thao tác chính mặc định cho nút gộp (Split Button):
 * - Nháp: đã đặt ngày mở bán ở tương lai → ưu tiên "Công bố sắp ra mắt"; chưa đặt / đã qua mốc → ưu tiên "Mở bán".
 * - Sắp ra mắt → ưu tiên "Mở bán" ("Rút về nháp" cất vào mũi tên cạnh nút).
 * - Đang mở bán → "Lưu trữ"; Lưu trữ → "Mở bán".
 */
function resolvePrimaryTransition(collection: AdminCollectionItem): CollectionStatus | null {
  switch (collection.status) {
    case "DRAFT":
      return collection.launchAt && daysUntil(collection.launchAt) > 0 ? "COMING_SOON" : "ACTIVE";
    case "COMING_SOON":
      return "ACTIVE";
    case "ACTIVE":
      return "ARCHIVED";
    case "ARCHIVED":
      return "ACTIVE";
    default:
      return null;
  }
}

interface CollectionLifecyclePanelProps {
  collection: AdminCollectionItem;
  isDirty: boolean;
  onChangeStatus: (target: CollectionStatus) => void;
}

/** Thanh vòng đời: vị trí hiện tại, mốc thời gian, và 1 nút chuyển trạng thái gọn (gộp Split Button khi có 2 hướng chuyển) */
export function CollectionLifecyclePanel({ collection, isDirty, onChangeStatus }: CollectionLifecyclePanelProps) {
  const t = useTranslations("AdminPage.collections");
  const format = useFormatter();
  const currentIndex = COLLECTION_STATUSES.indexOf(collection.status);
  const date = (value: string | null) =>
    value ? format.dateTime(new Date(value), { day: "2-digit", month: "2-digit", year: "numeric" }) : null;

  const stepDate: Record<CollectionStatus, string | null> = {
    DRAFT: null,
    COMING_SOON: collection.launchAt ? t("lifecycle.launchOn", { date: date(collection.launchAt) ?? "" }) : null,
    // Ngày công bố chỉ có nghĩa ở bước mở bán khi đã tới/qua bước này (sắp ra mắt cũng ghi publishedAt)
    ACTIVE:
      collection.publishedAt && currentIndex >= COLLECTION_STATUSES.indexOf("ACTIVE")
        ? t("lifecycle.publishedOn", { date: date(collection.launchAt ?? collection.publishedAt) ?? "" })
        : null,
    ARCHIVED: collection.archivedAt ? t("lifecycle.archivedOn", { date: date(collection.archivedAt) ?? "" }) : null,
  };

  const primary = resolvePrimaryTransition(collection);
  const secondaryTransitions = COLLECTION_TRANSITIONS[collection.status].filter((target) => target !== primary);

  return (
    <div>
      <ol className="relative">
        {COLLECTION_STATUSES.map((status, index) => {
          const { icon: Icon } = COLLECTION_STATUS_META[status];
          const isCurrent = status === collection.status;
          const isPast = index < currentIndex;
          return (
            <li key={status} className="relative flex gap-3 pb-4 last:pb-0">
              {index < COLLECTION_STATUSES.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[13px] top-7 h-[calc(100%-24px)] w-px",
                    isPast ? "bg-[#18181B]" : "bg-[#E4E4E7]"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border",
                  isCurrent
                    ? "border-[#18181B] bg-[#18181B] text-white"
                    : isPast
                      ? "border-[#18181B] bg-white text-[#18181B]"
                      : "border-[#E4E4E7] bg-white text-[#A1A1AA]"
                )}
              >
                {isPast ? <Check size={13} /> : <Icon size={13} />}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className={cn("text-sm font-medium", isCurrent ? "text-[#09090B]" : "text-[#71717A]")}>
                  {t(`status.${status}`)}
                </p>
                <p className="text-xs text-[#A1A1AA]">{stepDate[status] ?? t(`statusHint.${status}`)}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {primary && (
        <div className="mt-4 space-y-2 border-t border-[#F4F4F5] pt-4">
          {isDirty && <p className="text-xs text-amber-700">{t("lifecycle.saveFirst")}</p>}

          {secondaryTransitions.length > 0 ? (
            <div className="flex h-9 w-full overflow-hidden rounded-lg bg-[#18181B] text-white">
              <button
                type="button"
                disabled={isDirty}
                onClick={() => onChangeStatus(primary)}
                className="inline-flex h-full min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 text-sm font-medium transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="truncate">{t(`menu.moveTo.${primary}`)}</span>
              </button>
              <AppMenu
                tone="admin"
                align="end"
                sideOffset={6}
                width={236}
                positionerZIndex={55}
                items={secondaryTransitions.map((target) => ({
                  key: target,
                  icon: COLLECTION_STATUS_META[target].icon,
                  label: t(`menu.moveTo.${target}`),
                  description: t(`statusHint.${target}`),
                  tone: target === "DRAFT" ? "danger" : "default",
                  onSelect: () => onChangeStatus(target),
                }))}
                trigger={
                  <button
                    type="button"
                    disabled={isDirty}
                    aria-label={t("lifecycle.moreActions")}
                    className="grid h-full w-9 shrink-0 cursor-pointer place-items-center border-l border-white/15 transition-colors hover:bg-[#09090B] focus-visible:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronDown size={15} aria-hidden />
                  </button>
                }
              />
            </div>
          ) : (
            <button
              type="button"
              disabled={isDirty}
              onClick={() => onChangeStatus(primary)}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#18181B] text-sm font-medium text-white transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t(`menu.moveTo.${primary}`)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
