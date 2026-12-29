"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { Trash2, X } from "lucide-react";
import { formatVnd, type Locale } from "@repo/shared";
import { type CatalogProduct } from "@repo/shared/catalog";
import { AppDialog } from "@/components/shared/AppDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageIntro } from "@/components/shared/PageIntro";
import { ProductCard } from "@/features/products";
import { useWishlist } from "../hooks/useWishlist";
import { type ResolvedWishlistItem } from "../types/wishlist.types";
import { WishlistToolbar } from "./WishlistToolbar";

const EASE = [0.22, 1, 0.36, 1] as const;
const GRID_CLASS =
  "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10";

interface WishlistExperienceProps {
  /** Danh sách sản phẩm công khai từ server để đồng bộ giá, khuyến mãi và biến thể thật */
  catalogProducts?: CatalogProduct[] | null;
}

/**
 * Minh họa móc treo áo dài tối giản bằng nét mảnh cho trạng thái yêu thích trống:
 * móc treo đung đưa rất khẽ như gió qua tiệm may, trái tim khâu nét mảnh tự vẽ và thở nhẹ.
 */
function WishlistHangerVisual() {
  const reduceMotion = Boolean(useReducedMotion());

  return (
    <svg
      viewBox="0 0 148 116"
      fill="none"
      aria-hidden="true"
      className="h-24 w-32 text-(--primary-ink) sm:h-28 sm:w-36"
    >
      {/* Thanh treo ngang mảnh */}
      <line x1="22" y1="14" x2="126" y2="14" stroke="var(--border)" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="74" cy="14" r="2.2" fill="var(--accent-color)" />

      {/* Móc treo đung đưa nhẹ quanh điểm móc */}
      <motion.g
        style={{ transformOrigin: "74px 14px" }}
        animate={reduceMotion ? undefined : { rotate: [-2.4, 2.4, -2.4] }}
        transition={{ duration: 5.4, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Đầu móc */}
        <motion.path
          d="M74 14 C74 14 74 22 79 25 C83 27.5 82 33 77 35 C74 36.2 74 39 74 42"
          stroke="currentColor"
          strokeOpacity="0.82"
          strokeWidth="1.4"
          strokeLinecap="round"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
        />

        {/* Hai vai móc thanh mảnh */}
        <motion.path
          d="M74 42 L26 68 C22.5 70 23.8 75 28 75 H120 C124.2 75 125.5 70 122 68 L74 42 Z"
          stroke="currentColor"
          strokeOpacity="0.65"
          strokeWidth="1.35"
          strokeLinejoin="round"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.05, delay: 0.12, ease: EASE }}
        />

        {/* Sợi chỉ nét đứt mảnh rủ xuống dưới thanh móc */}
        <motion.path
          d="M74 75 V92"
          stroke="var(--accent-color)"
          strokeOpacity="0.7"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
        />

        {/* Trái tim khâu nét mảnh ở đầu sợi chỉ */}
        <motion.path
          d="M74 106 C74 106 64 99.5 64 93.8 C64 90.6 66.5 88.5 69.2 88.5 C71.2 88.5 72.9 89.6 74 91.2 C75.1 89.6 76.8 88.5 78.8 88.5 C81.5 88.5 84 90.6 84 93.8 C84 99.5 74 106 74 106 Z"
          stroke="var(--primary-color)"
          strokeWidth="1.4"
          strokeLinejoin="round"
          initial={{ pathLength: reduceMotion ? 1 : 0, opacity: reduceMotion ? 1 : 0 }}
          animate={reduceMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 1, opacity: [0.8, 1, 0.8] }}
          transition={
            reduceMotion
              ? { duration: 0.3 }
              : {
                  pathLength: { duration: 0.9, delay: 0.45, ease: EASE },
                  opacity: { duration: 3.6, delay: 0.5, repeat: Infinity, ease: "easeInOut" },
                }
          }
        />
      </motion.g>
    </svg>
  );
}

/** Khung chờ khi đang nạp từ localStorage — tránh chớp trạng thái "trống" */
function WishlistSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="flex animate-pulse items-center justify-between border-b border-(--border) pb-3.5">
        <div className="h-4 w-24 bg-(--bg-secondary)" />
        <div className="h-7 w-40 bg-(--bg-secondary)" />
      </div>
      <div className={GRID_CLASS}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="animate-pulse">
            <div className="aspect-[3/4] bg-(--bg-secondary)" />
            <div className="mt-3.5 h-4 w-3/4 bg-(--bg-secondary)" />
            <div className="mt-2 h-3.5 w-1/3 bg-(--bg-secondary)" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Thẻ hiển thị gọn khi sản phẩm đã lưu không còn mở bán trên cửa hàng */
function UnavailableWishlistCard({
  item,
  locale,
  badgeLabel,
  removeLabel,
  onRemove,
}: {
  item: ResolvedWishlistItem;
  locale: Locale;
  badgeLabel: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <article className="flex h-full flex-col font-[family-name:var(--font-lora)] text-(--text-main) max-lg:bg-(--bg-card) max-lg:shadow-[0_10px_28px_-18px_rgba(42,37,37,0.35)]">
      <div className="relative aspect-[3/4] overflow-hidden bg-(--bg-secondary)">
        <Image
          src={item.image || "/logo.png"}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover opacity-55 grayscale-[35%]"
        />
        <span className="absolute left-2.5 top-2.5 bg-(--bg-card)/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[1.4px] text-(--text-light) backdrop-blur-sm">
          {badgeLabel}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          title={removeLabel}
          className="absolute right-2.5 top-2.5 grid size-8 cursor-pointer place-items-center rounded-full bg-(--bg-card)/95 text-(--text-main) transition-colors hover:bg-(--destructive) hover:text-white"
        >
          <X size={15} strokeWidth={1.7} />
        </button>
      </div>

      <div className="pt-4 max-lg:flex max-lg:flex-1 max-lg:flex-col max-lg:px-2.5 max-lg:pb-3 max-lg:pt-3 sm:max-lg:px-3.5 sm:max-lg:pb-4">
        <h3 className="truncate font-[family-name:var(--font-playfair)] text-[15px] font-semibold leading-snug text-(--text-light) sm:text-[17px]">
          {item.name}
        </h3>
        {item.subline ? <p className="mt-1 truncate text-xs text-(--text-light)/80 lg:text-[13px]">{item.subline}</p> : null}
        <p className="mt-2.5 text-[13px] font-medium text-(--text-light) sm:text-[15px]">
          {formatVnd(item.price, locale)}
        </p>
      </div>
    </article>
  );
}

