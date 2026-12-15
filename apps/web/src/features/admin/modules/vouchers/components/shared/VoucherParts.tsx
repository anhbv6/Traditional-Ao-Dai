"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { cn } from "@/lib/utils";
import { AdminStatusText, type AdminStatusTone } from "@/features/admin/core/ui";
import { type AdminVoucher, type DiscountType } from "../../types/vouchers.types";
import { SHOP_TIME_ZONE, endReason, voucherState, type VoucherState } from "../../utils/voucherRules";

export type OfferRule = {
  discountType: DiscountType;
  value: number;
  minOrderValue: number | null;
  maxDiscount: number | null;
  perCustomerLimit?: number | null;
  excludeCustom?: boolean;
};

/** "Giảm 10% · tối đa 200.000 ₫" + dòng điều kiện "Đơn từ 1.000.000 ₫ · Tối đa 1 lượt/khách · Không áp may đo" */
export function useOfferText() {
  const t = useTranslations("AdminPage.vouchers");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  return (rule: OfferRule) => {
    const headline =
      rule.discountType === "PERCENTAGE"
        ? t("offer.percent", { value: format.number(rule.value, { maximumFractionDigits: 1 }) })
        : t("offer.fixed", { amount: formatVnd(rule.value, locale) });
    const cap = rule.discountType === "PERCENTAGE" && rule.maxDiscount ? t("offer.cap", { amount: formatVnd(rule.maxDiscount, locale) }) : null;
    const conditionParts = [
      rule.minOrderValue ? t("offer.min", { amount: formatVnd(rule.minOrderValue, locale) }) : t("offer.anyOrder"),
      ...(rule.perCustomerLimit ? [t("offer.perCustomer", { count: rule.perCustomerLimit })] : []),
      ...(rule.excludeCustom ? [t("offer.excludeCustom")] : []),
    ];
    return { headline, cap, condition: conditionParts.join(" · ") };
  };
}

const STATE_TONE: Record<VoucherState, AdminStatusTone> = {
  RUNNING: "success",
  SCHEDULED: "warning",
  ENDED: "neutral",
  DISABLED: "neutral",
};

/** Trạng thái coupon — "hết hạn" và "hết lượt" ghi riêng để biết nên gia hạn hay nâng lượt */
export function VoucherStateText({ voucher, now }: { voucher: AdminVoucher; now: string }) {
  const t = useTranslations("AdminPage.vouchers");
  const state = voucherState(voucher, now);
  const reason = state === "ENDED" ? endReason(voucher, now) : null;
  return <AdminStatusText tone={STATE_TONE[state]}>{reason ? t(`state.${reason}`) : t(`state.${state}`)}</AdminStatusText>;
}

/** Lượt dùng: "12 / 50" + thanh mảnh; không giới hạn thì chỉ số đã dùng */
export function UsageMeter({ used, limit, className }: { used: number; limit: number | null; className?: string }) {
  const t = useTranslations("AdminPage.vouchers");
  return (
    <div className={cn("min-w-0", className)}>
      <p className="font-mono text-sm tabular-nums text-[#09090B]">
        {used}
        <span className="text-[#A1A1AA]"> / {limit ?? "∞"}</span>
      </p>
      {limit !== null ? (
        <span aria-hidden className="mt-1.5 block h-1 w-full max-w-28 overflow-hidden rounded-full bg-[#F4F4F5]">
          <span className="block h-full rounded-full bg-[#3F3F46]" style={{ width: `${Math.min(100, (used / Math.max(limit, 1)) * 100)}%` }} />
        </span>
      ) : (
        <p className="mt-0.5 text-xs text-[#71717A]">{t("unlimited")}</p>
      )}
    </div>
  );
}

const TICKET_THEME: Record<
  DiscountType,
  {
    bodyBg: string;
    stubBg: string;
    border: string;
    divider: string;
    eyebrow: string;
    headline: string;
    ribbonBg: string;
    ribbonText: string;
    subtext: string;
    codeLabel: string;
    code: string;
    motifPrimary: string;
    motifSecondary: string;
    motifAccent: string;
  }
> = {
  /** Giảm theo % — nền đỏ son / rượu vang đậm sang trọng, chữ kem lụa & dải nhấn vàng nắng */
  PERCENTAGE: {
    bodyBg: "bg-[#7C1D24]",
    stubBg: "bg-[#65151B]",
    border: "border-[#65151B]",
    divider: "border-[#F3C87B]/45",
    eyebrow: "text-[#F7D9A4]/85",
    headline: "text-[#FFF6E5]",
    ribbonBg: "bg-[#F3C87B]",
    ribbonText: "text-[#4A0D12]",
    subtext: "text-[#FBE8D3]/85",
    codeLabel: "text-[#F7D9A4]/70",
    code: "text-[#FFF8EC]",
    motifPrimary: "#F3C87B",
    motifSecondary: "#E88B6A",
    motifAccent: "#FFF6E5",
  },
  /** Giảm số tiền cố định — nền xanh chàm trầm (đậm chất Tây Bắc), chữ vàng kem & dải nhấn san hô ấm */
  FIXED_AMOUNT: {
    bodyBg: "bg-[#163D47]",
    stubBg: "bg-[#102E36]",
    border: "border-[#102E36]",
    divider: "border-[#E9DF85]/40",
    eyebrow: "text-[#F2A684]/90",
    headline: "text-[#EFE988]",
    ribbonBg: "bg-[#EC7B57]",
    ribbonText: "text-[#102B33]",
    subtext: "text-[#D9ECEF]/85",
    codeLabel: "text-[#D9ECEF]/65",
    code: "text-[#FFFBE6]",
    motifPrimary: "#EC7B57",
    motifSecondary: "#EFE988",
    motifAccent: "#F7D9A4",
  },
};

