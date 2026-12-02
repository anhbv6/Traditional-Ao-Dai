"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { toSlug } from "@/features/admin/modules/products";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextField,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { createArticleCategoryAction } from "../../actions/cms.actions";
import { type AdminArticleCategory } from "../../types/cms.types";
import { ARTICLE_CATEGORY_CODE_REGEX, ARTICLE_CATEGORY_LIMITS } from "../../utils/cmsRules";

/** Dialog tạo chuyên mục bài viết mới */
export function CreateArticleCategoryDialog({
  open,
  onOpenChange,
  existingCodes,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingCodes: readonly string[];
  onCreated: (category: AdminArticleCategory) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();

  const [prevOpen, setPrevOpen] = useState(open);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeTouched, setCodeTouched] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName("");
      setCode("");
      setCodeTouched(false);
      setShowErrors(false);
    }
  }

  const effectiveCode = (codeTouched ? code : toSlug(name)).slice(0, ARTICLE_CATEGORY_LIMITS.code);
  const codeInvalid = !ARTICLE_CATEGORY_CODE_REGEX.test(effectiveCode);
  const codeTaken = Boolean(effectiveCode) && existingCodes.includes(effectiveCode);

  const create = useMutation({
    mutationFn: () => {
      const trimmed = name.trim();
      return createArticleCategoryAction({
        name: trimmed,
        nameEn: locale === "en" ? trimmed : "",
        code: effectiveCode,
      });
    },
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
    if (!name.trim() || codeInvalid) return;
    if (codeTaken) return notify.error("ARTICLE_CATEGORY_CODE_TAKEN");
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
      <div className="space-y-4">
        <AdminTextField
          autoFocus
          required
          label={t("categoryDialog.name")}
          value={name}
          onValueChange={(next) => setName(next.slice(0, ARTICLE_CATEGORY_LIMITS.name))}
          placeholder={t("categoryDialog.namePlaceholder")}
          error={showErrors && !name.trim() ? t("categoryDialog.nameRequired") : undefined}
        />
        <AdminTextField
          required
          label={t("categoryDialog.code")}
          hint={t("categoryDialog.codeHint")}
          value={effectiveCode}
          onValueChange={(next) => {
            setCodeTouched(true);
            setCode(next.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, ARTICLE_CATEGORY_LIMITS.code));
          }}
          placeholder={t("categoryDialog.codePlaceholder")}
          inputClassName="font-mono text-sm"
          error={
            showErrors
              ? codeInvalid
                ? t("categoryDialog.codeInvalid")
                : codeTaken
                  ? t("categoryDialog.codeTaken")
                  : undefined
              : codeTaken
                ? t("categoryDialog.codeTaken")
                : undefined
          }
          suffix={
            <AdminTooltip content={t("categoryDialog.regenerateCode")}>
              <button
                type="button"
                onClick={() => {
                  setCodeTouched(true);
                  setCode(toSlug(name).slice(0, ARTICLE_CATEGORY_LIMITS.code));
                }}
                aria-label={t("categoryDialog.regenerateCode")}
                className="grid size-7 cursor-pointer place-items-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <Sparkles size={14} />
              </button>
            </AdminTooltip>
          }
        />
      </div>
    </AdminDialog>
  );
}
