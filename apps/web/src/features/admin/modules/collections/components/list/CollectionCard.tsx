"use client";

import { type ComponentProps } from "react";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminTooltip } from "@/features/admin/core/ui";
import { type AdminCollectionItem } from "../../types/collections.types";
import { DEFAULT_ACCENT } from "../../utils/collectionStatusMeta";
import { CollectionStatusBadge } from "../shared/CollectionStatusBadge";
import { CollectionCardMenu } from "./CollectionCardMenu";

type MenuHandlers = Omit<ComponentProps<typeof CollectionCardMenu>, "collection" | "className">;

/** Ảnh bìa, hoặc khối màu nhấn kèm mã khi chưa có ảnh */
export function CollectionCover({ collection, className }: { collection: AdminCollectionItem; className?: string }) {
  const accent = collection.accentColor ?? DEFAULT_ACCENT;

  return (
    <span className={cn("relative block overflow-hidden bg-[#F4F4F5]", className)}>
      {collection.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh từ URL tùy ý (Cloudinary / blob xem trước), không tối ưu bằng next/image
        <img src={collection.coverImage} alt="" className="size-full object-cover" />
      ) : (
        <span
          className="grid size-full place-items-center"
          style={{ background: `linear-gradient(160deg, ${accent}26, ${accent}0D)` }}
        >
          <span className="font-mono text-sm font-semibold tracking-widest" style={{ color: accent }}>
            {collection.code}
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Thẻ bộ sưu tập ở màn danh sách:
 * - Trên ảnh: chỉ giữ tên bộ sưu tập và câu giới thiệu ngắn để thoáng, không bị cắt dấu `...` dày đặc.
 * - Chân thẻ: hàng trên gồm trạng thái + nút thao tác `⋯`; hàng dưới gồm mã bộ sưu tập + số lượng sản phẩm.
 */
export function CollectionCard({ collection, ...menu }: { collection: AdminCollectionItem } & MenuHandlers) {
  const t = useTranslations("AdminPage.collections");
  const showHomepageStar = collection.showOnHomepage && collection.status !== "ARCHIVED";

  return (
    <article className="@container group overflow-hidden rounded-xl border border-[#E4E4E7] bg-white transition-shadow hover:shadow-[0_10px_30px_-18px_rgba(9,9,11,0.35)]">
      <Link href={`/admin/catalog/collections/${collection.id}`} className="relative block outline-none">
        <CollectionCover
          collection={collection}
          className="aspect-[4/5] transition-transform duration-500 group-hover:scale-[1.02]"
        />
        {showHomepageStar && (
          <span className="absolute right-2 top-2">
            <AdminTooltip content={t("homepageBadge")}>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#18181B]/85 px-1.5 py-0.5 text-2xs font-medium text-white backdrop-blur">
                <Star size={11} className="fill-current" aria-hidden />
                <span className="sr-only @min-[13rem]:not-sr-only">{t("homepageBadge")}</span>
              </span>
            </AdminTooltip>
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/30 to-transparent p-3 pt-10 text-white">
          <span className="line-clamp-2 block text-body font-semibold leading-snug">{collection.name}</span>
          {collection.tagline && (
            <span className="mt-0.5 line-clamp-1 block text-xs text-white/80">{collection.tagline}</span>
          )}
        </span>
      </Link>

      <div className="space-y-1.5 px-3 pb-2.5 pt-2">
        <div className="flex items-center justify-between gap-2">
          <CollectionStatusBadge status={collection.status} />
          <CollectionCardMenu collection={collection} {...menu} className="-mr-1.5" />
        </div>

        <div className="flex items-center gap-1.5 text-xs text-[#52525B]">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: collection.accentColor ?? DEFAULT_ACCENT }}
          />
          <span className="shrink-0 font-mono font-semibold text-[#09090B]">{collection.code}</span>
          <span aria-hidden className="text-[#D4D4D8]">
            ·
          </span>
          <AdminTooltip content={t("productSummary", { count: collection.productCount, selling: collection.sellingCount })}>
            <span className="truncate tabular-nums">
              {t("productCount", { count: collection.productCount })}
            </span>
          </AdminTooltip>
        </div>
      </div>
    </article>
  );
}
