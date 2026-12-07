"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Ban,
  Check,
  Eye,
  EyeOff,
  MessageSquareReply,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  ShieldCheck,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminDataTable,
  AdminFilterSelect,
  AdminListPanel,
  AdminStatusText,
  type AdminStatusTone,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { moderateStoreReviewAction, toggleFeaturedStoreReviewAction } from "../../actions/storeReviews.actions";
import {
  MAX_FEATURED_STORE_REVIEWS,
  type AdminStoreReview,
  type StoreReviewsBoardData,
} from "../../types/storeReviews.types";
import {
  DeleteStoreReviewDialog,
  ModerateStoreReviewDialog,
  ReplyStoreReviewDialog,
} from "../dialog/StoreReviewActionDialogs";
import { StoreReviewEditorDialog } from "../dialog/StoreReviewEditorDialog";
import { StoreReviewPreviewDialog } from "../dialog/StoreReviewPreviewDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "HIDDEN" | "REJECTED";
type RatingFilter = "ALL" | "5" | "4" | "3" | "2" | "1";
type ScopeFilter = "ALL" | "FEATURED" | "VERIFIED" | "UNANSWERED" | "CURATED";

const STATUS_TONE: Record<AdminStoreReview["status"], AdminStatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  HIDDEN: "neutral",
  REJECTED: "danger",
};

