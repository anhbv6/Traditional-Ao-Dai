"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createArticleCategoryAction } from "../../actions/cms.actions";
import { type AdminArticleCategory } from "../../types/cms.types";
import { TaxonomyNameField } from "./TaxonomyNameField";

/** Dialog tạo chuyên mục bài viết mới (server tự cấp mã trung lập `ac-0001`) */
export function CreateArticleCategoryDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingCodes?: readonly string[];
  onCreated: (category: AdminArticleCategory) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const notify = useNotify();

  const [prevOpen, setPrevOpen] = useState(open);
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [showErrors, setShowErrors] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName("");
      setNameEn("");
      setLang("vi");
      setShowErrors(false);
    }
  }

  const create = useMutation({
    mutationFn: () => createArticleCategoryAction({ name: name.trim(), nameEn: nameEn.trim() }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_CATEGORY_CREATE_FAILED");
      notify.success(t("toast.categoryCreated"));
      onCreated(res.data);
      onOpenChange(false);
    },
    onError: () => notify.error("ARTICLE_CATEGORY_CREATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!name.trim()) {
      setLang("vi");
      return;
    }
    create.mutate();
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && create.isPending) return;
        onOpenChange(next);
      }}
      size="md"
      title={t("categoryDialog.title")}
      description={t("categoryDialog.description")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={create.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button type="submit" disabled={create.isPending} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {create.isPending ? t("saving") : t("categoryDialog.submit")}
          </button>
        </>
      }
    >
      <TaxonomyNameField
        kind="category"
        lang={lang}
        onLangChange={setLang}
        names={{ vi: name, en: nameEn }}
        onValueChange={lang === "vi" ? setName : setNameEn}
        error={showErrors && !name.trim() ? t("categoryDialog.nameRequired") : undefined}
      />
    </AdminDialog>
  );
}
