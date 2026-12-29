import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/Container";
import { PageIntro } from "@/components/shared/PageIntro";
import { AfterSalesExperience } from "@/features/after-sales";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";
import { getStorefrontSettings } from "@/lib/storefront-settings.server";

interface AlterationsReturnsPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string }>;
}

export async function generateMetadata({ params }: AlterationsReturnsPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "AfterSalesPage.meta" });
  return {
    title: t("title"),
    description: t("description"),
    openGraph: { title: t("title"), description: t("description") },
  };
}

/** Sửa đồ & Đổi trả — chính sách hậu mãi + gửi yêu cầu (công khai, xác minh bằng mã đơn + SĐT/email) */
export default async function AlterationsReturnsPage({ searchParams }: AlterationsReturnsPageProps) {
  const [t, settings, resolvedSearchParams] = await Promise.all([
    getTranslations("AfterSalesPage"),
    getStorefrontSettings(),
    searchParams,
  ]);

  const primaryLocation = settings?.brand.locations.find((item) => item.isPrimary) ?? settings?.brand.locations[0];
  const hotline = (primaryLocation?.hotline || settings?.brand.hotline || "").trim();
  const initialOrderCode = resolvedSearchParams.order?.trim().slice(0, 32) || undefined;

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.afterSales}>
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <PageIntro eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} className="mb-8 sm:mb-10" />
        <AfterSalesExperience hotline={hotline} initialOrderCode={initialOrderCode} />
      </Container>
    </ClientMessages>
  );
}
