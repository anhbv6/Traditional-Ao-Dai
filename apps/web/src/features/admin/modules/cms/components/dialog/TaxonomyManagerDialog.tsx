"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminSwitch,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  deleteArticleCategoryAction,
  deleteFaqTopicAction,
  setArticleCategoryVisibilityAction,
  updateArticleCategoryAction,
  updateFaqTopicAction,
} from "../../actions/cms.actions";
import { type AdminArticleCategory, type AdminFaqTopic } from "../../types/cms.types";
import { CreateArticleCategoryDialog } from "./CreateArticleCategoryDialog";
import { CreateFaqTopicDialog } from "./CreateFaqTopicDialog";
import { TaxonomyNameField } from "./TaxonomyNameField";

type TaxonomyItem = AdminArticleCategory | AdminFaqTopic;
type TaxonomyItemSummary = TaxonomyItem & { count: number };

/** Dialog quản lý chuyên mục bài viết hoặc chủ đề FAQ: đổi tên VI / EN và xóa mục tạo thêm khi chưa có nội dung dùng */
export function TaxonomyManagerDialog({
  mode,
  open,
  onOpenChange,
  items,
  onUpdated,
  onDeleted,
  onCreated,
}: {
  mode: "categories" | "topics";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: TaxonomyItemSummary[];
  onUpdated: (item: TaxonomyItem) => void;
  onDeleted: (id: string, code: string) => void;
  onCreated: (item: TaxonomyItem) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();

  const [prevOpen, setPrevOpen] = useState(open);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameVi, setNameVi] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [createOpen, setCreateOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TaxonomyItemSummary | null>(null);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setEditingId(null);
      setCreateOpen(false);
      setDeleteTarget(null);
      setShowErrors(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: string; name: string; nameEn: string }) =>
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

  const visibilityMutation = useMutation({
    mutationFn: setArticleCategoryVisibilityAction,
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_CATEGORY_UPDATE_FAILED");
      onUpdated(res.data);
    },
    onError: () => notify.error("ARTICLE_CATEGORY_UPDATE_FAILED"),
  });
  const isSaving = updateMutation.isPending || deleteMutation.isPending || visibilityMutation.isPending;

  const startEdit = (item: TaxonomyItemSummary) => {
    setEditingId(item.id);
    setNameVi(item.name);
    setNameEn(item.nameEn ?? "");
    setLang("vi");
    setShowErrors(false);
  };

  const handleSave = (id: string) => {
    setShowErrors(true);
    if (!nameVi.trim()) {
      setLang("vi");
      return;
    }
    updateMutation.mutate({ id, name: nameVi.trim(), nameEn: nameEn.trim() });
  };

  const displayName = (item: TaxonomyItemSummary) => (locale === "en" && item.nameEn ? item.nameEn : item.name);

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && isSaving) return;
          onOpenChange(next);
        }}
        size="lg"
        title={t(mode === "categories" ? "taxonomyManager.categoriesTitle" : "taxonomyManager.topicsTitle")}
        description={t(mode === "categories" ? "taxonomyManager.categoriesDescription" : "taxonomyManager.topicsDescription")}
        footer={
          <>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("taxonomyManager.close")}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setCreateOpen(true)}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {t(mode === "topics" ? "topicDialog.submit" : "categoryDialog.submit")}
            </button>
          </>
        }
      >
        <ul
          className={cn(
            "divide-y divide-dashed divide-[#E4E4E7] rounded-xl border border-[#E4E4E7] bg-white",
            mode === "topics" && "max-h-[calc(20rem+2px)] overflow-y-auto"
          )}
        >
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const deleteBlockedReason = item.count > 0 ? t("taxonomyManager.deleteInUseHint") : null;

            return (
              <li key={item.id} className={cn("p-3", mode === "topics" && !isEditing && "flex min-h-16 items-center")}>
                {isEditing ? (
                  <div className="space-y-3">
                    <TaxonomyNameField
                      kind={mode === "topics" ? "topic" : "category"}
                      lang={lang}
                      onLangChange={setLang}
                      names={{ vi: nameVi, en: nameEn }}
                      onValueChange={lang === "vi" ? setNameVi : setNameEn}
                      error={
                        showErrors && !nameVi.trim()
                          ? t(mode === "topics" ? "topicDialog.nameRequired" : "categoryDialog.nameRequired")
                          : undefined
                      }
                    />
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
                        {t("cancel")}
                      </button>
                      <button
                        type="button"
                        disabled={updateMutation.isPending}
                        onClick={() => handleSave(item.id)}
                        className={cn(ADMIN_PRIMARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}
                      >
                        {updateMutation.isPending ? t("saving") : t("taxonomyManager.saveConfirm")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex w-full items-start justify-between gap-2 sm:items-center sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          className="min-w-0 truncate text-sm font-medium text-[#09090B]"
                          title={displayName(item)}
                        >
                          {displayName(item)}
                        </span>
                        <span
                          className="max-w-full truncate rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#71717A]"
                          title={item.code}
                        >
                          {item.code}
                        </span>
                        {"isActive" in item && !item.isActive && (
                          <span className="text-xs text-[#71717A]">{t("taxonomyManager.categoryHidden")}</span>
                        )}
                      </div>
                      <p className={cn("mt-0.5 text-xs text-[#71717A]", mode === "topics" && "truncate")}>
                        {item.nameEn && locale !== "en" ? `${item.nameEn} · ` : item.name && locale === "en" ? `${item.name} · ` : ""}
                        {t(mode === "categories" ? "taxonomyManager.usageArticles" : "taxonomyManager.usageFaqs", {
                          count: item.count,
                        })}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {"isActive" in item && (
                        <AdminTooltip content={t("taxonomyManager.categoryVisibility", { name: displayName(item) })}>
                          <span className="inline-flex">
                            <AdminSwitch
                              checked={item.isActive}
                              disabled={visibilityMutation.isPending}
                              onChange={(isActive) => visibilityMutation.mutate({ categoryId: item.id, isActive })}
                              label={t("taxonomyManager.categoryVisibility", { name: displayName(item) })}
                              className="scale-90"
                            />
                          </span>
                        </AdminTooltip>
                      )}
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
        {mode === "categories" ? (
          <CreateArticleCategoryDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            existingCodes={items.map((item) => item.code)}
            onCreated={onCreated}
          />
        ) : (
          <CreateFaqTopicDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            existingCodes={items.map((item) => item.code)}
            onCreated={onCreated}
          />
        )}
      </AdminDialog>

      {deleteTarget && (
        <AdminDialog
          open
          onOpenChange={(next) => !next && !deleteMutation.isPending && setDeleteTarget(null)}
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
