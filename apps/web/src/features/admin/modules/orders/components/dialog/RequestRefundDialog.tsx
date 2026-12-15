"use client";

import { useState, type FormEvent } from "react";
import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
  AdminTextField,
} from "@/features/admin/core/ui";
import { type AdminOrderRow } from "../../types/orders.types";
import { useVnd } from "../shared/OrderParts";

const digits = (raw: string) => (raw.replace(/\D/g, "") ? Number(raw.replace(/\D/g, "")) : 0);

/** Gửi yêu cầu hoàn tiền cho đơn đã thu tiền — Super Admin duyệt xong hệ thống tự ghi OrderPaymentEntry(REFUND) */
export function RequestRefundDialog({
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
  const [amountRaw, setAmountRaw] = useState(String(order.paidAmount));
  const [reason, setReason] = useState("");

  const amount = digits(amountRaw);
  const exceeds = amount > order.paidAmount;
  const invalid = amount <= 0 || exceeds || !reason.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalid) return;
    onSubmit({ amount, reason: reason.trim() });
  };

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      icon={RotateCcw}
      tone="danger"
      title={t("refundDialog.title", { code: order.orderNumber })}
      description={t("refundDialog.description")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={pending || invalid} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
            {pending ? t("processing") : t("refundDialog.submit")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAFAFA] px-3.5 py-2.5 text-sm">
          <span className="text-[#71717A]">{t("refundDialog.paidLabel")}</span>
          <span className="font-mono font-semibold tabular-nums text-[#09090B]">{vnd(order.paidAmount)}</span>
        </div>

        <AdminTextField
          required
          label={t("refundDialog.amount")}
          mask="currency"
          suffix="₫"
          value={amountRaw}
          onValueChange={setAmountRaw}
          inputMode="numeric"
          placeholder={t("refundDialog.amountPlaceholder")}
          error={exceeds ? t("refundDialog.exceeds", { paid: vnd(order.paidAmount) }) : undefined}
          inputClassName="font-mono tabular-nums"
        />

        <AdminTextArea
          required
          label={t("refundDialog.reason")}
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={t("refundDialog.reasonPlaceholder")}
        />
      </div>
    </AdminDialog>
  );
}
