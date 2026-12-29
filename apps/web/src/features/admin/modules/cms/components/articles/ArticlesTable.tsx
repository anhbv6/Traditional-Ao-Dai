"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, ExternalLink, Eye, EyeOff, ImageOff, MessageSquare, MoreHorizontal, Pencil, Send, Star, Trash2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminDialog,
  AdminStatusText,
  AdminTooltip,
  type AdminTableColumn,
  type AdminTablePagination,
} from "@/features/admin/core/ui";
import { deleteArticleAction, duplicateArticleAction, toggleArticlePublishAction } from "../../actions/cms.actions";
import { type AdminArticleRow } from "../../types/cms.types";
import { ArticlePreviewDialog } from "../dialog/ArticlePreviewDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Ảnh bìa nhỏ 4:3 (ảnh bài viết là ảnh ngang) — chưa có ảnh thì ô xám báo thiếu */
export function ArticleThumb({ src, className }: { src: string | null; className?: string }) {
  return (
    <span className={cn("grid aspect-[4/3] w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#F4F4F5] text-[#A1A1AA]", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh bìa do admin tải lên (Cloudinary / URL tùy ý), chỉ là ảnh nhỏ trong bảng
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <ImageOff size={16} aria-hidden />
      )}
    </span>
  );
}

/** Bảng bài viết: bấm vào dòng mở dialog xem trước giống storefront; chỉ Sửa mới mở trang chi tiết */
export function ArticlesTable({
  rows,
  emptyText,
  pagination,
  showMissingTranslations = false,
}: {
  rows: AdminArticleRow[];
  emptyText: string;
  pagination?: AdminTablePagination;
  showMissingTranslations?: boolean;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();
  const [deleting, setDeleting] = useState<AdminArticleRow | null>(null);
  const [toggling, setToggling] = useState<AdminArticleRow | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const done = (message: string) => {
    notify.success(message);
    router.refresh();
  };
  const toggle = useMutation({
    mutationFn: (row: AdminArticleRow) => toggleArticlePublishAction({ articleId: row.id, isPublished: !row.isPublished }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_UPDATE_FAILED");
      setToggling(null);
      done(res.data.isPublished ? t("toast.published") : t("toast.unpublished"));
    },
    onError: () => notify.error("ARTICLE_UPDATE_FAILED"),
  });
  const duplicate = useMutation({
    mutationFn: (row: AdminArticleRow) => duplicateArticleAction({ articleId: row.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_CREATE_FAILED");
      notify.success(t("toast.duplicated"));
      router.push(`/admin/cms/articles/${res.data.id}`);
    },
    onError: () => notify.error("ARTICLE_CREATE_FAILED"),
  });
  const remove = useMutation({
    mutationFn: (row: AdminArticleRow) => deleteArticleAction({ articleId: row.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_DELETE_FAILED");
      setDeleting(null);
      done(t("toast.deleted"));
    },
    onError: () => notify.error("ARTICLE_DELETE_FAILED"),
  });
  const busy = toggle.isPending || duplicate.isPending;

  const menu = (row: AdminArticleRow): AppMenuEntry[] => [
    { key: "preview", label: t("articles.menu.preview"), icon: Eye, onSelect: () => setPreviewId(row.id) },
    { key: "edit", label: t("articles.menu.edit"), icon: Pencil, href: `/admin/cms/articles/${row.id}` },
    ...(row.isPublished ? [{ key: "view", label: t("articles.menu.view"), icon: ExternalLink, href: `/news/${row.slug}` } satisfies AppMenuEntry] : []),
    {
      key: "toggle",
      label: row.isPublished ? t("articles.menu.unpublish") : t("articles.menu.publish"),
      description: row.isPublished ? t("articles.menu.unpublishHint") : undefined,
      icon: row.isPublished ? EyeOff : Send,
      disabled: busy,
      onSelect: () => setToggling(row),
    },
    { key: "duplicate", label: t("articles.menu.duplicate"), icon: Copy, disabled: busy, onSelect: () => duplicate.mutate(row) },
    { type: "separator", key: "sep" },
    {
      key: "delete",
      label: t("articles.menu.delete"),
      description: row.isPublished ? t("articles.menu.deleteBlocked") : undefined,
      icon: Trash2,
      tone: "danger",
      disabled: row.isPublished,
      onSelect: () => setDeleting(row),
    },
  ];

  const titleOf = (row: AdminArticleRow) => (locale === "en" && row.titleEn?.trim()) || row.title;
  const categoryOf = (row: AdminArticleRow) =>
    (locale === "en" && row.categoryNameEn) || row.categoryName || row.category || t("filter.noCategory");

  const titleCell = (row: AdminArticleRow) => (
    <button
      type="button"
      onClick={() => setPreviewId(row.id)}
      className="group flex min-w-0 w-full cursor-pointer items-center gap-3 text-left"
    >
      <ArticleThumb src={row.thumbnail} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <AdminTooltip content={titleOf(row)} onlyWhenTruncated>
            <span className="block truncate font-medium text-[#09090B] group-hover:underline">{titleOf(row)}</span>
          </AdminTooltip>
          {row.isFeatured && (
            <AdminTooltip content={t("editor.field.featured")}>
              <span className="inline-flex shrink-0" aria-label={t("editor.field.featured")}>
                <Star size={12} className="fill-[#18181B] text-[#18181B]" aria-hidden />
              </span>
            </AdminTooltip>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-2xs">
          <AdminTooltip content={`/news/${row.slug}`} onlyWhenTruncated>
            <span className="min-w-0 truncate font-mono text-[#A1A1AA]">/news/{row.slug}</span>
          </AdminTooltip>
          {row.commentCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[#52525B] tabular-nums">
              <span aria-hidden className="text-[#A1A1AA]">·</span>
              <MessageSquare size={11} className="text-[#71717A]" aria-hidden />
              {row.commentCount}
              {row.unansweredCommentCount > 0 && (
                <span className="text-amber-700">({t("articles.unanswered", { count: row.unansweredCommentCount })})</span>
              )}
            </span>
          )}
        </div>
      </div>
    </button>
  );

  const stateCell = (row: AdminArticleRow) => {
    const status = (
      <AdminStatusText tone={row.isPublished ? "success" : "neutral"}>
        {row.isPublished ? t("articles.published") : t("articles.draft")}
      </AdminStatusText>
    );
    if (!showMissingTranslations || row.missingTranslations.length === 0) return status;

    return (
      <AdminTooltip
        content={
          <ul className="list-disc space-y-0.5 pl-4" aria-label={t("articles.missingTranslation.label")}>
            {row.missingTranslations.map((field) => (
              <li key={field}>{t(`articles.missingTranslation.${field}`)}</li>
            ))}
          </ul>
        }
      >
        <span
          tabIndex={0}
          className="inline-flex cursor-help items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
        >
          {status}
          <span className="font-semibold text-amber-700 tabular-nums">+{row.missingTranslations.length}</span>
        </span>
      </AdminTooltip>
    );
  };

  const updatedCell = (row: AdminArticleRow) => (
    <time dateTime={row.updatedAt} className="whitespace-nowrap text-xs text-[#71717A] tabular-nums">
      {format.dateTime(new Date(row.updatedAt), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: SHOP_TIME_ZONE,
      })}
    </time>
  );

  const columns: AdminTableColumn<AdminArticleRow>[] = [
    { key: "title", header: t("articles.column.title"), cell: titleCell },
    {
      key: "category",
      header: t("articles.column.category"),
      className: "w-32",
      cell: (row) => (
        <AdminTooltip content={categoryOf(row)} onlyWhenTruncated>
          <span className="block truncate text-sm text-[#3F3F46]">{categoryOf(row)}</span>
        </AdminTooltip>
      ),
    },
    { key: "state", header: t("articles.column.state"), className: showMissingTranslations ? "w-32" : "w-28", cell: stateCell },
    { key: "updated", header: t("articles.column.updated"), className: "hidden w-28 @2xl:table-cell", cell: updatedCell },
    {
      key: "author",
      header: t("articles.column.author"),
      className: "hidden w-32 @3xl:table-cell",
      cell: (row) => (
        <AdminTooltip content={row.authorName} onlyWhenTruncated>
          <span className="block truncate text-sm text-[#3F3F46]">{row.authorName ?? "-"}</span>
        </AdminTooltip>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        minWidth={540}
        className="[&_table]:table-fixed"
        actionsLabel={t("actions")}
        empty={emptyText}
        pagination={pagination}
        rowActions={(row) => (
          <AppMenu
            tone="admin"
            width={240}
            align="end"
            items={menu(row)}
            trigger={
              <button type="button" aria-label={t("articles.menu.label", { title: row.title })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                <MoreHorizontal size={18} />
              </button>
            }
          />
        )}
        mobileRow={(row) => (
          <div className="space-y-2">
            {titleCell(row)}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#71717A] sm:pl-19">
              <AdminTooltip content={categoryOf(row)} onlyWhenTruncated>
                <span className="max-w-full truncate">{categoryOf(row)}</span>
              </AdminTooltip>
              {stateCell(row)}
              {updatedCell(row)}
              {row.authorName && (
                <AdminTooltip content={row.authorName} onlyWhenTruncated>
                  <span className="max-w-full truncate">{row.authorName}</span>
                </AdminTooltip>
              )}
            </div>
          </div>
        )}
      />

      <ArticlePreviewDialog articleId={previewId} onOpenChange={(open) => !open && setPreviewId(null)} />

      {toggling && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !toggle.isPending && setToggling(null)}
          icon={toggling.isPublished ? EyeOff : Send}
          title={toggling.isPublished ? t("articles.toggleDialog.unpublishTitle") : t("articles.toggleDialog.publishTitle")}
          description={toggling.title}
          footer={
            <>
              <button
                type="button"
                disabled={toggle.isPending}
                onClick={() => setToggling(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(toggling)}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {toggling.isPublished ? t("articles.menu.unpublish") : t("articles.menu.publish")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">
            {toggling.isPublished ? t("articles.toggleDialog.unpublishBody") : t("articles.toggleDialog.publishBody")}
          </p>
        </AdminDialog>
      )}

      {deleting && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
          icon={Trash2}
          tone="danger"
          title={t("articles.deleteDialog.title")}
          description={deleting.title}
          footer={
            <>
              <button type="button" onClick={() => setDeleting(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(deleting)} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
                {t("articles.menu.delete")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("articles.deleteDialog.body")}</p>
        </AdminDialog>
      )}
    </>
  );
}
