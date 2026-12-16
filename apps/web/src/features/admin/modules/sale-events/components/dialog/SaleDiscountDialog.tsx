"use client";

import { useState } from "react";
import { Percent, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { computeSalePrice, type SaleDiscountType } from "@repo/shared/promotions";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminField,
  AdminSegmentedControl,
  AdminTextField,
} from "@/features/admin/core/ui";

export interface SaleDiscountDraft {
  discountType: SaleDiscountType;
  valueRaw: string;
}

function parseDigits(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Dialog cấu hình Mức giảm của chương trình sale — có nháp cục bộ, `dirty`, xác nhận Hoàn tác / Đóng khi chưa lưu,
 * và lưu trực tiếp lên DB khi đang sửa chương trình đã tồn tại.
 */
export function SaleDiscountDialog({
  open,
  onOpenChange,
  initialValue,
  exampleBase,
  canSaveDirect,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: SaleDiscountDraft;
  exampleBase: number;
  canSaveDirect: boolean;
  saving: boolean;
  onSave: (next: SaleDiscountDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.saleEvents");
  const locale = useLocale() as Locale;
  const [draft, setDraft] = useState<SaleDiscountDraft>(() => ({ ...initialValue }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initialValue);

  const numericValue =
    draft.discountType === "PERCENTAGE"
      ? Number(draft.valueRaw.replace(",", ".")) || 0
      : (parseDigits(draft.valueRaw) ?? 0);
  const valueInvalid =
    draft.discountType === "PERCENTAGE" ? !(numericValue > 0 && numericValue <= 90) : !(numericValue > 0);
  const exampleSale = computeSalePrice(exampleBase, { discountType: draft.discountType, value: numericValue });

  const handleOpenChange = (next: boolean) => {
    if (next) return;
    if (saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    if (valueInvalid) return;
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        size="lg"
        icon={Percent}
        title={t("editor.sections.discount")}
        description={t("editor.discountDialog.description")}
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
              disabled={!dirty || saving || valueInvalid}
              onClick={handleSave}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("saving") : canSaveDirect ? t("editor.save") : t("editor.discountDialog.done")}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <AdminField label={t("editor.field.discountType")}>
            <AdminSegmentedControl
              value={draft.discountType}
              onChange={(next) => setDraft({ discountType: next, valueRaw: "" })}
              options={(["PERCENTAGE", "FIXED_AMOUNT", "FIXED_PRICE"] as const).map((item) => ({
                value: item,
                label: t(`discountType.${item}`),
              }))}
            />
          </AdminField>

          {draft.discountType === "PERCENTAGE" ? (
            <AdminTextField
              key="sale-percent"
              required
              label={t("editor.field.percent")}
              value={draft.valueRaw}
              onValueChange={(next) => setDraft((prev) => ({ ...prev, valueRaw: next.replace(/[^0-9.,]/g, "") }))}
              inputMode="decimal"
              suffix="%"
              placeholder={t("editor.placeholder.percent")}
              inputClassName="font-mono tabular-nums"
            />
          ) : (
            <AdminTextField
              key={`sale-${draft.discountType}`}
              required
              label={t(draft.discountType === "FIXED_AMOUNT" ? "editor.field.fixedAmount" : "editor.field.fixedPrice")}
              mask="currency"
              suffix="₫"
              value={draft.valueRaw}
              onValueChange={(next) => setDraft((prev) => ({ ...prev, valueRaw: next }))}
              inputMode="numeric"
              placeholder={t("editor.placeholder.amount")}
              inputClassName="font-mono tabular-nums"
            />
          )}

          <p className="text-xs text-[#71717A]">
            {t("editor.offerExample", {
              base: formatVnd(exampleBase, locale),
              sale: formatVnd(exampleSale, locale),
            })}
          </p>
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
