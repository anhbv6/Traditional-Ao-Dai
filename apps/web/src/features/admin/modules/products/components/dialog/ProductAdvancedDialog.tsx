"use client";

import { useState } from "react";
import { Boxes, ExternalLink, MessageSquareText, Scissors, SlidersHorizontal, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminSwitch,
} from "@/features/admin/core/ui";

export interface ProductAdvancedDraft {
  isFeatured: boolean;
}

/**
 * Dialog tùy chọn nâng cao của sản phẩm:
 * - Công tắc `AdminSwitch` cho Sản phẩm nổi bật (đồng bộ với Tùy chọn nâng cao của Bộ sưu tập).
 * - Các liên kết nhanh tới kho SKU, kho cây vải và đánh giá sản phẩm.
 */
export function ProductAdvancedDialog({
  open,
  onOpenChange,
  initialValue,
  productCode,
  hasMaterial,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: ProductAdvancedDraft;
  productCode: string;
  hasMaterial: boolean;
  saving: boolean;
  onSave: (next: ProductAdvancedDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.products");
  const [draft, setDraft] = useState<ProductAdvancedDraft>(() => ({ ...initialValue }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = draft.isFeatured !== initialValue.isFeatured;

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
        icon={SlidersHorizontal}
        title={t("advancedDialog.title")}
        description={t("advancedDialog.description")}
        size="md"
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
        <div className="space-y-5">
          {/* Công tắc Sản phẩm nổi bật dùng AdminSwitch */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#09090B]">{t("field.isFeatured")}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("hints.featuredHint")}</p>
            </div>
            <AdminSwitch
              checked={draft.isFeatured}
              onChange={(isFeatured) => setDraft({ isFeatured })}
              label={t("field.isFeatured")}
              className="mt-0.5"
            />
          </div>

          {/* Liên kết kho hàng & đánh giá */}
          <div className="border-t border-dashed border-[#E4E4E7] pt-4">
            <span className="mb-2 block text-xs font-medium text-[#71717A]">{t("options.warehouseTitle")}</span>
            <div className="space-y-1">
              <a
                href={`/admin/inventory/skus?search=${encodeURIComponent(productCode)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <span className="flex items-center gap-2">
                  <Boxes size={14} className="text-[#71717A]" aria-hidden />
                  {t("options.skuStock")}
                </span>
                <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
              </a>
              {hasMaterial && (
                <a
                  href={`/admin/inventory/fabrics?search=${encodeURIComponent(productCode)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  <span className="flex items-center gap-2">
                    <Scissors size={14} className="text-[#71717A]" aria-hidden />
                    {t("options.fabricStock")}
                  </span>
                  <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
                </a>
              )}
              <Link
                href={`/admin/reviews/products?search=${encodeURIComponent(productCode)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <span className="flex items-center gap-2">
                  <MessageSquareText size={14} className="text-[#71717A]" aria-hidden />
                  {t("options.productReviews")}
                </span>
                <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => setDraft({ ...initialValue })}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