/** Họa tiết hoa lá tối giản bên phải vé (gợi phong cách vé in thủ công) */
function TicketMotif({ primary, secondary, accent }: { primary: string; secondary: string; accent: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 120"
      fill="none"
      className="pointer-events-none absolute -right-3 -top-2 size-28 opacity-90"
    >
      {/* Bông hoa 5 cánh */}
      <g transform="translate(76 34)">
        <circle cx="0" cy="-12" r="8" fill={primary} />
        <circle cx="11.4" cy="-3.7" r="8" fill={primary} />
        <circle cx="7" cy="9.7" r="8" fill={primary} />
        <circle cx="-7" cy="9.7" r="8" fill={primary} />
        <circle cx="-11.4" cy="-3.7" r="8" fill={primary} />
        <circle cx="0" cy="0" r="4.5" fill={accent} />
      </g>
      {/* Lá cong phía dưới */}
      <path d="M58 98C62 76 80 62 106 64C102 88 84 102 58 98Z" fill={secondary} fillOpacity="0.85" />
      <path d="M62 95C76 84 88 76 102 67" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.55" />
      {/* Chấm trang trí nhỏ */}
      <circle cx="42" cy="24" r="3" fill={secondary} fillOpacity="0.7" />
      <circle cx="98" cy="96" r="2.5" fill={accent} fillOpacity="0.6" />
    </svg>
  );
}

/**
 * Phiếu coupon xem trước — mô phỏng vé giấy in màu thật ngoài đời với bảng màu riêng theo từng loại giảm giá
 * (ngoại lệ tông đơn sắc admin theo AGENTS.md §8 cho màn xem trước): nội dung trải rộng, dải nhấn nổi bật,
 * họa tiết hoa lá góc phải và cuống phiếu đục lỗ khoét lõm hai mép.
 */
export function VoucherTicket({
  code,
  rule,
  startDate,
  endDate,
  muted,
}: {
  code: string;
  rule: OfferRule;
  startDate: string | null;
  endDate: string | null;
  muted?: boolean;
}) {
  const t = useTranslations("AdminPage.vouchers");
  const format = useFormatter();
  const offer = useOfferText()(rule);
  const theme = TICKET_THEME[rule.discountType];
  const day = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "numeric", year: "numeric", timeZone: SHOP_TIME_ZONE });
  const ribbonText = offer.cap ? `${offer.cap} · ${offer.condition}` : offer.condition;

  return (
    <div className={cn("relative drop-shadow-[0_4px_12px_rgba(9,9,11,0.08)] transition-opacity", muted && "opacity-60 grayscale-[40%]")}>
      {/* Thân vé chính — trải rộng, không viền ngoài, chữ lớn & họa tiết góc phải */}
      <div className={cn("relative overflow-hidden rounded-t-2xl px-5 pb-5 pt-5", theme.bodyBg)}>
        <TicketMotif primary={theme.motifPrimary} secondary={theme.motifSecondary} accent={theme.motifAccent} />

        <div className="relative z-10 max-w-[78%]">
          <p className={cn("text-2xs font-semibold uppercase tracking-[0.14em]", theme.eyebrow)}>
            {t("ticket.brand")} · {t(`editor.type.${rule.discountType}`)}
          </p>
          <p className={cn("mt-2 text-3xl font-bold leading-none tracking-tight", theme.headline)}>{offer.headline}</p>
          <p className={cn("mt-2.5 text-xs font-medium leading-relaxed", theme.subtext)}>{ribbonText}</p>
        </div>
      </div>

      {/* Đường đục lỗ khoét lõm hai mép: nửa trên khớp thân vé, nửa dưới khớp cuống vé */}
      <div aria-hidden className="relative flex h-5 items-center">
        <span className={cn("pointer-events-none absolute inset-x-0 top-0 h-1/2", theme.bodyBg)} />
        <span className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-1/2", theme.stubBg)} />
        <span className="relative z-10 h-5 w-2.5 shrink-0 rounded-r-full bg-[#FAFAFA]" />
        <span className={cn("relative z-10 mx-2 flex-1 border-t-2 border-dotted", theme.divider)} />
        <span className="relative z-10 h-5 w-2.5 shrink-0 rounded-l-full bg-[#FAFAFA]" />
      </div>

      {/* Cuống vé: mã in đậm + hạn dùng */}
      <div className={cn("flex items-end justify-between gap-3 rounded-b-2xl px-5 pb-4 pt-2.5", theme.stubBg)}>
        <div className="min-w-0">
          <p className={cn("text-2xs uppercase tracking-wider", theme.codeLabel)}>{t("ticket.code")}</p>
          <p className={cn("mt-0.5 truncate font-mono text-lg font-semibold tracking-wider", theme.code)}>{code || "—"}</p>
        </div>
        <p className={cn("shrink-0 text-right font-mono text-2xs leading-relaxed tabular-nums", theme.subtext)}>
          {startDate && endDate ? (
            <>
              {day(startDate)}
              <br />→ {day(endDate)}
            </>
          ) : (
            t("ticket.noDates")
          )}
        </p>
      </div>
    </div>
  );
}
