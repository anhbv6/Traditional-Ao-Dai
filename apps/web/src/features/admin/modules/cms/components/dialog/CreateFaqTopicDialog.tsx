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
import { createFaqTopicAction } from "../../actions/cms.actions";
import { type AdminFaqTopic } from "../../types/cms.types";
import { TaxonomyNameField } from "./TaxonomyNameField";

/** Dialog tạo chủ đề FAQ (server tự cấp mã trung lập `ft-0001`) */
export function CreateFaqTopicDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingCodes?: readonly string[];
  onCreated: (topic: AdminFaqTopic) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const notify = useNotify();

  const [prevOpen, setPrevOpen] = useState(open);
  const [nameVi, setNameVi] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [showErrors, setShowErrors] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setNameVi("");
      setNameEn("");
      setLang("vi");
      setShowErrors(false);
    }
  }

  const create = useMutation({
    mutationFn: () => createFaqTopicAction({ name: nameVi.trim(), nameEn: nameEn.trim() }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "FAQ_TOPIC_CREATE_FAILED");
      notify.success(t("toast.topicCreated"));
      onCreated(res.data);
      onOpenChange(false);
    },
    onError: () => notify.error("FAQ_TOPIC_CREATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!nameVi.trim()) {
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
      title={t("topicDialog.title")}
      description={t("topicDialog.description")}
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
            {create.isPending ? t("saving") : t("topicDialog.submit")}
          </button>
        </>
      }
    >
      <TaxonomyNameField
        kind="topic"
        lang={lang}
        onLangChange={setLang}
        names={{ vi: nameVi, en: nameEn }}
        onValueChange={lang === "vi" ? setNameVi : setNameEn}
        error={showErrors && !nameVi.trim() ? t("topicDialog.nameRequired") : undefined}
      />
    </AdminDialog>
  );
}
