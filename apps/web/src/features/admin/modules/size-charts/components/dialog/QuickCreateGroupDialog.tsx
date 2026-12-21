"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUPS, type ProductGroup } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createCategoryAction } from "@/features/admin/modules/categories";

interface QuickCreateGroupDialogProps {
  open: boolean;
  defaultGroup: ProductGroup;
  onOpenChange: (open: boolean) => void;
  onCreated: (group: ProductGroup) => void;
}

/**
 * Dialog tạo nhanh Nhóm gốc (cấp 1) ngay từ dropdown "Nhóm hàng" của Bảng size mẫu —
 * tham khảo cùng biểu mẫu và Server Action của màn Loại sản phẩm.
 */
export function QuickCreateGroupDialog({
  open,
  defaultGroup,
  onOpenChange,
  onCreated,
}: QuickCreateGroupDialogProps) {
  const t = useTranslations("AdminPage.categories");
  const tLang = useTranslations("AdminPage.langSuffix");
  const tSizing = useTranslations("AdminPage.sizing");
  const locale = useLocale();
  const notify = useNotify();

  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [group, setGroup] = useState<ProductGroup>(defaultGroup);
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isDirty =
    Boolean(name.trim() || nameEn.trim() || description.trim() || descriptionEn.trim()) ||
    group !== defaultGroup ||
    !isActive;

  const reset = () => {
    setName("");
    setNameEn("");
    setDescription("");
    setDescriptionEn("");
    setGroup(defaultGroup);
    setIsActive(true);
    setNameError(false);
    setLang(locale === "en" ? "en" : "vi");
  };

  const handleClose = (nextOpen: boolean) => {
    if (isSaving) return;
    if (!nextOpen && isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(nextOpen);
    if (!nextOpen) reset();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setLang("vi");
      setNameError(true);
      return;
    }

    setIsSaving(true);
    try {
      const res = await createCategoryAction({
        name: name.trim(),
        nameEn: nameEn.trim(),
        slug: "",
        description: description.trim(),
        descriptionEn: descriptionEn.trim(),
        group,
        isActive,
        defaultSizeChartId: "",
        parentId: null,
        sizeChartMode: "preset",
        sizeChart: null,
      });
      if (!res.success) {
        notify.error(res.error, "CATEGORY_CREATE_FAILED");
        return;
      }
      notify.success(t("editor.created"));
      onCreated(group);
      reset();
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <AdminDialog
        open
        onOpenChange={handleClose}
        title={t("editor.createTitle")}
        description={t("editor.rootDescription")}
        size="lg"
        onSubmit={handleSubmit}
        bodyClassName="space-y-4"
        footer={
          <>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleClose(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("editor.cancel")}
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {isSaving ? t("processing") : t("editor.create")}
            </button>
          </>
        }
      >
        <div key={lang} role="tabpanel" className="space-y-4">
          <AdminTextField
            autoFocus
            clearable
            required={lang === "vi"}
            label={`${t("field.name")} ${tLang(lang)}`}
            value={lang === "vi" ? name : nameEn}
            onValueChange={(value) => {
              if (lang === "vi") {
                setName(value);
                setNameError(false);
              } else {
                setNameEn(value);
              }
            }}
            placeholder={t(`editor.placeholders.${lang}.name`)}
            error={lang === "vi" && nameError ? t("editor.nameRequired") : undefined}
            languageSelector={{
              value: lang,
              languages: ADMIN_CONTENT_LANGS,
              label: t("editor.langLabel"),
              onChange: setLang,
              missing: !nameEn.trim() ? { languages: ["en"], label: t("editor.langLabel") } : undefined,
            }}
          />

          <AdminField required label={t("field.group")} hint={t("editor.groupHint")}>
            <AdminFilterSelect
              value={group}
              onChange={setGroup}
              options={PRODUCT_GROUPS.map((item) => ({
                value: item,
                label: tSizing(`group.${item}`),
              }))}
              className="h-10 w-full"
            />
          </AdminField>

          <AdminTextArea
            label={`${t("field.description")} ${tLang(lang)}`}
            value={lang === "vi" ? description : descriptionEn}
            onValueChange={(value) => {
              if (lang === "vi") setDescription(value);
              else setDescriptionEn(value);
            }}
            rows={2}
            placeholder={t(`editor.placeholders.${lang}.description`)}
          />
        </div>

        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#09090B]">{t("field.isActive")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("field.isActiveHint")}</span>
          </span>
          <AdminSwitch checked={isActive} onChange={setIsActive} label={t("field.isActive")} />
        </div>
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => {
          reset();
          onOpenChange(false);
        }}
      />
    </>
  );
}
