"use client";

import React, { useState } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { AlertCircle, ArrowRight, Trash2 } from "lucide-react";
import { formatVnd } from "@repo/shared";
import { type CatalogProduct } from "@repo/shared/catalog";
import { ActionButton } from "@/components/shared/ActionButton";
import { ActionLink } from "@/components/shared/ActionLink";
import { AppDialog } from "@/components/shared/AppDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageIntro } from "@/components/shared/PageIntro";
import { Checkbox } from "@/components/ui/checkbox";
import { useCart } from "../hooks/useCart";
import { CartItemList } from "./CartItemList";
import { CartPromoSection } from "./CartPromoSection";
import { CartSummary } from "./CartSummary";

const EASE = [0.22, 1, 0.36, 1] as const;

interface CartExperienceProps {
  /** Catalog công khai từ server để đối chiếu tình trạng còn hàng / ngừng bán trước khi sang thanh toán */
  catalogProducts?: CatalogProduct[] | null;
}

/**
 * Minh họa túi vải lụa tối giản bằng nét mảnh cho trạng thái giỏ hàng trống:
 * quai túi cong tự vẽ, chiếc túi đung đưa nhẹ nhàng theo đúng phong cách Wishlist & 404.
 */
function CartBagVisual() {
  const reduceMotion = Boolean(useReducedMotion());

  return (
    <svg
      viewBox="0 0 132 116"
      fill="none"
      aria-hidden="true"
      className="h-24 w-28 text-(--primary-ink) sm:h-28 sm:w-32"
    >
      <ellipse cx="66" cy="105" rx="34" ry="4.5" fill="var(--border)" opacity="0.55" />

      <motion.g
        style={{ transformOrigin: "66px 26px" }}
        animate={reduceMotion ? undefined : { rotate: [-1.8, 1.8, -1.8] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <motion.path
          d="M48 38 V28 C48 18, 84 18, 84 28 V38"
          stroke="var(--accent-color)"
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: EASE }}
        />

        <motion.path
          d="M32 38 H100 L105 94 C105.4 97.5, 102.6 100, 99 100 H33 C29.4 100, 26.6 97.5, 27 94 Z"
          stroke="currentColor"
          strokeOpacity="0.82"
          strokeWidth="1.4"
          strokeLinejoin="round"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.05, delay: 0.1, ease: EASE }}
        />

        <line x1="34" y1="49" x2="98" y2="49" stroke="var(--border)" strokeWidth="1.1" />
        <motion.path
          d="M66 64 L72 70 L66 76 L60 70 Z"
          stroke="var(--primary-color)"
          strokeWidth="1.35"
          initial={{ opacity: reduceMotion ? 1 : 0 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: [0.55, 1, 0.55] }}
          transition={
            reduceMotion
              ? { duration: 0.3 }
              : { duration: 3.8, delay: 0.4, repeat: Infinity, ease: "easeInOut" }
          }
        />
      </motion.g>
    </svg>
  );
}

/** Khung chờ khi giỏ đang nạp từ localStorage — tránh chớp trạng thái "trống" */
function CartSkeleton() {
  return (
    <div
      className="grid animate-pulse gap-8 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-12"
      aria-hidden="true"
    >
      <div className="border-t border-(--border)">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-(--border) py-4">
            <div className="size-5 bg-(--bg-secondary)" />
            <div className="aspect-[3/4] w-[76px] bg-(--bg-secondary)" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 bg-(--bg-secondary)" />
              <div className="h-3.5 w-1/3 bg-(--bg-secondary)" />
            </div>
          </div>
        ))}
      </div>
      <div className="hidden h-72 bg-(--bg-secondary)/70 lg:block" />
    </div>
  );
}

/**
 * Trang Giỏ hàng chuẩn khung storefront (`Container` chuẩn + `PageIntro`):
 * - Mỗi dòng sản phẩm có checkbox chọn riêng; chỉ các sản phẩm được tick mới tính tiền và đi thanh toán.
 * - Dòng sản phẩm sắp ngang gọn trên desktop (Checkbox · Ảnh · Thông tin · Số lượng · Thành tiền · Xóa).
 */
