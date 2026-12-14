"use client";

import { CalendarOff, ChevronRight, CreditCard, SlidersHorizontal, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { ADMIN_CARD_CLASS, AdminNoticeHint, type AdminNotice } from "@/features/admin/core/ui";
import { cn } from "@/lib/utils";
import { type ShippingPaymentSettings } from "../../types/shippingPayment.types";
import { isPartnerConfigured } from "../../utils/shippingRules";

const CONFIGURATION_SECTIONS = [
  { key: "methods", icon: CreditCard },
  { key: "carriers", icon: Truck },
  { key: "pause", icon: CalendarOff },
  { key: "advanced", icon: SlidersHorizontal },
] as const;

const formatIsoShort = (day: string) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}` : "");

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
  const activeDeliveryCount =
    (savedSettings.pickup.enabled ? 1 : 0) +
    (savedSettings.shopDelivery.enabled ? 1 : 0) +
    savedSettings.partners.filter((partner) => partner.enabled && isPartnerConfigured(partner)).length +
    (savedSettings.internationalShippingEnabled ? 1 : 0);

  const pause = savedSettings.deliveryPause;
  const optionDescriptions = {
    methods: t("methodsSummary", { count: methods.length }),
    carriers: t("carriersSummary", { count: activeDeliveryCount }),
    pause:
      pause && pause.from && pause.to
        ? t("pauseActive", { from: formatIsoShort(pause.from), to: formatIsoShort(pause.to) })
        : t("pauseOff"),
    advanced: t("advancedSummary"),
  };

  return (
    <aside className={cn(ADMIN_CARD_CLASS, "w-full min-w-0 overflow-x-hidden p-5 text-[#09090B]")}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        {notices.length > 0 && (
          <AdminNoticeHint notices={notices} title={t("notices")} ariaLabel={t("notices")} className="m-0" />
        )}
      </div>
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
    </aside>
  );
}
