"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { EmptyState } from "@/components/shared/EmptyState";

/** Trạng thái dự phòng khi API danh sách sản phẩm tạm gián đoạn — cho phép tải lại ngay */
export function CatalogUnavailableState() {
  const t = useTranslations("ProductsPage.unavailable");
  const router = useRouter();

  return (
    <EmptyState
      icon={ShoppingBag}
      title={t("title")}
      description={t("description")}
      action={t("retry")}
      onAction={() => router.refresh()}
    />
  );
}
