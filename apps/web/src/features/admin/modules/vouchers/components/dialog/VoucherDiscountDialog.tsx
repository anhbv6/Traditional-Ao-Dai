"use client";

import { useState } from "react";
import { AlertTriangle, Percent, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminField,
  AdminSegmentedControl,
  AdminTextField,
} from "@/features/admin/core/ui";
import { type DiscountType } from "../../types/vouchers.types";

export interface VoucherDiscountDraft {
  discountType: DiscountType;
  valueRaw: string;
  maxRaw: string;
  maxUnlimited: boolean;
  minRaw: string;
  minAnyOrder: boolean;
}

function digitsToNumber(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function LimitToggle({ active, label, onToggle }: { active: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 cursor-pointer items-center rounded-lg px-2 text-2xs font-medium transition-colors",
        active ? "bg-[#18181B] text-white" : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7] hover:text-[#09090B]"
      )}
    >
      {label}
    </button>
  );
}

/**
 * Dialog cấu hình Mức giảm cho mã giảm giá — có nháp cục bộ, `dirty`, xác nhận Hoàn tác / Đóng khi chưa lưu,
 * và lưu trực tiếp lên DB khi đang sửa mã đã tồn tại.
 */
export function VoucherDiscountDialog({
  open,
  onOpenChange,
  initialValue,
  canSaveDirect,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: VoucherDiscountDraft;
  /** true = đang sửa mã đã có trong DB (lưu trực tiếp); false = đang tạo mới (áp dụng vào form) */
  canSaveDirect: boolean;
  saving: boolean;
  onSave: (next: VoucherDiscountDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.vouchers");
  const [draft, setDraft] = useState<VoucherDiscountDraft>(() => ({ ...initialValue }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initialValue);

  const numericValue =
    draft.discountType === "PERCENTAGE"
      ? Number(draft.valueRaw.replace(",", ".")) || 0
      : (digitsToNumber(draft.valueRaw) ?? 0);
  const valueInvalid =
    draft.discountType === "PERCENTAGE" ? !(numericValue > 0 && numericValue <= 100) : !(numericValue > 0);
  const uncapped =
    draft.discountType === "PERCENTAGE" &&
    numericValue >= 20 &&
    (draft.maxUnlimited || !digitsToNumber(draft.maxRaw));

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
    const ok = await onSave({
      ...draft,
      maxRaw: draft.maxUnlimited ? "" : draft.maxRaw,
      minRaw: draft.minAnyOrder ? "" : draft.minRaw,
    });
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
          <AdminField label={t("editor.field.type")}>
            <AdminSegmentedControl
              value={draft.discountType}
              onChange={(next) => setDraft((prev) => ({ ...prev, discountType: next, valueRaw: "" }))}
              options={[
                { value: "PERCENTAGE", label: t("editor.type.PERCENTAGE") },
                { value: "FIXED_AMOUNT", label: t("editor.type.FIXED_AMOUNT") },
              ]}
            />
          </AdminField>

          <div className="grid gap-4 sm:grid-cols-2">
            {draft.discountType === "PERCENTAGE" ? (
              <AdminTextField
                key="percent"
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
                key="amount"
                required
                label={t("editor.field.amount")}
                mask="currency"
                suffix="₫"
                value={draft.valueRaw}
                onValueChange={(next) => setDraft((prev) => ({ ...prev, valueRaw: next }))}
                inputMode="numeric"
                placeholder={t("editor.placeholder.amount")}
                inputClassName="font-mono tabular-nums"
              />
            )}

            {draft.discountType === "PERCENTAGE" && (
              <AdminTextField
                label={t("editor.field.maxDiscount")}
                hint={t("editor.hint.maxDiscount")}
                mask="currency"
                value={draft.maxUnlimited ? "" : draft.maxRaw}
                disabled={draft.maxUnlimited}
                onValueChange={(next) => setDraft((prev) => ({ ...prev, maxRaw: next }))}
                inputMode="numeric"
                placeholder={t("editor.placeholder.maxDiscount")}
                inputClassName="font-mono tabular-nums"
                suffix={
                  <LimitToggle
                    active={draft.maxUnlimited}
                    label={t("editor.autoToggle.unlimited")}
                    onToggle={() =>
                      setDraft((prev) => ({
                        ...prev,
                        maxUnlimited: !prev.maxUnlimited,
                        ...(!prev.maxUnlimited ? { maxRaw: "" } : {}),
                      }))
                    }
                  />
                }
              />
            )}

            <AdminTextField
              label={t("editor.field.minOrder")}
              hint={t("editor.hint.minOrder")}
              mask="currency"
              value={draft.minAnyOrder ? "" : draft.minRaw}
              disabled={draft.minAnyOrder}
              onValueChange={(next) => setDraft((prev) => ({ ...prev, minRaw: next }))}
              inputMode="numeric"
              placeholder={t("editor.placeholder.minOrder")}
              inputClassName="font-mono tabular-nums"
              suffix={
                <LimitToggle
                  active={draft.minAnyOrder}
                  label={t("editor.autoToggle.anyOrder")}
                  onToggle={() =>
                    setDraft((prev) => ({
                      ...prev,
                      minAnyOrder: !prev.minAnyOrder,
                      ...(!prev.minAnyOrder ? { minRaw: "" } : {}),
                    }))
                  }
                />
              }
            />
          </div>

          {uncapped && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
              <p>{t("editor.uncappedWarning")}</p>
            </div>
          )}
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