export function CartExperience({ catalogProducts = null }: CartExperienceProps) {
  const {
    t,
    locale,
    isLoaded,
    cartItems,
    purchasableCount,
    blockingCount,
    selectedSet,
    selectedCount,
    allSelected,
    toggleSelectItem,
    toggleSelectAll,
    syncSelectionForCheckout,
    totals,
    hasCustomItems,
    promoCode,
    setPromoCode,
    promoError,
    activeDiscount,
    promoDescription,
    handleApplyPromo,
    handleRemovePromo,
    handleQuantityChange,
    handleRemoveItem,
    handleRemoveBlockingItems,
    handleClearAll,
  } = useCart({ catalogProducts });

  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const hasItems = isLoaded && cartItems.length > 0;

  const summary = (
    <CartSummary
      totals={totals}
      activeDiscount={activeDiscount}
      locale={locale}
      hasCustomItems={hasCustomItems}
      selectedCount={selectedCount}
      onBeforeCheckout={syncSelectionForCheckout}
      promoSlot={
        <CartPromoSection
          promoCode={promoCode}
          setPromoCode={setPromoCode}
          handleApplyPromo={handleApplyPromo}
          handleRemovePromo={handleRemovePromo}
          promoError={promoError}
          activeDiscount={activeDiscount}
          promoDescription={promoDescription}
        />
      }
    />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className={`font-[family-name:var(--font-lora)] text-(--text-main) ${hasItems ? "pb-20 lg:pb-0" : ""}`}>
        <PageIntro
          eyebrow={t("title")}
          title={t("title")}
          subtitle={hasItems ? t("subtitle") : null}
          className="mb-6 sm:mb-8"
        />

        {!isLoaded ? (
          <CartSkeleton />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {cartItems.length === 0 ? (
              <EmptyState
                key="empty"
                visual={<CartBagVisual />}
                title={t("empty.title")}
                description={t("empty.description")}
                action={t("empty.action")}
              />
            ) : (
              <motion.div
                key="cart"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-12"
              >
                <section aria-label={t("columns.product")} className="min-w-0">
                  {blockingCount > 0 ? (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-(--destructive)/30 bg-(--destructive)/5 px-4 py-3 text-xs text-(--text-main)">
                      <p className="flex items-center gap-2">
                        <AlertCircle size={15} strokeWidth={1.7} className="shrink-0 text-(--destructive)" />
                        <span>{t("blockingBanner.message", { count: blockingCount })}</span>
                      </p>
                      <button
                        type="button"
                        onClick={handleRemoveBlockingItems}
                        className="cursor-pointer font-semibold text-(--destructive) underline-offset-4 hover:underline"
                      >
                        {t("blockingBanner.removeAll")}
                      </button>
                    </div>
                  ) : null}

                  {/* Thanh chọn tất cả + Xóa giỏ hàng */}
                  <div className="flex items-center justify-between gap-3 pb-3">
                    <label className="inline-flex cursor-pointer items-center gap-3 select-none">
                      <Checkbox
                        checked={allSelected}
                        disabled={purchasableCount === 0}
                        onCheckedChange={toggleSelectAll}
                      />
                      <span className="text-xs font-medium text-(--text-main) sm:text-[13px]">
                        {t("selection.selectAll", { selected: selectedCount, total: purchasableCount })}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setClearDialogOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--destructive)"
                    >
                      <Trash2 size={14} strokeWidth={1.6} />
                      <span>{t("actions.clearAll")}</span>
                    </button>
                  </div>

                  <CartItemList
                    cartItems={cartItems}
                    selectedSet={selectedSet}
                    locale={locale}
                    onToggleSelect={toggleSelectItem}
                    handleQuantityChange={handleQuantityChange}
                    handleRemoveItem={handleRemoveItem}
                  />

                  {/* Mobile / tablet: tóm tắt nằm dưới danh sách */}
                  <div className="mt-8 lg:hidden">{summary}</div>
                </section>

                {/* Desktop: tóm tắt ghim cố định gọn theo chiều cao nội dung */}
                <aside className="hidden lg:sticky lg:top-[calc(var(--site-header-h)+1.5rem)] lg:block">
                  {summary}
                </aside>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Thanh thanh toán cố định đáy màn hình (mobile / tablet) */}
        <AnimatePresence>
          {hasItems ? (
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.35, ease: EASE }}
              className="fixed inset-x-0 bottom-0 z-40 border-t border-(--border) bg-(--bg-card)/95 px-(--page-gutter) py-3 backdrop-blur lg:hidden"
            >
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[1.8px] text-(--text-light)">{t("summary.mobileTotal")}</p>
                  <p className="font-[family-name:var(--font-playfair)] text-lg font-semibold tabular-nums text-(--primary-ink)">
                    {formatVnd(totals.total, locale)}
                  </p>
                </div>
                {selectedCount === 0 || totals.totalQuantity === 0 ? (
                  <ActionButton type="button" variant="disabled" size="md" disabled className="shrink-0">
                    {t("mini.checkout")}
                  </ActionButton>
                ) : (
                  <ActionLink
                    href="/checkout"
                    onClick={syncSelectionForCheckout}
                    variant="confirm"
                    size="md"
                    icon={<ArrowRight />}
                    iconPosition="end"
                    className="shrink-0"
                  >
                    {t("summary.checkoutWithCount", { count: totals.totalQuantity })}
                  </ActionLink>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <AppDialog
          open={clearDialogOpen}
          onOpenChange={setClearDialogOpen}
          size="sm"
          tone="danger"
          title={t("clearDialog.title")}
          description={t("clearDialog.description", { count: cartItems.length })}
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

export default CartExperience;
