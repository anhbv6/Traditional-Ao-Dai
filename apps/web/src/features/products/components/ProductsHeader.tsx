"use client";

import React, { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { type CatalogCollection, type PublicProductFilters } from "@repo/shared/catalog";
import { Link } from "@/i18n/routing";
import { PageIntro, type PageIntroBanner, type PageIntroCrumb } from "@/components/shared/PageIntro";
import { CollectionBannerCarousel } from "./CollectionBannerCarousel";
import { type Locale } from "../types/products.types";

interface ProductsHeaderProps {
  locale: Locale;
  filters: PublicProductFilters;
  collections: CatalogCollection[];
  /** Mốc thời gian ISO từ server để lọc bộ sưu tập còn lịch mở bán mà không lệch hydration */
  serverNowIso: string;
  selectedCategory: string | null;
  selectedCollections: string[];
  searchQuery: string;
  onSaleOnly: boolean;
  onResetToAll: () => void;
  onSelectCategory: (slug: string | null) => void;
  onSelectCollection: (slug: string) => void;
  onClearCollections: () => void;
}

interface HeaderContext {
  crumbs: PageIntroCrumb[];
  title: string;
  subtitle: string | null;
  banner: PageIntroBanner | null;
  /** Có đang xem ngữ cảnh riêng (Danh mục, Tìm kiếm, Ưu đãi) thay vì mặc định / Bộ sưu tập hay không */
  isSpecificNonCollection: boolean;
}

/**
 * Đầu trang Cửa hàng:
 * - Luôn hiển thị dải bìa Bộ sưu tập trượt (`CollectionBannerCarousel`) khi còn ít nhất 1 bộ sưu tập còn lịch mở bán có ảnh.
 * - Khi chọn Danh mục có ảnh: hiện bìa ảnh danh mục; khi chọn Danh mục chưa có ảnh / Tìm kiếm / Ưu đãi: hiển thị tiêu đề ngữ cảnh gọn + vẫn giữ bìa Bộ sưu tập nếu đang ở chế độ tất cả hoặc chọn Bộ sưu tập.
 */
export function ProductsHeader({
  locale,
  filters,
  collections,
  serverNowIso,
  selectedCategory,
  selectedCollections,
  searchQuery,
  onSaleOnly,
  onResetToAll,
  onSelectCategory,
  onSelectCollection,
  onClearCollections,
}: ProductsHeaderProps) {
  const t = useTranslations("ProductsPage");
  const tc = useTranslations("Common");

  const homeLabel = tc("home");
  const shopLabel = t("banner.eyebrow");

  /** Bộ sưu tập còn lịch mở bán (ACTIVE / COMING_SOON và chưa quá hạn `endAt`) có ảnh bìa */
  const scheduledCollections = useMemo(() => {
    const nowMs = Date.parse(serverNowIso);
    return collections.filter((col) => {
      const hasImage = Boolean(col.bannerImage || col.image);
      if (!hasImage) return false;
      if (col.status && col.status !== "ACTIVE" && col.status !== "COMING_SOON") return false;
      if (col.endAt) {
        const endMs = Date.parse(col.endAt);
        if (Number.isFinite(endMs) && Number.isFinite(nowMs) && endMs <= nowMs) return false;
      }
      return true;
    });
  }, [collections, serverNowIso]);

  const activeCollectionSlug = selectedCollections.length === 1 ? selectedCollections[0] : null;

  const resolveContext = (): HeaderContext => {
    // 1. Đang xem 1 Bộ sưu tập cụ thể
    if (activeCollectionSlug) {
      const fullCollection = collections.find((item) => item.slug === activeCollectionSlug);
      const filterCollection = filters.collections.find((item) => item.slug === activeCollectionSlug);
      const name = fullCollection?.name[locale] ?? filterCollection?.name[locale];

      if (name) {
        const season = fullCollection?.season?.[locale]?.trim() || null;
        const comingSoon = (fullCollection?.status ?? filterCollection?.status) === "COMING_SOON";
        const desktopImage = fullCollection?.bannerImage || fullCollection?.image || null;
        const mobileImage =
          fullCollection?.bannerImageMobile || fullCollection?.coverImageMobile || desktopImage;
        const description = fullCollection?.description[locale]?.trim() || null;

        return {
          crumbs: [
            { key: "home", label: homeLabel, href: "/" },
            { key: "shop", label: shopLabel, onClick: onResetToAll },
            { key: `col-${activeCollectionSlug}`, label: name },
          ],
          title: name,
          subtitle: description,
          banner: desktopImage
            ? {
                image: desktopImage,
                mobileImage,
                eyebrow: season ?? (comingSoon ? t("header.comingSoon") : t("header.collectionEyebrow")),
                comingSoon,
              }
            : null,
          isSpecificNonCollection: false,
        };
      }
    }

    // 2. Đang xem 1 Danh mục (cha hoặc con)
    if (selectedCategory) {
      for (const root of filters.categories) {
        if (root.slug === selectedCategory) {
          return {
            crumbs: [
              { key: "home", label: homeLabel, href: "/" },
              { key: "shop", label: shopLabel, onClick: onResetToAll },
              { key: `cat-${root.slug}`, label: root.name[locale] },
            ],
            title: root.name[locale],
            subtitle: root.description?.[locale]?.trim() || null,
            banner: root.image ? { image: root.image, eyebrow: shopLabel } : null,
            isSpecificNonCollection: true,
          };
        }
        const child = root.children.find((item) => item.slug === selectedCategory);
        if (child) {
          const image = child.image || root.image || null;
          return {
            crumbs: [
              { key: "home", label: homeLabel, href: "/" },
              { key: "shop", label: shopLabel, onClick: onResetToAll },
              {
                key: `cat-${root.slug}`,
                label: root.name[locale],
                onClick: () => onSelectCategory(root.slug),
              },
              { key: `cat-${child.slug}`, label: child.name[locale] },
            ],
            title: child.name[locale],
            subtitle: child.description?.[locale]?.trim() || root.description?.[locale]?.trim() || null,
            banner: image ? { image, eyebrow: root.name[locale] } : null,
            isSpecificNonCollection: true,
          };
        }
      }
    }

    // 3. Đang tìm theo từ khóa tự do
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      return {
        crumbs: [
          { key: "home", label: homeLabel, href: "/" },
          { key: "shop", label: shopLabel, onClick: onResetToAll },
          { key: "search", label: t("header.searchCrumb") },
        ],
        title: t("header.searchTitle", { query: trimmedQuery }),
        subtitle: null,
        banner: null,
        isSpecificNonCollection: true,
      };
    }

    // 4. Đang lọc sản phẩm ưu đãi
    if (onSaleOnly) {
      return {
        crumbs: [
          { key: "home", label: homeLabel, href: "/" },
          { key: "shop", label: shopLabel, onClick: onResetToAll },
          { key: "sale", label: t("header.saleCrumb") },
        ],
        title: filters.sale?.name[locale]?.trim() || t("header.saleTitle"),
        subtitle: filters.sale?.description[locale]?.trim() || null,
        banner: null,
        isSpecificNonCollection: true,
      };
    }

    // 5. Mặc định — toàn bộ cửa hàng
    return {
      crumbs: [
        { key: "home", label: homeLabel, href: "/" },
        { key: "shop", label: shopLabel },
      ],
      title: t("banner.title"),
      subtitle: t("banner.subtitle"),
      banner: null,
      isSpecificNonCollection: false,
    };
  };

  const context = resolveContext();
  const hasScheduledBanners = scheduledCollections.length > 0;

  // Khi đang ở màn Tất cả sản phẩm hoặc đang xem Bộ sưu tập nằm trong lịch mở bán:
  // hiển thị Breadcrumb + Banner Bộ sưu tập trượt (không lặp tiêu đề thừa)
  const useCarouselAsHero =
    hasScheduledBanners &&
    (!context.isSpecificNonCollection &&
      (!activeCollectionSlug || scheduledCollections.some((c) => c.slug === activeCollectionSlug)));

  if (useCarouselAsHero) {
    return (
      <header className="space-y-3">
        <nav aria-label="breadcrumb" className="select-none">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-(--text-light) sm:gap-2">
            {context.crumbs.map((crumb, index) => {
              const isLast = index === context.crumbs.length - 1;
              const crumbKey = crumb.key ?? `${crumb.label}-${index}`;
              return (
                <React.Fragment key={crumbKey}>
                  {index > 0 ? (
                    <li role="presentation" aria-hidden="true" className="inline-flex items-center text-(--text-light)/45">
                      <ChevronRight className="size-3.5" />
                    </li>
                  ) : null}
                  <li className="inline-flex items-center">
                    {isLast ? (
                      <span aria-current="page" className="font-medium text-(--text-main)">
                        {crumb.label}
                      </span>
                    ) : crumb.href ? (
                      <Link href={crumb.href} className="text-(--text-light) transition-colors hover:text-(--primary-ink)">
                        {crumb.label}
                      </Link>
                    ) : crumb.onClick ? (
                      <button
                        type="button"
                        onClick={crumb.onClick}
                        className="cursor-pointer text-(--text-light) transition-colors hover:text-(--primary-ink)"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="text-(--text-light)">{crumb.label}</span>
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        <CollectionBannerCarousel
          collections={scheduledCollections}
          locale={locale}
          activeCollectionSlug={activeCollectionSlug}
          onSelectCollection={onSelectCollection}
          onClearCollection={onClearCollections}
        />
      </header>
    );
  }

  // Ngữ cảnh riêng (Danh mục / Tìm kiếm / Ưu đãi) — vẫn giữ dải bìa Bộ sưu tập nếu không bị thay bằng bìa danh mục
  return (
    <div className="space-y-4">
      <PageIntro
        crumbs={context.crumbs}
        title={context.title}
        subtitle={context.subtitle}
        banner={context.banner}
      />
      {hasScheduledBanners && !context.banner ? (
        <CollectionBannerCarousel
          collections={scheduledCollections}
          locale={locale}
          activeCollectionSlug={activeCollectionSlug}
          onSelectCollection={onSelectCollection}
          onClearCollection={onClearCollections}
        />
      ) : null}
    </div>
  );
}
