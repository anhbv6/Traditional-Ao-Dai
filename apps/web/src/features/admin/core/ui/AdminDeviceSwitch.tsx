"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type AdminMediaDevice = "desktop" | "mobile";

export interface AdminDeviceSwitchProps {
  value: AdminMediaDevice;
  onChange: (device: AdminMediaDevice) => void;
  /** Số ảnh bản điện thoại đã tải riêng — hiện huy hiệu nhỏ để biết có cấu hình riêng mà không cần chuyển tab */
  mobileBadgeCount?: number;
  className?: string;
}

/**
 * Bộ chuyển ngữ cảnh thiết bị (Máy tính / Điện thoại) dùng chung cho các khối ảnh đa thiết bị (bộ sưu tập, banner CMS…):
 * giúp giữ giao diện gọn trong 1 hàng thay vì bày song song quá nhiều ô ảnh trống cùng lúc.
 */
export function AdminDeviceSwitch({
  value,
  onChange,
  mobileBadgeCount = 0,
  className,
}: AdminDeviceSwitchProps) {
  const t = useTranslations("AdminPage.imageSlot");

  const options = [
    { key: "desktop" as const, label: t("desktop"), icon: Monitor, count: 0 },
    { key: "mobile" as const, label: t("mobile"), icon: Smartphone, count: mobileBadgeCount },
  ];

  return (
    <div
      role="tablist"
      aria-label={t("deviceSwitch")}
      className={cn(
        "inline-flex h-8 shrink-0 select-none items-center gap-0.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5",
        className
      )}
    >
      {options.map(({ key, label, icon: Icon, count }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={cn(
              "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#18181B]/15",
              active
                ? "bg-white text-[#09090B] shadow-2xs"
                : "text-[#71717A] hover:text-[#09090B]"
            )}
          >
            <Icon size={13} aria-hidden className="shrink-0" />
            <span>{label}</span>
            {count > 0 && (
              <span
                className={cn(
                  "grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-2xs font-semibold tabular-nums",
                  active ? "bg-[#18181B] text-white" : "bg-[#E4E4E7] text-[#3F3F46]"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
