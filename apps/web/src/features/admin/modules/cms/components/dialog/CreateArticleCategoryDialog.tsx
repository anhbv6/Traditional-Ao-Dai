"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { toSlug } from "@/features/admin/modules/products";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createArticleCategoryAction } from "../../actions/cms.actions";
import { type AdminArticleCategory } from "../../types/cms.types";
import { ARTICLE_CATEGORY_CODE_REGEX, ARTICLE_CATEGORY_LIMITS } from "../../utils/cmsRules";
import { TaxonomyNameField } from "./TaxonomyNameField";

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
  const notify = useNotify();
  const codeInputRef = useRef<HTMLInputElement>(null);

  const [prevOpen, setPrevOpen] = useState(open);
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [code, setCode] = useState("");
  const [editingCode, setEditingCode] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setName("");
      setNameEn("");
      setLang("vi");
      setCode("");
      setEditingCode(false);
      setShowErrors(false);
    }
  }

  const autoCode = toSlug(name).slice(0, ARTICLE_CATEGORY_LIMITS.code).replace(/-+$/, "");
  const effectiveCode = editingCode ? code : autoCode;
  const codeInvalid = !ARTICLE_CATEGORY_CODE_REGEX.test(effectiveCode);
  const codeTaken = Boolean(effectiveCode) && existingCodes.includes(effectiveCode);
  const codeModeLabel = t(editingCode ? "categoryDialog.useAutoCode" : "categoryDialog.editCode");

  const create = useMutation({
    mutationFn: () => createArticleCategoryAction({ name: name.trim(), nameEn: nameEn.trim(), code: effectiveCode }),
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
    if (codeInvalid) return;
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
        <TaxonomyNameField
          kind="category"
          lang={lang}
          onLangChange={setLang}
          names={{ vi: name, en: nameEn }}
          onValueChange={lang === "vi" ? setName : setNameEn}
          error={showErrors && !name.trim() ? t("categoryDialog.nameRequired") : undefined}
        />
        <AdminTextField
          ref={codeInputRef}
          required
          disabled={!editingCode || create.isPending}
          label={t("categoryDialog.code")}
          hint={t("categoryDialog.codeHint")}
          value={effectiveCode}
          onValueChange={(next) => {
            setCode(next.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, ARTICLE_CATEGORY_LIMITS.code));
          }}
          placeholder={t(editingCode ? "categoryDialog.codeManualPlaceholder" : "categoryDialog.codePlaceholder")}
          fieldClassName={!editingCode ? "cursor-default bg-[#FAFAFA] opacity-100" : undefined}
          inputClassName="font-mono text-sm disabled:cursor-default disabled:text-[#71717A]"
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
            <AdminTooltip content={codeModeLabel}>
              <button
                type="button"
                disabled={create.isPending}
                onClick={() => {
                  if (editingCode) {
                    setEditingCode(false);
                    return;
                  }
                  setCode(autoCode);
                  setEditingCode(true);
                  requestAnimationFrame(() => codeInputRef.current?.focus());
                }}
                aria-label={codeModeLabel}
                className="grid size-7 cursor-pointer place-items-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                {editingCode ? <RotateCcw size={14} aria-hidden /> : <Pencil size={14} aria-hidden />}
              </button>
            </AdminTooltip>
          }
        />
      </div>
    </AdminDialog>
  );
}