/**
 * Trang Danh sách yêu thích:
 * - Đầu trang dùng chung `PageIntro` (breadcrumb + tiêu đề Playfair) đồng bộ toàn storefront.
 * - Khi có sản phẩm: thanh công cụ gọn + lưới 4 cột thoáng dùng chung `ProductCard` đồng bộ dữ liệu thật từ catalog.
 * - Khi trống: `EmptyState` tối giản với minh họa móc treo áo dài chuyển động nhẹ, 1 dòng ngắn và 1 nút duy nhất.
 */
export function WishlistExperience({ catalogProducts = null }: WishlistExperienceProps) {
  const {
    t,
    locale,
    isLoaded,
    totalCount,
    items,
    filterKey,
    setFilterKey,
    filterCounts,
    sortKey,
    setSortKey,
    handleRemoveItem,
    handleClearAll,
  } = useWishlist({ catalogProducts });

  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="font-[family-name:var(--font-lora)] text-(--text-main)">
        <PageIntro
          eyebrow={t("title")}
          title={t("title")}
          subtitle={totalCount > 0 ? t("subtitle") : null}
          className="mb-6 sm:mb-8"
        />

        {!isLoaded ? (
          <WishlistSkeleton />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {totalCount === 0 ? (
              <EmptyState
                key="empty"
                visual={<WishlistHangerVisual />}
                title={t("empty.title")}
                description={t("empty.description")}
                action={t("empty.action")}
              />
            ) : (
              <motion.div
                key="list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
              >
                <WishlistToolbar
                  totalCount={totalCount}
                  filterKey={filterKey}
                  filterCounts={filterCounts}
                  onFilterChange={setFilterKey}
                  sortKey={sortKey}
                  onSortChange={setSortKey}
                  onRequestClearAll={() => setClearDialogOpen(true)}
                  labels={{
                    itemCount: t("itemCount", { count: totalCount }),
                    filterLabel: t("filter.label"),
                    filterOptions: {
                      all: t("filter.all"),
                      ready: t("filter.ready"),
                      custom: t("filter.custom"),
                      sale: t("filter.sale"),
                    },
                    sort: t("sort.label"),
                    sortOptions: {
                      recent: t("sort.recent"),
                      priceAsc: t("sort.priceAsc"),
                      priceDesc: t("sort.priceDesc"),
                    },
                    clearAll: t("actions.clearAll"),
                  }}
                />

                <motion.div layout className={`mt-6 sm:mt-8 ${GRID_CLASS}`}>
                  <AnimatePresence mode="popLayout">
                    {items.map((item, index) => (
                      <motion.div
                        key={item.slug}
                        layout
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.25, ease: EASE } }}
                        transition={{
                          layout: { type: "spring", stiffness: 300, damping: 34 },
                          opacity: { duration: 0.35, delay: Math.min(index, 7) * 0.04 },
                          y: { duration: 0.45, delay: Math.min(index, 7) * 0.04, ease: EASE },
                        }}
                        className="relative"
                      >
                        {item.isUnavailable ? (
                          <UnavailableWishlistCard
                            item={item}
                            locale={locale}
                            badgeLabel={t("status.unavailable")}
                            removeLabel={t("actions.remove")}
                            onRemove={() => handleRemoveItem(item)}
                          />
                        ) : (
                          <div className="relative h-full">
                            {!item.available && item.purchaseType === "ready" ? (
                              <span className="pointer-events-none absolute left-2.5 top-2.5 z-10 bg-(--bg-card)/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[1.4px] text-(--text-light) backdrop-blur-sm">
                                {t("status.outOfStock")}
                              </span>
                            ) : null}

                            <ProductCard
                              imageSrc={item.image}
                              hoverImageSrc={item.hoverImage}
                              imageAlt={item.name}
                              name={item.name}
                              description={item.subline}
                              price={formatVnd(item.price, locale)}
                              priceValue={item.price}
                              originalPrice={item.originalPrice ? formatVnd(item.originalPrice, locale) : undefined}
                              originalPriceValue={item.originalPrice}
                              colorSwatches={item.colorSwatches}
                              sizes={item.sizes}
                              slug={item.slug}
                              purchaseType={item.purchaseType}
                              productHref={`/products/${item.slug}`}
                              chooseVariant={item.chooseVariant}
                              priority={index < 4}
                            />
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        <AppDialog
          open={clearDialogOpen}
          onOpenChange={setClearDialogOpen}
          size="sm"
          tone="danger"
          icon={Trash2}
          title={t("clearDialog.title")}
          description={t("clearDialog.description", { count: totalCount })}
          cancel={{ label: t("actions.cancel") }}
          confirm={{
            label: t("actions.confirmClear"),
            onClick: () => {
              setClearDialogOpen(false);
              handleClearAll();
            },
          }}
        />
      </div>
    </MotionConfig>
  );
}
