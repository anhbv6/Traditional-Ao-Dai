"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useLenis } from "lenis/react";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Layers,
  Loader2,
  PackageSearch,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { formatVnd, type Locale } from "@repo/shared";
import {
  SEARCH_MAX_LENGTH,
  SEARCH_MIN_LENGTH,
  type SearchIntent,
  type SearchProductItem,
} from "@repo/shared/search";
import {
  fetchHeaderSearch,
  getHighlightParts,
  trackHeaderSearch,
  useSearchHistoryStore,
} from "@/features/products";
import { useWishlistStore } from "@/features/wishlist";
import { useCartStore } from "@/features/cart";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const DEBOUNCE_MS = 240;

type SearchOverlayProps = {
  label: string;
  placeholder: string;
};

type NavigableTarget = {
  key: string;
  href: string;
  recordQuery?: string;
};

/** Tô đậm phần khớp từ khóa (không phân biệt dấu tiếng Việt) */
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  return (
    <>
      {getHighlightParts(text, query).map((part, index) =>
        part.match ? (
          <mark key={index} className="bg-transparent font-semibold text-(--primary-ink)">
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        )
      )}
    </>
  );
}

/** Dòng sản phẩm theo hệ cỡ chữ thống nhất: tên 14px Playfair · mô tả 12px · giá 13px */
function ProductSuggestionRow({
  product,
  locale,
  query,
  isActive,
  id,
  onHover,
  onNavigate,
  customBadge,
  outOfStockBadge,
}: {
  product: SearchProductItem;
  locale: Locale;
  query: string;
  isActive: boolean;
  id?: string;
  onHover?: () => void;
  onNavigate: () => void;
  customBadge: string;
  outOfStockBadge: string;
}) {
  const imageSrc = product.image || "/logo.png";
  const metaText = [product.materialName, product.categoryName].filter(Boolean).join(" · ");

  return (
    <li id={id} role={id ? "option" : undefined} aria-selected={id ? isActive : undefined}>
      <Link
        href={`/products/${product.slug}`}
        onClick={onNavigate}
        onMouseEnter={onHover}
        tabIndex={id ? -1 : undefined}
        className={cn(
          "flex items-center gap-3.5 rounded-[3px] px-2.5 py-2 transition-colors duration-200 hover:bg-(--bg-secondary)/75",
          isActive && "bg-(--bg-secondary)"
        )}
      >
        <span className="relative aspect-[3/4] w-11 shrink-0 overflow-hidden bg-(--bg-secondary)">
          <Image src={imageSrc} alt="" fill sizes="44px" className="object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-(family-name:--font-playfair) text-sm font-medium leading-snug text-(--text-main)">
            <Highlight text={product.name} query={query} />
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs leading-5 text-(--text-light)">
            {product.saleMode === "CUSTOM" || product.isCustomFit ? (
              <span className="shrink-0 rounded-[2px] bg-(--primary-color)/10 px-1.5 py-px text-[11px] font-medium text-(--primary-ink)">
                {customBadge}
              </span>
            ) : null}
            {!product.available ? (
              <span className="shrink-0 rounded-[2px] border border-(--border) px-1.5 py-px text-[11px] font-medium text-(--text-light)">
                {outOfStockBadge}
              </span>
            ) : null}
            {metaText ? <Highlight text={metaText} query={query} /> : null}
          </span>
        </span>
        <span className="shrink-0 text-right leading-tight">
          <span className="block text-[13px] font-semibold tabular-nums text-(--primary-ink)">
            {formatVnd(product.price, locale)}
          </span>
          {product.originalPrice ? (
            <span className="mt-0.5 block text-xs tabular-nums text-(--text-light)/70 line-through">
              {formatVnd(product.originalPrice, locale)}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

/**
 * Tìm kiếm toàn cục & gợi ý cá nhân hóa trên Header (`GET /api/search`):
 * - Từ khóa phổ biến lấy 100% từ dữ liệu thật (Redis xu hướng 7 ngày + tín hiệu thực của danh mục/BST/chất liệu).
 * - Gợi ý sản phẩm dùng thuật toán lai (doanh số + đánh giá Bayesian + độ mới + Sale + sở thích từ Wishlist/Giỏ/Lịch sử).
 * - Hệ cỡ chữ 4 bậc gọn rõ: Input (18–20px) → Tên/Mục (14px) → Giá (13px) → Tiêu đề nhóm & phụ (12px).
 */
export function SearchOverlay({ label, placeholder }: SearchOverlayProps) {
  const t = useTranslations("Common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const lenis = useLenis();
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [active, setActive] = useState({ query: "", index: -1 });

  const openPanel = () => {
    setHasOpened(true);
    setOpen(true);
  };

  const trimmed = query.trim();
  const canSearch = trimmed.length >= SEARCH_MIN_LENGTH;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  const history = useSearchHistoryStore((state) => state.queries);
  const { add: addHistory, remove: removeHistory, clear: clearHistory } = useSearchHistoryStore.getState();
  const wishlistItems = useWishlistStore((state) => state.items);
  const cartItems = useCartStore((state) => state.items);

  // Tín hiệu cá nhân hóa gửi lên thuật toán gợi ý ở BE
  const recentSignals = useMemo(() => history.slice(0, 4), [history]);
  const cartSlugs = useMemo(() => [...new Set(cartItems.map((item) => item.slug))].slice(0, 6), [cartItems]);
  const contextSlugs = useMemo(
    () =>
      [...new Set([...wishlistItems.map((item) => item.slug), ...cartItems.map((item) => item.slug)])].slice(0, 8),
    [wishlistItems, cartItems]
  );

  // 1. Chế độ khám phá (từ khóa xu hướng thật + 4 sản phẩm gợi ý cá nhân hóa/nổi bật)
  const discoveryQuery = useQuery({
    queryKey: ["header-search", "discovery", locale, recentSignals, contextSlugs, cartSlugs],
    queryFn: ({ signal }) =>
      fetchHeaderSearch(
        { locale, recent: recentSignals, context: contextSlugs, exclude: cartSlugs },
        signal
      ),
    enabled: hasOpened,
    placeholderData: keepPreviousData,
    staleTime: 45_000,
  });

  // 2. Kết quả tìm kiếm đa thực thể phía BE khi đủ >= 2 ký tự
  const isSearchEnabled = open && debouncedQuery.length >= SEARCH_MIN_LENGTH;
  const searchQuery = useQuery({
    queryKey: ["header-search", "query", locale, debouncedQuery, recentSignals, contextSlugs, cartSlugs],
    queryFn: ({ signal }) =>
      fetchHeaderSearch(
        { q: debouncedQuery, locale, recent: recentSignals, context: contextSlugs, exclude: cartSlugs },
        signal
      ),
    enabled: isSearchEnabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  });

  const discoveryData = discoveryQuery.data;
  const searchData = canSearch ? searchQuery.data : undefined;
  const isSearchPending =
    canSearch &&
    (debouncedQuery !== trimmed || (searchQuery.isFetching && searchData?.query !== debouncedQuery));
  const isSearchInitialLoading = canSearch && !searchData && (searchQuery.isPending || debouncedQuery !== trimmed);

  // 100% từ khóa thật từ BE — không dùng danh sách mock
  const popularKeywords = searchData?.popularKeywords.length
    ? searchData.popularKeywords
    : (discoveryData?.popularKeywords ?? []);
  const featuredProducts = useMemo(
    () => (searchData?.featuredProducts.length ? searchData.featuredProducts : (discoveryData?.featuredProducts ?? [])),
    [discoveryData, searchData]
  );
  const isPersonalized = Boolean(searchData?.featuredProducts.length ? searchData.personalized : discoveryData?.personalized);

  const navigableItems = useMemo<NavigableTarget[]>(() => {
    // Chế độ khám phá: vẫn hỗ trợ dùng phím ↑/↓ mở nhanh 4 sản phẩm gợi ý
    if (!canSearch) {
      return featuredProducts.map((product) => ({
        key: `featured:${product.slug}`,
        href: `/products/${product.slug}`,
      }));
    }
    if (!searchData) return [];
    const list: NavigableTarget[] = [];

    if (searchData.intent?.kind === "ORDER_TRACKING") {
      list.push({ key: "intent-order", href: "/track-order" });
    } else if (searchData.intent?.kind === "BESPOKE_CUSTOM") {
      list.push({ key: "intent-custom", href: "/custom" });
    }

    for (const product of searchData.products) {
      list.push({
        key: `product:${product.slug}`,
        href: `/products/${product.slug}`,
        recordQuery: trimmed,
      });
    }
    for (const material of searchData.materials) {
      list.push({
        key: `material:${material.code}`,
        href: `/fabrics?fabric=${encodeURIComponent(material.code)}`,
        recordQuery: trimmed,
      });
    }
    for (const article of searchData.articles) {
      list.push({
        key: `article:${article.slug}`,
        href: `/news/${article.slug}`,
        recordQuery: trimmed,
      });
    }
    return list;
  }, [canSearch, featuredProducts, searchData, trimmed]);

  const activeIndex = active.query === trimmed && active.index < navigableItems.length ? active.index : -1;
  const activeKey = activeIndex >= 0 ? navigableItems[activeIndex]?.key : null;

  const close = () => {
    setOpen(false);
    setQuery("");
    setDebouncedQuery("");
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isTyping =
        target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
      const isShortcut =
        (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !isTyping);
      if (!isShortcut) return;
      event.preventDefault();
      setHasOpened(true);
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("is-scroll-locked");
    lenis?.stop();
    return () => {
      document.documentElement.classList.remove("is-scroll-locked");
      lenis?.start();
    };
  }, [open, lenis]);

  const recordConfirmedSearch = (keyword: string) => {
    const clean = keyword.trim();
    if (!clean) return;
    addHistory(clean);
    trackHeaderSearch(clean, locale);
  };

  const goToResults = (value: string) => {
    const keyword = value.trim();
    if (!keyword) return;
    recordConfirmedSearch(keyword);
    close();
    router.push(`/products?q=${encodeURIComponent(keyword)}#product-list`);
  };

  const navigateTarget = (target: NavigableTarget) => {
    if (target.recordQuery) recordConfirmedSearch(target.recordQuery);
    close();
    router.push(target.href);
  };

  const fillQuery = (value: string) => {
    setQuery(value);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (navigableItems.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (activeIndex + step + navigableItems.length + 1) % (navigableItems.length + 1);
      const resolvedIndex = next === navigableItems.length ? -1 : next;
      setActive({ query: trimmed, index: resolvedIndex });
      if (resolvedIndex >= 0) {
        document.getElementById(`${listboxId}-${resolvedIndex}`)?.scrollIntoView({ block: "nearest" });
      }
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (activeIndex >= 0 && navigableItems[activeIndex]) {
      navigateTarget(navigableItems[activeIndex]);
      return;
    }
    if (searchData?.intent?.kind === "ORDER_TRACKING") {
      close();
      router.push("/track-order");
      return;
    }
    goToResults(query);
  };

  const indexOfKey = (key: string) => navigableItems.findIndex((item) => item.key === key);

  const renderIntentBanner = (intent: SearchIntent) => {
    if (intent.kind === "ORDER_TRACKING") {
      const idx = indexOfKey("intent-order");
      const isSelected = activeKey === "intent-order";
      return (
        <Link
          id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
          href="/track-order"
          onClick={close}
          onMouseEnter={() => setActive({ query: trimmed, index: idx })}
          className={cn(
            "flex items-center justify-between gap-3 rounded-[3px] border border-(--primary-color)/30 bg-(--primary-color)/[0.05] px-4 py-3 transition-colors hover:border-(--primary-color)",
            isSelected && "border-(--primary-color) bg-(--primary-color)/10"
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <PackageSearch size={18} strokeWidth={1.6} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-(--text-main)">
                {t("searchPanel.intentOrderTitle", { code: intent.code })}
              </span>
              <span className="block text-xs text-(--text-light)">{t("searchPanel.intentOrderHint")}</span>
            </span>
          </span>
          <ArrowRight size={15} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
        </Link>
      );
    }

    const idx = indexOfKey("intent-custom");
    const isSelected = activeKey === "intent-custom";
    return (
      <Link
        id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
        href="/custom"
        onClick={close}
        onMouseEnter={() => setActive({ query: trimmed, index: idx })}
        className={cn(
          "flex items-center justify-between gap-3 rounded-[3px] border border-(--border) bg-(--bg-secondary)/60 px-4 py-2.5 transition-colors hover:border-(--primary-color)",
          isSelected && "border-(--primary-color) bg-(--bg-secondary)"
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Scissors size={16} strokeWidth={1.6} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-(--text-main)">{t("searchPanel.intentCustomTitle")}</span>
            <span className="block text-xs text-(--text-light)">{t("searchPanel.intentCustomHint")}</span>
          </span>
        </span>
        <ArrowRight size={15} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
      </Link>
    );
  };

  const keywordChips =
    popularKeywords.length > 0 ? (
      <ul className="flex flex-wrap gap-2">
        {popularKeywords.map((keyword) => (
          <li key={keyword}>
            <button
              type="button"
              onClick={() => fillQuery(keyword)}
              className="cursor-pointer rounded-[3px] border border-(--border) bg-(--bg-card) px-3 py-1.5 text-[13px] font-normal text-(--text-main) transition-colors duration-200 hover:border-(--primary-color) hover:bg-(--primary-color) hover:text-white"
            >
              {keyword}
            </button>
          </li>
        ))}
      </ul>
    ) : null;

  /** Tiêu đề nhóm 12px chữ thường chuẩn, dễ đọc và đồng nhất toàn dự án */
  const sectionTitle = "mb-2.5 text-xs font-medium text-(--text-light)";

  const hasQuickLinks = Boolean(
    searchData && (searchData.categories.length > 0 || searchData.collections.length > 0)
  );
  const hasSecondaryGroups = Boolean(
    searchData && (searchData.materials.length > 0 || searchData.articles.length > 0)
  );
  const hasAnySearchResult = Boolean(searchData && (searchData.totalMatches > 0 || searchData.intent));

  const panel = (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open ? (
          <>
            <motion.div
              key="search-backdrop"
              aria-hidden="true"
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="fixed inset-0 z-[80] bg-(--bg-inverse)/45 backdrop-blur-[2px]"
            />
            <motion.div
              key="search-panel"
              role="dialog"
              aria-modal="true"
              aria-label={label}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  close();
                }
              }}
              initial={{ y: "-100%" }}
              animate={{ y: 0 }}
              exit={{ y: "-100%", transition: { duration: 0.32, ease: EASE } }}
              transition={{ duration: 0.45, ease: EASE }}
              className="fixed inset-x-0 top-0 z-[81] flex max-h-[88dvh] flex-col border-b border-(--border) bg-(--bg-main) font-(family-name:--font-lora) text-(--text-main) shadow-[0_24px_48px_-24px_rgba(42,37,37,0.35)]"
            >
              <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-col px-5 sm:px-8">
                {/* Ô nhập tìm kiếm (18–20px cân đối) */}
                <form
                  role="search"
                  onSubmit={handleSubmit}
                  noValidate
                  className="group/input relative flex items-center gap-3 py-4 sm:py-5"
                >
                  {isSearchPending ? (
                    <Loader2 size={18} strokeWidth={1.7} className="shrink-0 animate-spin text-(--primary-ink)" aria-hidden="true" />
                  ) : (
                    <Search size={18} strokeWidth={1.6} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
                  )}
                  <input
                    ref={inputRef}
                    autoFocus
                    type="text"
                    role="combobox"
                    aria-expanded={navigableItems.length > 0}
                    aria-controls={listboxId}
                    aria-autocomplete="list"
                    aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
                    aria-label={label}
                    value={query}
                    maxLength={SEARCH_MAX_LENGTH}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    className="min-w-0 flex-1 bg-transparent font-(family-name:--font-playfair) text-lg font-medium text-(--text-main) outline-none placeholder:font-normal placeholder:text-(--text-light)/55 sm:text-xl"
                  />
                  <AnimatePresence>
                    {query ? (
                      <motion.button
                        type="button"
                        onClick={() => fillQuery("")}
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        className="shrink-0 cursor-pointer px-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--primary-ink)"
                      >
                        {t("searchPanel.clear")}
                      </motion.button>
                    ) : null}
                  </AnimatePresence>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t("searchPanel.close")}
                    className="grid size-8 shrink-0 cursor-pointer place-items-center text-(--text-light) transition-colors hover:text-(--text-main)"
                  >
                    <X size={18} strokeWidth={1.6} />
                  </button>
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-(--border)" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-(--primary-color) transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within/input:scale-x-100"
                  />
                </form>

                {/* Thân nội dung */}
                <div data-lenis-prevent className="min-h-0 overflow-y-auto overscroll-contain pb-2 pt-5">
                  {!canSearch ? (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="space-y-6"
                    >
                      {trimmed.length > 0 ? (
                        <p className="text-xs text-(--text-light)">
                          {t("searchPanel.minChars", { min: SEARCH_MIN_LENGTH })}
                        </p>
                      ) : null}

                      {/* Hàng trên: Lịch sử tìm kiếm + Từ khóa phổ biến thật */}
                      {history.length > 0 || popularKeywords.length > 0 || discoveryQuery.isPending ? (
                        <div className={cn("grid gap-6", history.length > 0 && "md:grid-cols-2 md:gap-8")}>
                          {history.length > 0 ? (
                            <section>
                              <div className="mb-2.5 flex items-baseline justify-between">
                                <h2 className="text-xs font-medium text-(--text-light)">{t("searchPanel.recent")}</h2>
                                <button
                                  type="button"
                                  onClick={clearHistory}
                                  className="cursor-pointer text-xs text-(--text-light) transition-colors hover:text-(--destructive)"
                                >
                                  {t("searchPanel.clearRecent")}
                                </button>
                              </div>
                              <ul className="space-y-0.5">
                                {history.map((item) => (
                                  <li key={item} className="group flex items-center rounded-[3px] hover:bg-(--bg-secondary)/60">
                                    <button
                                      type="button"
                                      onClick={() => fillQuery(item)}
                                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-2 py-1.5 text-left text-[13px] text-(--text-main) transition-colors hover:text-(--primary-ink)"
                                    >
                                      <Clock3 size={13} strokeWidth={1.6} className="shrink-0 text-(--text-light)" />
                                      <span className="truncate">{item}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeHistory(item)}
                                      aria-label={t("searchPanel.removeRecent", { query: item })}
                                      className="grid size-7 shrink-0 cursor-pointer place-items-center text-(--text-light) transition-[opacity,color] hover:text-(--destructive) lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                                    >
                                      <X size={13} />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </section>
                          ) : null}

                          {popularKeywords.length > 0 ? (
                            <section>
                              <h2 className={sectionTitle}>{t("searchPanel.popular")}</h2>
                              {keywordChips}
                            </section>
                          ) : discoveryQuery.isPending ? (
                            <section>
                              <h2 className={sectionTitle}>{t("searchPanel.popular")}</h2>
                              <div className="flex animate-pulse flex-wrap gap-2">
                                {Array.from({ length: 4 }, (_, i) => (
                                  <span key={i} className="h-8 w-24 rounded-[3px] bg-(--bg-secondary)" />
                                ))}
                              </div>
                            </section>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Hàng dưới: 4 sản phẩm gợi ý dạng lưới 2 cột cân đối */}
                      {featuredProducts.length > 0 ? (
                        <section>
                          <h2 className={sectionTitle}>
                            {isPersonalized ? t("searchPanel.recommended") : t("searchPanel.featured")}
                          </h2>
                          <ul id={listboxId} role="listbox" aria-label={t("searchPanel.featured")} className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                            {featuredProducts.map((product) => {
                              const key = `featured:${product.slug}`;
                              const idx = indexOfKey(key);
                              return (
                                <ProductSuggestionRow
                                  key={product.slug}
                                  id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
                                  product={product}
                                  locale={locale}
                                  query=""
                                  isActive={activeKey === key}
                                  onHover={() => setActive({ query: trimmed, index: idx })}
                                  onNavigate={close}
                                  customBadge={t("searchPanel.custom")}
                                  outOfStockBadge={t("searchPanel.outOfStock")}
                                />
                              );
                            })}
                          </ul>
                        </section>
                      ) : discoveryQuery.isPending ? (
                        <div className="grid animate-pulse gap-x-6 gap-y-2 sm:grid-cols-2">
                          {Array.from({ length: 4 }, (_, i) => (
                            <div key={i} className="flex items-center gap-3.5 px-2.5 py-2">
                              <div className="aspect-[3/4] w-11 shrink-0 bg-(--bg-secondary)" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3.5 w-3/4 bg-(--bg-secondary)" />
                                <div className="h-3 w-1/2 bg-(--bg-secondary)" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </motion.div>
                  ) : searchQuery.isError && !searchData ? (
                    <div className="flex flex-col items-start gap-3 py-4">
                      <p className="text-sm text-(--text-main)">{t("searchPanel.errorTitle")}</p>
                      <button
                        type="button"
                        onClick={() => void searchQuery.refetch()}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[3px] border border-(--border) px-3.5 text-xs font-medium text-(--primary-ink) transition-colors hover:border-(--primary-color)"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        {t("searchPanel.retry")}
                      </button>
                    </div>
                  ) : isSearchInitialLoading ? (
                    <div className="grid animate-pulse gap-x-6 gap-y-2 sm:grid-cols-2">
                      {Array.from({ length: 4 }, (_, index) => (
                        <div key={index} className="flex items-center gap-3.5 px-2.5 py-2">
                          <div className="aspect-[3/4] w-11 shrink-0 bg-(--bg-secondary)" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3.5 w-3/4 bg-(--bg-secondary)" />
                            <div className="h-3 w-1/2 bg-(--bg-secondary)" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : !hasAnySearchResult ? (
                    <div className="space-y-6">
                      <div>
                        <p className="font-(family-name:--font-playfair) text-base font-medium text-(--text-main)">
                          {t("searchPanel.noResults", { query: trimmed })}
                        </p>
                        <p className="mt-1 text-xs text-(--text-light)">{t("searchPanel.noResultsHint")}</p>
                      </div>

                      {popularKeywords.length > 0 ? (
                        <section>
                          <h2 className={sectionTitle}>{t("searchPanel.popular")}</h2>
                          {keywordChips}
                        </section>
                      ) : null}

                      {featuredProducts.length > 0 ? (
                        <section>
                          <h2 className={sectionTitle}>
                            {isPersonalized ? t("searchPanel.recommended") : t("searchPanel.featured")}
                          </h2>
                          <ul id={listboxId} role="listbox" aria-label={t("searchPanel.featured")} className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                            {featuredProducts.map((product) => {
                              const key = `featured:${product.slug}`;
                              const idx = indexOfKey(key);
                              return (
                                <ProductSuggestionRow
                                  key={product.slug}
                                  id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
                                  product={product}
                                  locale={locale}
                                  query=""
                                  isActive={activeKey === key}
                                  onHover={() => setActive({ query: trimmed, index: idx })}
                                  onNavigate={close}
                                  customBadge={t("searchPanel.custom")}
                                  outOfStockBadge={t("searchPanel.outOfStock")}
                                />
                              );
                            })}
                          </ul>
                        </section>
                      ) : null}
                    </div>
                  ) : (
                    <div id={listboxId} role="listbox" aria-label={t("searchPanel.results")} className="space-y-5">
                      {/* Lối tắt ngữ cảnh (Tra cứu đơn hàng / May đo riêng) */}
                      {searchData?.intent ? renderIntentBanner(searchData.intent) : null}

                      {/* Danh mục & Bộ sưu tập khớp */}
                      {hasQuickLinks && searchData ? (
                        <section>
                          <h2 className={sectionTitle}>{t("searchPanel.quickLinks")}</h2>
                          <div className="flex flex-wrap gap-2">
                            {searchData.categories.map((cat) => (
                              <Link
                                key={`cat-${cat.slug}`}
                                href={`/products?category=${encodeURIComponent(cat.slug)}#product-list`}
                                onClick={() => {
                                  recordConfirmedSearch(trimmed);
                                  close();
                                }}
                                className="inline-flex items-center gap-1.5 rounded-[3px] border border-(--border) bg-(--bg-card) px-3 py-1.5 text-[13px] text-(--text-main) transition-colors hover:border-(--primary-color) hover:text-(--primary-ink)"
                              >
                                <Highlight text={cat.name} query={trimmed} />
                                <span className="text-xs tabular-nums text-(--text-light)">({cat.productCount})</span>
                              </Link>
                            ))}
                            {searchData.collections.map((col) => (
                              <Link
                                key={`col-${col.slug}`}
                                href={`/products?collection=${encodeURIComponent(col.slug)}#product-list`}
                                onClick={() => {
                                  recordConfirmedSearch(trimmed);
                                  close();
                                }}
                                className="inline-flex items-center gap-1.5 rounded-[3px] border border-(--primary-color)/35 bg-(--primary-color)/[0.05] px-3 py-1.5 text-[13px] text-(--primary-ink) transition-colors hover:border-(--primary-color) hover:bg-(--primary-color) hover:text-white"
                              >
                                <Sparkles size={13} strokeWidth={1.7} aria-hidden="true" />
                                <Highlight text={col.name} query={trimmed} />
                              </Link>
                            ))}
                          </div>
                        </section>
                      ) : null}

                      {/* Sản phẩm gợi ý */}
                      {searchData && searchData.products.length > 0 ? (
                        <section>
                          <div className="mb-2.5 flex items-baseline justify-between gap-4">
                            <h2 className="text-xs font-medium text-(--text-light)">{t("searchPanel.results")}</h2>
                            <button
                              type="button"
                              onClick={() => goToResults(trimmed)}
                              className="group/all inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-(--primary-ink) transition-opacity hover:opacity-80"
                            >
                              <span>{t("searchPanel.viewAll", { count: searchData.totalProducts })}</span>
                              <ArrowRight
                                size={13}
                                strokeWidth={1.7}
                                className="transition-transform duration-200 group-hover/all:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                            {searchData.products.map((product) => {
                              const key = `product:${product.slug}`;
                              const idx = indexOfKey(key);
                              return (
                                <ProductSuggestionRow
                                  key={product.slug}
                                  id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
                                  product={product}
                                  locale={locale}
                                  query={trimmed}
                                  isActive={activeKey === key}
                                  onHover={() => setActive({ query: trimmed, index: idx })}
                                  onNavigate={() => {
                                    recordConfirmedSearch(trimmed);
                                    close();
                                  }}
                                  customBadge={t("searchPanel.custom")}
                                  outOfStockBadge={t("searchPanel.outOfStock")}
                                />
                              );
                            })}
                          </ul>
                        </section>
                      ) : null}

                      {/* Chất liệu vải & Bài viết liên quan */}
                      {hasSecondaryGroups && searchData ? (
                        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
                          {searchData.materials.length > 0 ? (
                            <section>
                              <h2 className={sectionTitle}>{t("searchPanel.materials")}</h2>
                              <ul className="space-y-1">
                                {searchData.materials.map((material) => {
                                  const key = `material:${material.code}`;
                                  const idx = indexOfKey(key);
                                  const isSelected = activeKey === key;
                                  return (
                                    <li
                                      key={material.code}
                                      id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
                                      role="option"
                                      aria-selected={isSelected}
                                    >
                                      <Link
                                        href={`/fabrics?fabric=${encodeURIComponent(material.code)}`}
                                        onClick={() => {
                                          recordConfirmedSearch(trimmed);
                                          close();
                                        }}
                                        onMouseEnter={() => setActive({ query: trimmed, index: idx })}
                                        tabIndex={-1}
                                        className={cn(
                                          "flex items-center gap-3 rounded-[3px] px-2.5 py-2 transition-colors hover:bg-(--bg-secondary)/75",
                                          isSelected && "bg-(--bg-secondary)"
                                        )}
                                      >
                                        <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden bg-(--bg-secondary)">
                                          {material.coverImage ? (
                                            <Image src={material.coverImage} alt="" fill sizes="40px" className="object-cover" />
                                          ) : (
                                            <Layers size={15} className="text-(--text-light)" aria-hidden="true" />
                                          )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-sm font-medium text-(--text-main)">
                                            <Highlight text={material.name} query={trimmed} />
                                          </span>
                                          {material.origin ? (
                                            <span className="block truncate text-xs text-(--text-light)">
                                              {material.origin}
                                            </span>
                                          ) : null}
                                        </span>
                                        <ArrowRight size={14} className="shrink-0 text-(--text-light)" aria-hidden="true" />
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </section>
                          ) : null}

                          {searchData.articles.length > 0 ? (
                            <section>
                              <h2 className={sectionTitle}>{t("searchPanel.articles")}</h2>
                              <ul className="space-y-1">
                                {searchData.articles.map((article) => {
                                  const key = `article:${article.slug}`;
                                  const idx = indexOfKey(key);
                                  const isSelected = activeKey === key;
                                  return (
                                    <li
                                      key={article.slug}
                                      id={idx >= 0 ? `${listboxId}-${idx}` : undefined}
                                      role="option"
                                      aria-selected={isSelected}
                                    >
                                      <Link
                                        href={`/news/${article.slug}`}
                                        onClick={() => {
                                          recordConfirmedSearch(trimmed);
                                          close();
                                        }}
                                        onMouseEnter={() => setActive({ query: trimmed, index: idx })}
                                        tabIndex={-1}
                                        className={cn(
                                          "flex items-center gap-3 rounded-[3px] px-2.5 py-2 transition-colors hover:bg-(--bg-secondary)/75",
                                          isSelected && "bg-(--bg-secondary)"
                                        )}
                                      >
                                        <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden bg-(--bg-secondary)">
                                          {article.thumbnail ? (
                                            <Image src={article.thumbnail} alt="" fill sizes="40px" className="object-cover" />
                                          ) : (
                                            <BookOpen size={15} className="text-(--text-light)" aria-hidden="true" />
                                          )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-sm font-medium text-(--text-main)">
                                            <Highlight text={article.title} query={trimmed} />
                                          </span>
                                          {article.categoryName ? (
                                            <span className="block truncate text-xs text-(--text-light)">
                                              {article.categoryName}
                                            </span>
                                          ) : null}
                                        </span>
                                        <ArrowRight size={14} className="shrink-0 text-(--text-light)" aria-hidden="true" />
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </section>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Gợi ý phím tắt — bỏ đường kẻ ngăn cách (divide), chữ thường gọn thoáng */}
                <div className="hidden items-center gap-5 py-3 text-xs text-(--text-light)/85 md:flex">
                  <span className="inline-flex items-center gap-1.5">
                    <kbd className="rounded-[2px] border border-(--border) bg-(--bg-card) px-1.5 py-0.5 font-sans text-[11px] leading-none">
                      ↑
                    </kbd>
                    <kbd className="rounded-[2px] border border-(--border) bg-(--bg-card) px-1.5 py-0.5 font-sans text-[11px] leading-none">
                      ↓
                    </kbd>
                    <span>{t("searchPanel.hintNavigate")}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <kbd className="rounded-[2px] border border-(--border) bg-(--bg-card) px-1.5 py-0.5 font-sans text-[11px] leading-none">
                      Enter
                    </kbd>
                    <span>{t("searchPanel.hintOpen")}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <kbd className="rounded-[2px] border border-(--border) bg-(--bg-card) px-1.5 py-0.5 font-sans text-[11px] leading-none">
                      Esc
                    </kbd>
                    <span>{t("searchPanel.hintClose")}</span>
                  </span>
                </div>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </MotionConfig>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPanel}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="grid size-10 cursor-pointer place-items-center text-primary-ink transition-opacity hover:opacity-75 sm:size-11"
      >
        <Search strokeWidth={1.5} aria-hidden="true" className="size-5 sm:size-[22px]" />
      </button>
      {hasOpened ? createPortal(panel, document.body) : null}
    </>
  );
}
