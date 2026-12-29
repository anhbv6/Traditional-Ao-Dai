"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { type CatalogCollection } from "@repo/shared/catalog";
import { cn } from "@/lib/utils";
import { type Locale } from "../types/products.types";

const EASE = [0.22, 1, 0.36, 1] as const;
const AUTO_ADVANCE_MS = 6500;

interface CollectionBannerCarouselProps {
  collections: CatalogCollection[];
  locale: Locale;
  activeCollectionSlug: string | null;
  onSelectCollection: (slug: string) => void;
  onClearCollection: () => void;
  headingAs?: "h1" | "h2";
  className?: string;
}

/**
 * Dải bìa Bộ sưu tập tối giản, hướng người dùng:
 * - Chỉ giữ 3 lớp thông tin thiết yếu: Mùa/Dịp (Lora 11px dịu) → Tên bộ sưu tập (Playfair 26–36px kem ấm #FAF7F4) →
 *   Mô tả ngắn (Lora 14px) + 1 liên kết khám phá gọn. Bỏ trạng thái, ngày đếm ngược và khung trang trí thừa.
 * - Tự động trượt nhẹ khi có >= 2 bộ sưu tập trong lịch mở bán; ảnh có hiệu ứng Ken Burns chậm.
 */
export function CollectionBannerCarousel({
  collections,
  locale,
  activeCollectionSlug,
  onSelectCollection,
  onClearCollection,
  headingAs = "h1",
  className,
}: CollectionBannerCarouselProps) {
  const HeadingTag = headingAs;
  const t = useTranslations("ProductsPage.header");
  const reduceMotion = useReducedMotion();

  const [manualState, setManualState] = useState<{ index: number; direction: 1 | -1 }>({
    index: 0,
    direction: 1,
  });
  const [isPaused, setIsPaused] = useState(false);

  const total = collections.length;

  // Khi khách đang lọc đúng 1 bộ sưu tập trong danh sách -> giữ cố định ở slide đó
  const lockedIndex = useMemo(() => {
    if (!activeCollectionSlug) return -1;
    return collections.findIndex((item) => item.slug === activeCollectionSlug);
  }, [activeCollectionSlug, collections]);

  const currentIndex = lockedIndex >= 0 ? lockedIndex : total > 0 ? manualState.index % total : 0;
  const direction = manualState.direction;

  const goTo = useCallback(
    (nextIndex: number, dir?: 1 | -1) => {
      if (total <= 1) return;
      const wrapped = ((nextIndex % total) + total) % total;
      setManualState((prev) => ({
        index: wrapped,
        direction: dir ?? (wrapped >= prev.index ? 1 : -1),
      }));
    },
    [total]
  );

  useEffect(() => {
    if (total <= 1 || lockedIndex >= 0 || isPaused || reduceMotion) return;
    const timer = window.setInterval(() => {
      setManualState((prev) => ({
        index: (prev.index + 1) % total,
        direction: 1,
      }));
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [total, lockedIndex, isPaused, reduceMotion]);

  if (total === 0) return null;

  const current = collections[currentIndex];
  const desktopImage = current.bannerImage || current.image;
  if (!desktopImage) return null;

  const mobileImage = current.bannerImageMobile || current.coverImageMobile || desktopImage;
  const title = current.name[locale];
  const description = current.description[locale]?.trim() || null;
  const season = current.season?.[locale]?.trim() || null;
  const isViewingThis = activeCollectionSlug === current.slug;

  const slideVariants = {
    enter: (dir: 1 | -1) => ({
      x: reduceMotion ? 0 : dir > 0 ? "4%" : "-4%",
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: 1 | -1) => ({
      x: reduceMotion ? 0 : dir > 0 ? "-4%" : "4%",
      opacity: 0,
    }),
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="region"
        aria-roledescription={total > 1 ? "carousel" : undefined}
        aria-label={t("collectionEyebrow")}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        className={cn(
          "relative h-[180px] overflow-hidden rounded-[2px] bg-[#1E1013] sm:h-[208px] lg:h-[224px]",
          className
        )}
      >
        {/* Ảnh nền trượt mượt kèm Ken Burns chậm */}
        <AnimatePresence initial={false} custom={direction} mode="sync">
          <motion.div
            key={current.slug}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.7, ease: EASE }}
            className="absolute inset-0"
          >
            <motion.div
              className="absolute inset-0"
              initial={reduceMotion ? false : { scale: 1.05 }}
              animate={{ scale: 1 }}
              transition={{ duration: 6.2, ease: EASE }}
            >
              {mobileImage && mobileImage !== desktopImage ? (
                <>
                  <Image
                    src={mobileImage}
                    alt={title}
                    fill
                    priority
                    sizes="100vw"
                    className="object-cover object-center sm:hidden"
                  />
                  <Image
                    src={desktopImage}
                    alt={title}
                    fill
                    priority
                    sizes="(min-width: 1536px) 1440px, 100vw"
                    className="hidden object-cover object-center sm:block"
                  />
                </>
              ) : (
                <Image
                  src={desktopImage}
                  alt={title}
                  fill
                  priority
                  sizes="(min-width: 1536px) 1440px, 100vw"
                  className="object-cover object-center"
                />
              )}
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Lớp phủ chuyển sắc ấm đơn giản: rõ chữ bên trái, giữ thoáng ảnh bên phải */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-r from-[#1A0E11]/82 via-[#1A0E11]/46 to-transparent"
        />

        {/* Nội dung tối giản 3 tầng chữ */}
        <div className="relative z-10 flex h-full items-end justify-between gap-6 px-6 py-5 sm:px-9 sm:py-7 lg:px-11">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.slug}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="flex max-w-lg flex-col"
            >
              {season ? (
                <p className="font-[family-name:var(--font-lora)] text-[11px] font-normal uppercase tracking-[0.2em] text-[#FAF7F4]/72">
                  {season}
                </p>
              ) : null}

              <HeadingTag className="mt-1.5 font-[family-name:var(--font-playfair)] text-[1.625rem] font-medium leading-[1.14] tracking-[-0.01em] text-[#FAF7F4] sm:text-[2rem] lg:text-[2.25rem]">
                {title}
              </HeadingTag>

              {description ? (
                <p className="mt-1.5 line-clamp-2 font-[family-name:var(--font-lora)] text-[13px] font-normal leading-[1.6] text-[#FAF7F4]/80 sm:text-sm">
                  {description}
                </p>
              ) : null}

              <div className="mt-3.5">
                {isViewingThis ? (
                  <button
                    type="button"
                    onClick={onClearCollection}
                    className="group/cta inline-flex cursor-pointer items-center gap-1.5 border-b border-[#FAF7F4]/45 pb-0.5 font-[family-name:var(--font-lora)] text-[13px] font-medium tracking-[0.02em] text-[#FAF7F4] transition-colors hover:border-[#FAF7F4]"
                  >
                    <span>{t("viewAllProducts")}</span>
                    <ArrowRight
                      size={13}
                      strokeWidth={1.6}
                      className="transition-transform duration-300 group-hover/cta:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectCollection(current.slug)}
                    className="group/cta inline-flex cursor-pointer items-center gap-1.5 border-b border-[#FAF7F4]/50 pb-0.5 font-[family-name:var(--font-lora)] text-[13px] font-medium tracking-[0.02em] text-[#FAF7F4] transition-colors hover:border-[#FAF7F4]"
                  >
                    <span>{t("exploreCollection")}</span>
                    <ArrowRight
                      size={13}
                      strokeWidth={1.6}
                      className="transition-transform duration-300 group-hover/cta:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Điều khiển slide tinh gọn (chỉ hiện khi có >= 2 bộ sưu tập) */}
          {total > 1 ? (
            <div className="flex shrink-0 items-center gap-3">
              <div className="flex items-center gap-1.5" role="tablist" aria-label={t("collectionEyebrow")}>
                {collections.map((item, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={t("goToCollection", { name: item.name[locale] })}
                      onClick={() => goTo(idx, idx > currentIndex ? 1 : -1)}
                      className="group/dot relative flex h-5 cursor-pointer items-center"
                    >
                      <span
                        className={cn(
                          "relative block h-[1.5px] overflow-hidden rounded-full transition-all duration-300",
                          isActive ? "w-7 bg-[#FAF7F4]/30" : "w-3 bg-[#FAF7F4]/35 group-hover/dot:bg-[#FAF7F4]/70"
                        )}
                      >
                        {isActive ? (
                          <motion.span
                            key={`progress-${current.slug}-${isPaused ? "p" : "r"}`}
                            className="absolute inset-y-0 left-0 bg-[#FAF7F4]"
                            initial={{ width: "0%" }}
                            animate={{ width: "100%" }}
                            transition={{
                              duration:
                                isPaused || lockedIndex >= 0 || reduceMotion ? 0.2 : AUTO_ADVANCE_MS / 1000,
                              ease: "linear",
                            }}
                          />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => goTo(currentIndex - 1, -1)}
                  aria-label={t("prevCollection")}
                  className="grid size-7 cursor-pointer place-items-center text-[#FAF7F4]/75 transition-colors hover:text-[#FAF7F4]"
                >
                  <ChevronLeft size={16} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(currentIndex + 1, 1)}
                  aria-label={t("nextCollection")}
                  className="grid size-7 cursor-pointer place-items-center text-[#FAF7F4]/75 transition-colors hover:text-[#FAF7F4]"
                >
                  <ChevronRight size={16} strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </MotionConfig>
  );
}
