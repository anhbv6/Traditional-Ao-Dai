"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Star, User } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AdminDialog } from "@/features/admin/core/ui";
import { type AdminStoreReview, type StoreReviewStats } from "../../types/storeReviews.types";

/**
 * Xem trước khối "05 — CẢM NHẬN KHÁCH HÀNG · Khoảnh khắc ý nghĩa" đúng bố cục Storefront.
 * Giữ kiểu chữ và màu sắc mô phỏng của storefront (ngoại lệ chuẩn AGENTS.md §8).
 */
export function StoreReviewPreviewDialog({
  open,
  featuredReviews,
  stats,
  onOpenChange,
}: {
  open: boolean;
  featuredReviews: AdminStoreReview[];
  stats: StoreReviewStats;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.storeReviews");
  const locale = useLocale();
  const format = useFormatter();
  const [index, setIndex] = useState(0);

  const count = featuredReviews.length;
  const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
  const active = featuredReviews[safeIndex] ?? null;

  const activeContent = active ? ((locale === "en" && active.contentEn?.trim()) || active.content) : "";
  const activeRole = active ? ((locale === "en" && active.authorRoleEn?.trim()) || active.authorRole) : null;
  const formattedAvg = format.number(stats.averageRating || 0, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={Eye}
      title={t("preview.title")}
      description={t("preview.description")}
      size="xl"
    >
      {!active ? (
        <div className="rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#09090B]">{t("preview.emptyTitle")}</p>
          <p className="mt-1 text-xs text-[#71717A]">{t("preview.emptyDescription")}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#EAE2DB] bg-[#F7F2EC] p-6 sm:p-8">
          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
            {/* Ảnh chân dung khách + thẻ tổng điểm góc dưới phải */}
            <div className="relative mx-auto w-full max-w-[320px]">
              <div className="aspect-[3/4] overflow-hidden bg-[#EAE2DB]">
                {active.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh chân dung khách xem trước storefront
                  <img src={active.photoUrl} alt={active.authorName} className="size-full object-cover" />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center gap-2 text-[#9A8B80]">
                    <User size={40} aria-hidden />
                    <span className="text-xs">{t("preview.noPhoto")}</span>
                  </div>
                )}
              </div>

              <div className="absolute -right-3 bottom-5 w-40 border border-[#EAE2DB] bg-white px-4 py-3.5 text-center shadow-sm">
                <p className="text-[9px] tracking-[0.16em] text-[#8C7A6B] uppercase">{t("preview.badgeEyebrow")}</p>
                <p className="mt-1 font-[family-name:var(--font-playfair)] text-2xl font-semibold text-[#6E1A2A] tabular-nums">
                  {formattedAvg}
                  <span className="ml-0.5 text-xs font-normal text-[#8C7A6B]">/5</span>
                </p>
                <div className="mt-1 flex items-center justify-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={11} className="fill-amber-400 text-amber-400" aria-hidden />
                  ))}
                </div>
                <p className="mt-1.5 text-[10px] text-[#7A6B60]">
                  {t("preview.totalApproved", { count: format.number(stats.approved) })}
                </p>
              </div>
            </div>

            {/* Cột phải: Tiêu đề + Lời trích + Tên/vai trò + Carousel selector */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2.5 text-[10px] tracking-[0.18em] text-[#6E1A2A] uppercase">
                <span className="font-semibold">05</span>
                <span className="h-px w-5 bg-[#C5A99B]" aria-hidden />
                <span>{t("preview.sectionEyebrow")}</span>
              </div>
              <h3 className="mt-2 font-[family-name:var(--font-playfair)] text-3xl font-semibold text-[#6E1A2A]">
                {t("preview.sectionHeading")}
              </h3>
              <p className="mt-2 text-xs text-[#7A6B60]">{t("preview.sectionSubtitle")}</p>

              <p className="mt-6 font-[family-name:var(--font-playfair)] text-lg leading-relaxed italic text-[#2D2420]">
                “{activeContent}”
              </p>

              <div className="mt-6 flex items-center gap-3">
                <span className="h-px w-6 bg-[#B98D82]" aria-hidden />
                <div>
                  <p className="font-[family-name:var(--font-playfair)] text-sm font-semibold text-[#2D2420]">
                    {active.authorName}
                  </p>
                  {activeRole && (
                    <p className="mt-0.5 text-[10px] tracking-[0.14em] text-[#8C7A6B] uppercase">{activeRole}</p>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9CF] pt-4">
                <div className="flex items-center gap-2">
                  {featuredReviews.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setIndex(idx)}
                      aria-label={item.authorName}
                      className={cn(
                        "size-9 cursor-pointer overflow-hidden rounded-full border-2 transition-all",
                        idx === safeIndex
                          ? "scale-105 border-[#6E1A2A] opacity-100"
                          : "border-transparent opacity-55 grayscale hover:opacity-85"
                      )}
                    >
                      {item.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- thumbnail đánh giá nổi bật
                        <img src={item.photoUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="grid size-full place-items-center bg-[#E5D9CF] text-xs font-medium text-[#6E1A2A]">
                          {item.authorName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#7A6B60] tabular-nums">
                    <strong className="text-[#2D2420]">{String(safeIndex + 1).padStart(2, "0")}</strong> /{" "}
                    {String(count).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    aria-label={t("preview.prev")}
                    onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
                    className="grid size-8 cursor-pointer place-items-center border border-[#D9C7BC] bg-white/70 text-[#6E1A2A] hover:bg-white"
                  >
                    <ChevronLeft size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={t("preview.next")}
                    onClick={() => setIndex((prev) => (prev + 1) % count)}
                    className="grid size-8 cursor-pointer place-items-center border border-[#D9C7BC] bg-white/70 text-[#6E1A2A] hover:bg-white"
                  >
                    <ChevronRight size={15} aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminDialog>
  );
}
