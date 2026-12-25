"use client";

import { useState } from "react";
import { Plus, Scissors, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
} from "@/features/admin/core/ui";
import {
  type AdminProductAttributeOption,
  type AdminProductDesignGroup,
  type AdminProductMaterialOption,
} from "../../types/products.types";
import { ProductMaterialField } from "../editor/ProductMaterialField";
import { ProductQuickAttributeGroupDialog } from "./ProductQuickAttributeGroupDialog";

export interface ProductMaterialDesignDraft {
  materialId: string | null;
  materialColorId: string | null;
  attributeIds: string[];
}

interface ProductMaterialDesignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: ProductMaterialDesignDraft;
  materials: AdminProductMaterialOption[];
  designGroups: AdminProductDesignGroup[];
  attributes: AdminProductAttributeOption[];
  saving: boolean;
  onSave: (next: ProductMaterialDesignDraft) => Promise<boolean>;
  onGroupCreated: (group: AdminProductDesignGroup) => void;
  onAttributesCreated: (attributes: AdminProductAttributeOption[]) => void;
}

/**
 * Dialog cấu hình Chất liệu vải chính & Đặc tính thiết kế may đo:
 * có nháp cục bộ, Hoàn tác và Lưu trực tiếp độc lập với màn chính.
 */
export function ProductMaterialDesignDialog({
  open,
  onOpenChange,
  initialValue,
  materials,
  designGroups,
  attributes,
  saving,
  onSave,
  onGroupCreated,
  onAttributesCreated,
}: ProductMaterialDesignDialogProps) {
  const t = useTranslations("AdminPage.products");
  const locale = useLocale();
  const [draft, setDraft] = useState<ProductMaterialDesignDraft>(() => ({
    materialId: initialValue.materialId,
    materialColorId: initialValue.materialColorId,
    attributeIds: [...initialValue.attributeIds],
  }));
  const [quickGroupOpen, setQuickGroupOpen] = useState(false);
  const [selectedGroupCode, setSelectedGroupCode] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const sameIds = (a: string[], b: string[]) => {
    if (a.length !== b.length) return false;
    const setA = new Set(a);
    return b.every((id) => setA.has(id));
  };
  const dirty =
    draft.materialId !== initialValue.materialId ||
    draft.materialColorId !== initialValue.materialColorId ||
    !sameIds(draft.attributeIds, initialValue.attributeIds);

  const toggleAttribute = (id: string) => {
    setDraft((prev) => {
      if (prev.attributeIds.includes(id)) {
        return { ...prev, attributeIds: prev.attributeIds.filter((a) => a !== id) };
      }
      const targetAttr = attributes.find((a) => a.id === id);
      const targetGroup = targetAttr ? designGroups.find((g) => g.code === targetAttr.group) : undefined;
      const nextIds =
        targetGroup && !targetGroup.allowMultiple
          ? prev.attributeIds.filter((existingId) => {
              const existingAttr = attributes.find((a) => a.id === existingId);
              return existingAttr?.group !== targetGroup.code;
            })
          : prev.attributeIds;
      return { ...prev, attributeIds: [...nextIds, id] };
    });
  };

  const handleOpenChange = (next: boolean) => {
    if (next || saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={Scissors}
        title={t("materialDialog.title")}
        description={t("materialDialog.description")}
        size="xl"
        bodyClassName="space-y-5"
        footer={
          <>
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        {/* 1. Chất liệu vải chính & màu vải */}
        <div>
          <h3 className="mb-2.5 text-sm font-semibold text-[#09090B]">{t("materialDialog.materialSection")}</h3>
          <ProductMaterialField
            value={draft.materialId}
            onChange={(materialId) => setDraft((prev) => ({ ...prev, materialId }))}
            colorId={draft.materialColorId}
            onColorChange={(materialColorId) => setDraft((prev) => ({ ...prev, materialColorId }))}
            materials={materials}
          />
        </div>

        {/* 2. Đặc tính thiết kế may đo */}
        {designGroups.length > 0 && (
          <div className="border-t border-dashed border-[#E4E4E7] pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#09090B]">{t("materialDialog.designSection")}</h3>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[#71717A]">{t("quickAttribute.missingOptionPrompt")}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroupCode(null);
                    setQuickGroupOpen(true);
                  }}
                  className="cursor-pointer font-medium text-[#09090B] hover:underline"
                >
                  {t("quickAttribute.addNewAction")}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {designGroups.map((designGroup) => {
                const choices = attributes.filter(
                  (a) => a.group === designGroup.code && (a.isActive || draft.attributeIds.includes(a.id))
                );
                const groupLabel = locale === "en" && designGroup.nameEn ? designGroup.nameEn : designGroup.name;
                return (
                  <div
                    key={designGroup.code}
                    className="grid items-center gap-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4"
                  >
                    <span className="text-sm font-medium text-[#3F3F46]">{groupLabel}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {choices.map((choice) => {
                        const on = draft.attributeIds.includes(choice.id);
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleAttribute(choice.id)}
                            className={cn(
                              "h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors",
                              on
                                ? "border-[#18181B] bg-[#18181B] text-white"
                                : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#A1A1AA]"
                            )}
                          >
                            {choice.name}
                          </button>
                        );
                      })}
                      {choices.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedGroupCode(designGroup.code);
                            setQuickGroupOpen(true);
                          }}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-dashed border-[#D4D4D8] px-3 text-xs font-medium text-[#71717A] transition-colors hover:border-[#18181B] hover:text-[#09090B]"
                        >
                          <Plus size={12} aria-hidden />
                          <span>{t("design.addTraitForGroup", { name: groupLabel.toLowerCase() })}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-right text-2xs text-[#71717A]">
              {t("materialDialog.selectedTraits", { count: draft.attributeIds.length })}
            </p>
          </div>
        )}
      </AdminDialog>

      {quickGroupOpen && (
        <ProductQuickAttributeGroupDialog
          groups={designGroups}
          initialGroupCode={selectedGroupCode}
          onClose={() => {
            setQuickGroupOpen(false);
            setSelectedGroupCode(null);
          }}
          onGroupCreated={onGroupCreated}
          onAttributesCreated={(newAttributes) => {
            onAttributesCreated(newAttributes);
            setDraft((prev) => ({
              ...prev,
              attributeIds: [
                ...prev.attributeIds,
                ...newAttributes.map((a) => a.id).filter((id) => !prev.attributeIds.includes(id)),
              ],
            }));
          }}
        />
      )}

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() =>
          setDraft({
            materialId: initialValue.materialId,
            materialColorId: initialValue.materialColorId,
            attributeIds: [...initialValue.attributeIds],
          })
        }
      />

      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
