"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, FolderCog, Pencil, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextField,
  AdminTooltip,
} from "@/features/admin/core/ui";
import {
  deleteArticleCategoryAction,
  deleteFaqTopicAction,
  updateArticleCategoryAction,
  updateFaqTopicAction,
} from "../../actions/cms.actions";
import { ARTICLE_CATEGORY_LIMITS, FAQ_TOPIC_LIMITS } from "../../utils/cmsRules";

export interface TaxonomyItemSummary {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  order: number;
  isSystem: boolean;
  count: number;
}

/** Dialog quản lý chuyên mục bài viết hoặc chủ đề FAQ: đổi tên VI / EN và xóa mục tạo thêm khi chưa có nội dung dùng */
export function TaxonomyManagerDialog({
  mode,
  open,
  onOpenChange,
  items,
  onUpdated,
  onDeleted,
}: {
  mode: "categories" | "topics";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: TaxonomyItemSummary[];
  onUpdated: (item: Omit<TaxonomyItemSummary, "count">) => void;
  onDeleted: (id: string, code: string) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();

  const [prevOpen, setPrevOpen] = useState(open);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameVi, setNameVi] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TaxonomyItemSummary | null>(null);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setEditingId(null);
      setDeleteTarget(null);
      setShowErrors(false);
    }
  }

  const maxLen = mode === "categories" ? ARTICLE_CATEGORY_LIMITS.name : FAQ_TOPIC_LIMITS.name;

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; name: string; nameEn: string }) =>
      mode === "categories"
        ? updateArticleCategoryAction({ categoryId: payload.id, name: payload.name, nameEn: payload.nameEn })
        : updateFaqTopicAction({ topicId: payload.id, name: payload.name, nameEn: payload.nameEn }),
    onSuccess: (res) => {
      if (!res.success) {
        return notify.error(res.error, mode === "categories" ? "ARTICLE_CATEGORY_UPDATE_FAILED" : "FAQ_TOPIC_UPDATE_FAILED");
      }
      notify.success(t(mode === "categories" ? "toast.categoryUpdated" : "toast.topicUpdated"));
      onUpdated(res.data);
      setEditingId(null);
      setShowErrors(false);
    },
    onError: () => notify.error(mode === "categories" ? "ARTICLE_CATEGORY_UPDATE_FAILED" : "FAQ_TOPIC_UPDATE_FAILED"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      mode === "categories" ? deleteArticleCategoryAction({ categoryId: id }) : deleteFaqTopicAction({ topicId: id }),
    onSuccess: (res) => {
      if (!res.success) {
        return notify.error(res.error, mode === "categories" ? "ARTICLE_CATEGORY_DELETE_FAILED" : "FAQ_TOPIC_DELETE_FAILED");
      }
      notify.success(t(mode === "categories" ? "toast.categoryDeleted" : "toast.topicDeleted"));
      setDeleteTarget(null);
      onDeleted(res.data.id, res.data.code);
    },
    onError: () => notify.error(mode === "categories" ? "ARTICLE_CATEGORY_DELETE_FAILED" : "FAQ_TOPIC_DELETE_FAILED"),
  });

  const startEdit = (item: TaxonomyItemSummary) => {
    setEditingId(item.id);
    setNameVi(item.name);
    setNameEn(item.nameEn ?? "");
    setShowErrors(false);
  };

  const handleSave = (id: string) => {
    setShowErrors(true);
    if (!nameVi.trim()) return;
    updateMutation.mutate({ id, name: nameVi.trim(), nameEn: nameEn.trim() });
  };

  const displayName = (item: TaxonomyItemSummary) => (locale === "en" && item.nameEn ? item.nameEn : item.name);

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && (updateMutation.isPending || deleteMutation.isPending)) return;
          onOpenChange(next);
        }}
        size="lg"
        icon={FolderCog}
        title={t(mode === "categories" ? "taxonomyManager.categoriesTitle" : "taxonomyManager.topicsTitle")}
        description={t(mode === "categories" ? "taxonomyManager.categoriesDescription" : "taxonomyManager.topicsDescription")}
        footer={
          <button
            type="button"
            disabled={updateMutation.isPending || deleteMutation.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("taxonomyManager.close")}
          </button>
        }
      >
        <ul className="divide-y divide-dashed divide-[#E4E4E7] rounded-xl border border-[#E4E4E7] bg-white">
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const deleteBlockedReason = item.isSystem
              ? t("taxonomyManager.deleteSystemHint")
              : item.count > 0
                ? t("taxonomyManager.deleteInUseHint")
                : null;

            return (
              <li key={item.id} className="p-3">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <AdminTextField
                        autoFocus
                        required
                        label={t("taxonomyManager.nameVi")}
                        value={nameVi}
                        onValueChange={(next) => setNameVi(next.slice(0, maxLen))}
                        error={
                          showErrors && !nameVi.trim()
                            ? t(mode === "categories" ? "categoryDialog.nameRequired" : "topicDialog.nameRequired")
                            : undefined
                        }
                      />
                      <AdminTextField
                        label={t("taxonomyManager.nameEn")}
                        value={nameEn}
                        onValueChange={(next) => setNameEn(next.slice(0, maxLen))}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={updateMutation.isPending}
                        onClick={() => {
                          setEditingId(null);
                          setShowErrors(false);
                        }}
                        className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}
                      >
                        <X size={13} />
                        {t("cancel")}
                      </button>
                      <button
                        type="button"
                        disabled={updateMutation.isPending}
                        onClick={() => handleSave(item.id)}
                        className={cn(ADMIN_PRIMARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}
                      >
                        <Check size={13} />
                        {updateMutation.isPending ? t("saving") : t("taxonomyManager.saveConfirm")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[#09090B]">{displayName(item)}</span>
                        <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#71717A]">{item.code}</span>
                        {item.isSystem && (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                            {t("taxonomyManager.systemBadge")}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {item.nameEn && locale !== "en" ? `${item.nameEn} · ` : item.name && locale === "en" ? `${item.name} · ` : ""}
                        {t(mode === "categories" ? "taxonomyManager.usageArticles" : "taxonomyManager.usageFaqs", {
                          count: item.count,
                        })}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <AdminTooltip content={t("taxonomyManager.edit")}>
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={t("taxonomyManager.edit")}
                          className={ADMIN_ROW_ICON_BUTTON_CLASS}
                        >
                          <Pencil size={15} />
                        </button>
                      </AdminTooltip>
                      <AdminTooltip content={deleteBlockedReason ?? t("taxonomyManager.delete")}>
                        <span>
                          <button
                            type="button"
                            disabled={Boolean(deleteBlockedReason)}
                            onClick={() => setDeleteTarget(item)}
                            aria-label={t("taxonomyManager.delete")}
                            className={cn(
                              ADMIN_ROW_ICON_BUTTON_CLASS,
                              !deleteBlockedReason && "text-red-600 hover:bg-red-50 hover:text-red-700",
                              deleteBlockedReason && "cursor-not-allowed opacity-40"
                            )}
                          >
                            <Trash2 size={15} />
                          </button>
                        </span>
                      </AdminTooltip>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </AdminDialog>

      {deleteTarget && (
        <AdminDialog
          open
          onOpenChange={(next) => !next && !deleteMutation.isPending && setDeleteTarget(null)}
          icon={Trash2}
          tone="danger"
          title={t("taxonomyManager.deleteDialog.title", { name: displayName(deleteTarget) })}
          description={deleteTarget.code}
          footer={
            <>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteTarget(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
                {t("taxonomyManager.deleteDialog.confirm")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("taxonomyManager.deleteDialog.body")}</p>
        </AdminDialog>
      )}
    </>
  );
}
