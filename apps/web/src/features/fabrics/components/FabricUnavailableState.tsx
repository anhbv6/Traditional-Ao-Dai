"use client";

import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { EmptyState } from "@/components/shared/EmptyState";

/** Trạng thái khi API thư mục vải tạm gián đoạn — cho phép bấm tải lại nhanh ngay tại trang */
export function FabricUnavailableState() {
  const t = useTranslations("FabricsPage.empty");
  const router = useRouter();

  return (
    <EmptyState
      icon={Layers}
      title={t("unavailableTitle")}
      description={t("unavailableDescription")}
      action={t("retry")}
      onAction={() => router.refresh()}
    />
  );
}
