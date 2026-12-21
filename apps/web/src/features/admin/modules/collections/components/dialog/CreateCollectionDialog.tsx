"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextField,
} from "@/features/admin/core/ui";
import { createCollectionAction } from "../../actions/collections.actions";

/** Tạo nhanh bộ sưu tập nháp (server tự cấp mã BST-0001) rồi chuyển sang trình soạn để điền chi tiết */
export function CreateCollectionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.collections");
  const tLang = useTranslations("AdminPage.langSuffix");
  const notify = useNotify();
  const router = useRouter();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createCollectionAction({ name });
      if (!res.success) {
        notify.error(res.error, "COLLECTION_CREATE_FAILED");
        return;
      }
      notify.success(t("create.success"));
      router.push(`/admin/catalog/collections/${res.data.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("create.title")}
      description={t("create.description")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {isSubmitting ? t("processing") : t("create.submit")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <AdminTextField
          autoFocus
          clearable
          required
          label={`${t("field.name")} ${tLang("vi")}`}
          value={name}
          onValueChange={(value) => {
            setName(value);
            setNameError(false);
          }}
          placeholder={t("field.placeholders.vi.name")}
          error={nameError ? t("create.nameRequired") : undefined}
        />
      </div>
    </AdminDialog>
  );
}
