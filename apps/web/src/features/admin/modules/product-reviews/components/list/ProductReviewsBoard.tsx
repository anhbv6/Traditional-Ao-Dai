"use client";

import { useState } from "react";
import { Shirt, Star } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  AdminDataTable,
  AdminFeedbackTimeline,
  AdminFilterSelect,
  AdminListPanel,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import {
  type AdminProductReview,
  type ProductReviewsBoardData,
  type ReviewBoardProduct,
} from "../../types/productReviews.types";
import { ProductReviewDetailDialog } from "../dialog/ProductReviewDetailDialog";

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "HIDDEN" | "REJECTED";
type RatingFilter = "ALL" | "5" | "4" | "3" | "2" | "1";
type ScopeFilter = "ALL" | "WITH_MEDIA" | "VERIFIED" | "UNANSWERED" | "CUSTOM_FIT";

/** Màn quản lý Đánh giá sản phẩm: kiểm duyệt 4 trạng thái, ảnh/video, Hữu ích/Không hữu ích & phản hồi 1 cấp @tag */
export function ProductReviewsBoard({
  data,
  initialSearch,
  canOpenProduct,
}: {
  data: ProductReviewsBoardData;
  initialSearch: string;
  canOpenProduct: boolean;
}) {
  const t = useTranslations("AdminPage.productReviews");
  const tPage = useTranslations("AdminPage.pages.productReviews");
  const locale = useLocale();
  const format = useFormatter();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [productId, setProductId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const keyword = search.trim().toLowerCase();
  const filtered = data.reviews.filter((row) => {
    if (statusFilter === "PENDING") {
      const hasPending = row.status === "PENDING" || row.replies.some((reply) => reply.status === "PENDING");
      if (!hasPending) return false;
    } else if (statusFilter !== "ALL" && row.status !== statusFilter) {
      return false;
    }

    if (ratingFilter !== "ALL" && String(row.rating) !== ratingFilter) return false;
    if (scopeFilter === "WITH_MEDIA" && row.media.length === 0) return false;
    if (scopeFilter === "VERIFIED" && !row.isVerifiedPurchase) return false;
    if (scopeFilter === "CUSTOM_FIT" && !row.isCustomFit) return false;
    if (scopeFilter === "UNANSWERED") {
      const hasShopReply = row.replies.some((reply) => reply.isShopReply && reply.status === "APPROVED");
      if (row.status !== "APPROVED" || hasShopReply) return false;
    }

    if (!keyword) return true;
    return [
      row.productCode,
      row.productName,
      row.productNameEn ?? "",
      row.variantLabel ?? "",
      row.authorName,
      row.authorEmail ?? "",
      row.orderNumber ?? "",
      row.title ?? "",
      row.comment ?? "",
      ...row.replies.map((reply) => `${reply.authorName} ${reply.replyToAuthorName ?? ""} ${reply.content}`),
    ]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });

  const reviewsByProduct = new Map<string, AdminProductReview[]>();
  for (const review of data.reviews) {
    const reviews = reviewsByProduct.get(review.productId);
    if (reviews) reviews.push(review);
    else reviewsByProduct.set(review.productId, [review]);
  }
  const product = data.products.find((item) => item.id === productId);
  const matchingIds = new Set(filtered.map((review) => review.productId));
  const hasReviewFilter = statusFilter !== "ALL" || ratingFilter !== "ALL" || scopeFilter !== "ALL";
  const products = data.products.filter((item) => {
    if (matchingIds.has(item.id)) return true;
    if (hasReviewFilter) return false;
    return !keyword || [item.name, item.nameEn, item.code].join(" ").toLowerCase().includes(keyword);
  });
  const safePage = Math.min(page, Math.max(1, Math.ceil(products.length / pageSize)));

  const productTitle = (item: ReviewBoardProduct) => (locale === "en" && item.nameEn?.trim()) || item.name;
  const productCell = (item: ReviewBoardProduct) => (
    <button
      type="button"
      onClick={() => setProductId(item.id)}
      className="flex min-w-0 max-w-full cursor-pointer items-center gap-3 rounded-sm text-left hover:underline focus-visible:outline-2"
    >
      <span className="grid h-12 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-[#F4F4F5] text-[#71717A]">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- Ảnh sản phẩm dùng URL lưu trong danh mục
          <img src={item.image} alt="" loading="lazy" className="size-full object-cover" />
        ) : <Shirt size={15} aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{productTitle(item)}</span>
        <span className="block text-xs text-[#71717A]">{item.code}</span>
      </span>
    </button>
  );
  const reviewCount = (item: ReviewBoardProduct) => reviewsByProduct.get(item.id)?.length ?? 0;
  const columns: AdminTableColumn<ReviewBoardProduct>[] = [
    { key: "product", header: t("productColumn"), cell: productCell },
    {
      key: "total",
      header: <div className="text-center">{t("reviewTotal")}</div>,
      className: "w-44 tabular-nums",
      cell: (item) => <div className="text-center">{reviewCount(item)}</div>,
    },
  ];

  const totalPending = data.stats.pending + data.stats.pendingReplies;

  const timelineEntries = data.reviews.flatMap((review) => {
    const subject = (locale === "en" && review.productNameEn?.trim()) || review.productName;
    const openTimelineItem = (itemId: string) => {
      setTargetId(itemId);
      setProductId(review.productId);
    };
    return [
      {
        id: review.id,
        createdAt: review.createdAt,
        author: review.authorName,
        subject: `${subject} · ${review.rating}/5`,
        content: review.title || review.comment || "",
        onOpen: () => openTimelineItem(review.id),
      },
      ...review.replies.map((reply) => ({
        id: reply.id,
        createdAt: reply.createdAt,
        author: reply.authorName,
        subject,
        content: reply.content,
        isReply: true,
        onOpen: () => openTimelineItem(reply.id),
      })),
    ];
  });

  return (
    <div className="space-y-5">
      <AdminListPanel
        icon={Star}
        title={tPage("title")}
        description={tPage("description")}
        toolbarPlacement="inline"
        meta={totalPending > 0 ? t("summary.pending", { count: format.number(totalPending) }) : undefined}
        filters={
          <>
            <AdminFilterSelect<StatusFilter>
              label={t("filter.status")}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={(["ALL", "PENDING", "APPROVED", "HIDDEN", "REJECTED"] as const).map((value) => ({
                value,
                label: t(`filter.statusOptions.${value}`),
              }))}
            />
            <AdminFilterSelect<RatingFilter>
              label={t("filter.rating")}
              value={ratingFilter}
              onChange={(value) => {
                setRatingFilter(value);
                setPage(1);
              }}
              options={(["ALL", "5", "4", "3", "2", "1"] as const).map((value) => ({
                value,
                label: value === "ALL" ? t("filter.all") : t("filter.stars", { count: Number(value) }),
              }))}
            />
            <AdminFilterSelect<ScopeFilter>
              label={t("filter.scope")}
              value={scopeFilter}
              onChange={(value) => {
                setScopeFilter(value);
                setPage(1);
              }}
              options={(["ALL", "WITH_MEDIA", "VERIFIED", "UNANSWERED", "CUSTOM_FIT"] as const).map((value) => ({
                value,
                label: t(`filter.scopeOptions.${value}`),
              }))}
            />
          </>
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
      />

      <div className="space-y-5">
        <AdminDataTable
          rows={products}
          columns={columns}
          minWidth={450}
          mobileRow={(item) => (
            <div className="space-y-2">
              {productCell(item)}
              <p className="pl-12 text-xs text-[#71717A]">{t("reviewTotal")} {reviewCount(item)}</p>
            </div>
          )}
          getRowId={(item) => item.id}
          empty={<p className="py-12 text-center text-sm text-[#71717A]">{t("noMatchingProducts")}</p>}
          pagination={{
            page: safePage,
            pageSize,
            onPageChange: setPage,
            pageSizeOptions: [10, 20, 50],
            onPageSizeChange: (next) => {
              setPageSize(next);
              setPage(1);
            },
          }}
        />
        <AdminRightRailSlot>
          <div className="w-full">
            <AdminFeedbackTimeline entries={timelineEntries} />
          </div>
        </AdminRightRailSlot>
      </div>

      {product && (
        <ProductReviewDetailDialog
          key={product.id}
          productId={product.id}
          title={productTitle(product)}
          reviews={reviewsByProduct.get(product.id) ?? []}
          targetId={targetId}
          canOpenProduct={canOpenProduct}
          onClose={() => {
            setProductId(null);
            setTargetId(null);
          }}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