/** Màn quản lý Đánh giá cửa hàng (kiểm duyệt, ghim lên trang chủ, phản hồi và truy vết lịch sử) */
export function StoreReviewsBoard({ data }: { data: StoreReviewsBoardData }) {
  const t = useTranslations("AdminPage.storeReviews");
  const tPage = useTranslations("AdminPage.pages.storeReviews");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [editorTarget, setEditorTarget] = useState<{ open: boolean; review: AdminStoreReview | null }>({
    open: false,
    review: null,
  });
  const [replying, setReplying] = useState<AdminStoreReview | null>(null);
  const [moderating, setModerating] = useState<{ review: AdminStoreReview; status: "HIDDEN" | "REJECTED" } | null>(null);
  const [deleting, setDeleting] = useState<AdminStoreReview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const refresh = () => router.refresh();

  const approveMutation = useMutation({
    mutationFn: (reviewId: string) => moderateStoreReviewAction({ reviewId, status: "APPROVED" }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STORE_REVIEW_MODERATE_FAILED");
      notify.success(t("toast.approved"));
      refresh();
    },
    onError: () => notify.error("STORE_REVIEW_MODERATE_FAILED"),
  });

  const featuredMutation = useMutation({
    mutationFn: ({ reviewId, isFeatured }: { reviewId: string; isFeatured: boolean }) =>
      toggleFeaturedStoreReviewAction({ reviewId, isFeatured }),
    onSuccess: (res, variables) => {
      if (!res.success) return notify.error(res.error, "STORE_REVIEW_UPDATE_FAILED");
      notify.success(t(variables.isFeatured ? "toast.featured" : "toast.unfeatured"));
      refresh();
    },
    onError: () => notify.error("STORE_REVIEW_UPDATE_FAILED"),
  });

  const keyword = search.trim().toLowerCase();
  const filtered = data.reviews.filter((row) => {
    if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
    if (ratingFilter !== "ALL" && String(row.rating) !== ratingFilter) return false;
    if (scopeFilter === "FEATURED" && !(row.isFeatured && row.status === "APPROVED")) return false;
    if (scopeFilter === "VERIFIED" && !row.isVerifiedPurchase) return false;
    if (scopeFilter === "UNANSWERED" && Boolean(row.reply)) return false;
    if (scopeFilter === "CURATED" && row.source !== "ADMIN_CURATED") return false;
    if (!keyword) return true;
    return [
      row.authorName,
      row.authorRole ?? "",
      row.authorRoleEn ?? "",
      row.authorEmail ?? "",
      row.content,
      row.contentEn ?? "",
      row.orderNumber ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });

  const featuredReviews = data.reviews
    .filter((row) => row.status === "APPROVED" && row.isFeatured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const formatDate = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: SHOP_TIME_ZONE,
    });

  const busy = approveMutation.isPending || featuredMutation.isPending;

  const rowMenu = (row: AdminStoreReview): AppMenuEntry[] => {
    const items: AppMenuEntry[] = [];

    if (row.status !== "APPROVED") {
      items.push({
        key: "approve",
        label: t("menu.approve"),
        icon: Check,
        disabled: busy,
        onSelect: () => approveMutation.mutate(row.id),
      });
    }

    if (row.status === "APPROVED") {
      items.push({
        key: "featured",
        label: t(row.isFeatured ? "menu.unfeature" : "menu.feature"),
        icon: row.isFeatured ? PinOff : Pin,
        disabled: busy || (!row.isFeatured && data.stats.featured >= MAX_FEATURED_STORE_REVIEWS),
        onSelect: () => featuredMutation.mutate({ reviewId: row.id, isFeatured: !row.isFeatured }),
      });
    }

    items.push(
      {
        key: "reply",
        label: t(row.reply ? "menu.editReply" : "menu.reply"),
        icon: MessageSquareReply,
        onSelect: () => setReplying(row),
      },
      {
        key: "edit",
        label: t("menu.edit"),
        icon: Pencil,
        onSelect: () => setEditorTarget({ open: true, review: row }),
      }
    );

    if (row.status === "APPROVED") {
      items.push({
        key: "hide",
        label: t("menu.hide"),
        icon: EyeOff,
        onSelect: () => setModerating({ review: row, status: "HIDDEN" }),
      });
    }

    if (row.status === "PENDING") {
      items.push({
        key: "reject",
        label: t("menu.reject"),
        icon: Ban,
        tone: "danger",
        onSelect: () => setModerating({ review: row, status: "REJECTED" }),
      });
    }

    items.push(
      { type: "separator", key: "sep" },
      {
        key: "delete",
        label: t("menu.delete"),
        icon: Trash2,
        tone: "danger",
        onSelect: () => setDeleting(row),
      }
    );

    return items;
  };

  const columns: AdminTableColumn<AdminStoreReview>[] = [
    {
      key: "review",
      header: t("column.review"),
      cell: (row) => {
        const displayContent = (locale === "en" && row.contentEn?.trim()) || row.content;
        const displayRole = (locale === "en" && row.authorRoleEn?.trim()) || row.authorRole;
        return (
          <div className="flex min-w-0 items-start gap-3">
            <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]">
              {row.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- ảnh chân dung khách tải lên
                <img src={row.photoUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center text-[#A1A1AA]">
                  <User size={16} aria-hidden />
                </span>
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-[#09090B]">{row.authorName}</span>
                {displayRole && <span className="text-xs text-[#71717A]">· {displayRole}</span>}
                {row.isVerifiedPurchase && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-2xs font-medium text-emerald-700">
                    <ShieldCheck size={11} aria-hidden /> {t("badge.verified")}
                  </span>
                )}
                {row.source === "ADMIN_CURATED" && (
                  <span className="rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                    {t("badge.curated")}
                  </span>
                )}
                {row.isFeatured && row.status === "APPROVED" && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-2xs font-medium text-amber-700">
                    <Pin size={10} aria-hidden /> {t("badge.featured")}
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-sm text-[#3F3F46]">{displayContent}</p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-2xs text-[#71717A]">
                {row.orderNumber && <span className="font-mono">{row.orderNumber}</span>}
                {row.reply ? (
                  <span className="text-emerald-700">{t("badge.replied")}</span>
                ) : (
                  <span className="text-amber-700">{t("badge.unanswered")}</span>
                )}
                {!row.contentEn?.trim() && <span>· {t("badge.noEn")}</span>}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "rating",
      header: t("column.rating"),
      className: "w-28",
      cell: (row) => (
        <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#09090B] tabular-nums">
          <Star size={14} className="fill-amber-400 text-amber-500" aria-hidden />
          {row.rating}/5
        </div>
      ),
    },
    {
      key: "status",
      header: t("column.status"),
      className: "w-40",
      cell: (row) => (
        <div className="space-y-1">
          <AdminStatusText tone={STATUS_TONE[row.status]}>{t(`status.${row.status}`)}</AdminStatusText>
          {row.moderationNote && (
            <p className="line-clamp-1 max-w-44 text-2xs text-[#71717A]" title={row.moderationNote}>
              {row.moderationNote}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "audit",
      header: t("column.audit"),
      className: "w-48",
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-[#71717A]">
          <time dateTime={row.createdAt} className="block tabular-nums text-[#3F3F46]">
            {formatDate(row.createdAt)}
          </time>
          {row.moderatedByName && (
            <p className="truncate text-2xs">{t("audit.moderatedBy", { name: row.moderatedByName })}</p>
          )}
          {!row.moderatedByName && row.createdByName && (
            <p className="truncate text-2xs">{t("audit.createdBy", { name: row.createdByName })}</p>
          )}
        </div>
      ),
    },
  ];

  const formattedAvg = format.number(data.stats.averageRating || 0, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <div className="space-y-5">
      <AdminListPanel
        icon={MessageSquareText}
        title={tPage("title")}
        description={tPage("description")}
        actions={
          <>
            <AdminButton variant="secondary" icon={<Eye size={15} aria-hidden />} onClick={() => setPreviewOpen(true)}>
              {t("previewButton")}
            </AdminButton>
            <AdminButton variant="primary" onClick={() => setEditorTarget({ open: true, review: null })}>
              {t("createButton")}
            </AdminButton>
          </>
        }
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
              options={(["ALL", "FEATURED", "VERIFIED", "UNANSWERED", "CURATED"] as const).map((value) => ({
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

      {/* Một dòng tóm tắt gọn (thay cho thẻ KPI trang trí) */}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#71717A] tabular-nums">
        <span className="inline-flex items-center gap-1 font-medium text-[#09090B]">
          <Star size={13} className="fill-amber-400 text-amber-500" aria-hidden />
          {formattedAvg}/5
        </span>
        <span>{t("summary.approved", { count: format.number(data.stats.approved) })}</span>
        <span aria-hidden className="text-[#D4D4D8]">·</span>
        <span>{t("summary.featured", { count: data.stats.featured, max: MAX_FEATURED_STORE_REVIEWS })}</span>
        {data.stats.pending > 0 && (
          <>
            <span aria-hidden className="text-[#D4D4D8]">·</span>
            <span className="font-medium text-amber-700">{t("summary.pending", { count: data.stats.pending })}</span>
          </>
        )}
      </p>

      <AdminDataTable
        rows={filtered}
        columns={columns}
        getRowId={(row) => row.id}
        empty={
          <p className="py-12 text-center text-sm text-[#71717A]">
            {data.reviews.length === 0 ? t("empty") : t("noMatch")}
          </p>
        }
        rowActions={(row) => (
          <AppMenu
            tone="admin"
            width={220}
            align="end"
            items={rowMenu(row)}
            trigger={
              <button
                type="button"
                aria-label={t("menu.label", { author: row.authorName })}
                className={ADMIN_ROW_ICON_BUTTON_CLASS}
              >
                <MoreHorizontal size={18} aria-hidden />
              </button>
            }
          />
        )}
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

      {editorTarget.open && (
        <StoreReviewEditorDialog
          key={editorTarget.review?.id ?? "new"}
          open
          review={editorTarget.review}
          featuredCount={data.stats.featured}
          onOpenChange={(open) => !open && setEditorTarget({ open: false, review: null })}
          onSuccess={refresh}
        />
      )}

      <ReplyStoreReviewDialog
        key={replying?.id ?? "reply-closed"}
        review={replying}
        onOpenChange={(open) => !open && setReplying(null)}
        onSuccess={refresh}
      />

      <ModerateStoreReviewDialog
        key={moderating ? `${moderating.review.id}-${moderating.status}` : "moderate-closed"}
        target={moderating}
        onOpenChange={(open) => !open && setModerating(null)}
        onSuccess={refresh}
      />

      <DeleteStoreReviewDialog
        review={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onSuccess={refresh}
      />

      <StoreReviewPreviewDialog
        open={previewOpen}
        featuredReviews={featuredReviews}
        stats={data.stats}
        onOpenChange={setPreviewOpen}
      />
    </div>
  );
}
