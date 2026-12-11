"use client";

import { Banknote, Calculator, ChevronRight, CreditCard, MapPin, PiggyBank, QrCode, Scissors, SlidersHorizontal, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { ADMIN_CARD_CLASS, AdminNoticeHint, type AdminNotice } from "@/features/admin/core/ui";
import { cn } from "@/lib/utils";
import { type ShippingPaymentSettings } from "../../types/shippingPayment.types";

const CONFIGURATION_SECTIONS = [
  { key: "methods", icon: CreditCard },
  { key: "carriers", icon: Truck },
  { key: "zones", icon: MapPin },
  { key: "tailoring", icon: Scissors },
  { key: "simulator", icon: Calculator },
  { key: "advanced", icon: SlidersHorizontal },
] as const;

const PAYMENT_ICONS = { COD: Banknote, BANK_TRANSFER: QrCode, DEPOSIT: PiggyBank };

export type ConfigurationSection = (typeof CONFIGURATION_SECTIONS)[number]["key"];

export function ShippingPaymentPreview({
  savedSettings,
  notices,
  onConfigure,
}: {
  savedSettings: ShippingPaymentSettings;
  notices: AdminNotice[];
  onConfigure: (section: ConfigurationSection) => void;
}) {
  const t = useTranslations("AdminPage.shippingPayment.configuration");
  const methods = savedSettings.methods.filter(({ enabled }) => enabled);
  const optionDescriptions = {
    methods: t("methodsSummary", { count: methods.length }),
    carriers: t("carriersSummary", { count: savedSettings.carriers.filter(({ isActive }) => isActive).length }),
    zones: t("zonesSummary", { count: savedSettings.zones.length }),
    tailoring: t("tailoringSummary"),
    simulator: t("simulatorSummary"),
    advanced: t("advancedSummary"),
  };

  return (
    <aside className={cn(ADMIN_CARD_CLASS, "min-w-0 overflow-x-hidden text-[#09090B] @4xl:admin-sticky-card")}>
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t("summaryTitle")}</h2>
          {notices.length > 0 && (
            <AdminNoticeHint notices={notices} title={t("notices")} ariaLabel={t("notices")} className="m-0" />
          )}
        </div>
        {methods.length ? (
          <ul className="flex flex-wrap gap-2">
            {methods.map(({ method }) => {
              const Icon = PAYMENT_ICONS[method];
              return (
                <li key={method} className="inline-flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs font-medium">
                  <Icon size={14} className="shrink-0 text-[#71717A]" aria-hidden />
                  {method === "DEPOSIT" ? t("depositSummary", { percent: savedSettings.deposit.percent }) : t(`method.${method}`)}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-xs text-[#71717A]">{t("methodsEmpty")}</p>}
      </div>

      <div className="border-t border-dashed border-[#E4E4E7] p-5">
        <h3 className="mb-2 text-body font-semibold">{t("title")}</h3>
        <div className="divide-y divide-dashed divide-[#E4E4E7]">
          {CONFIGURATION_SECTIONS.map(({ key, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-haspopup="dialog"
              onClick={() => onConfigure(key)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-3 text-start outline-none transition-colors hover:bg-[#F4F4F5] focus-visible:ring-2 focus-visible:ring-[#18181B]/25"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B]">
                <Icon size={15} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{t(key)}</span>
                <span className="block text-xs leading-relaxed text-[#71717A]">{optionDescriptions[key]}</span>
              </span>
              <ChevronRight size={15} className="shrink-0 text-[#71717A]" aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
