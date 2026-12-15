"use client";

import { useState, type FormEvent } from "react";
import { Percent } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
  AdminTextField,
} from "@/features/admin/core/ui";
import { type AdminOrderRow } from "../../types/orders.types";
import { useVnd } from "../shared/OrderParts";

const digits = (raw: string) => (raw.replace(/\D/g, "") ? Number(raw.replace(/\D/g, "")) : 0);

/** Gửi yêu cầu giảm giá tay cho đơn hàng — Super Admin duyệt xong hệ thống tự trừ totalAmount & cộng discountAmount */
export function RequestDiscountDialog({
  order,
  pending,
  onOpenChange,
  onSubmit,
}: {
  order: AdminOrderRow;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: { amount: number; reason: string }) => void;
}) {
  const t = useTranslations("AdminPage.orders");
  const vnd = useVnd();
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const [amountRaw, setAmountRaw] = useState("");
  const [reason, setReason] = useState("");

  const amount = digits(amountRaw);
  const exceeds = amount > remaining;
  const invalid = amount <= 0 || exceeds || !reason.trim();
  const nextTotal = Math.max(order.paidAmount, order.totalAmount - (exceeds ? 0 : amount));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalid) return;
    onSubmit({ amount, reason: reason.trim() });
  };

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      icon={Percent}
      title={t("discountDialog.title", { code: order.orderNumber })}
      description={t("discountDialog.description")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={pending || invalid} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {pending ? t("processing") : t("discountDialog.submit")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAFAFA] px-3.5 py-2.5 text-sm">
          <span className="text-[#71717A]">{t("discountDialog.remainingLabel")}</span>
          <span className="font-mono font-semibold tabular-nums text-[#09090B]">{vnd(remaining)}</span>
        </div>

        <AdminTextField
          required
          label={t("discountDialog.amount")}
          mask="currency"
          suffix="₫"
          value={amountRaw}
          onValueChange={setAmountRaw}
          inputMode="numeric"
          placeholder={t("discountDialog.amountPlaceholder")}
          error={exceeds ? t("discountDialog.exceeds", { remaining: vnd(remaining) }) : undefined}
          inputClassName="font-mono tabular-nums"
        />

        {amount > 0 && !exceeds && (
          <p className="text-xs text-[#71717A]">
            {t("discountDialog.previewTotal")}:{" "}
            <strong className="font-mono tabular-nums text-[#09090B]">{vnd(nextTotal)}</strong>
          </p>
        )}

        <AdminTextArea
          required
          label={t("discountDialog.reason")}
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={t("discountDialog.reasonPlaceholder")}
        />
      </div>
    </AdminDialog>
  );
}
