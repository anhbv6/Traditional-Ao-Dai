import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LOCALES, type Locale } from "@repo/shared";
import { Container } from "@/components/layout/Container";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageIntro } from "@/components/shared/PageIntro";
import { FabricLibrary, FabricUnavailableState, fetchFabricLibrary } from "@/features/fabrics";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

interface FabricsPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const toLocale = (value: string): Locale => (LOCALES as readonly string[]).includes(value) ? (value as Locale) : "vi";
const pickParam = (value: string | string[] | undefined) =>
  typeof value === "string" ? value.trim().slice(0, 80) : undefined;

/** Tiêu đề / mô tả riêng cho Thư mục vải (SEO + chia sẻ mạng xã hội) */
export async function generateMetadata({ params }: FabricsPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "FabricsPage.meta" });
  return {
    title: t("title"),
    description: t("description"),
    openGraph: { title: t("title"), description: t("description") },
  };
}

/** Thư mục vải: lấy dữ liệu ở server (SEO), hỗ trợ mở sẵn tấm vải qua `?fabric=<CODE>` */
export default async function FabricsPage({ params, searchParams }: FabricsPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const [t, materials] = await Promise.all([getTranslations("FabricsPage"), fetchFabricLibrary(toLocale(locale))]);
  const initialFabricCode = pickParam(query.fabric);

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.fabrics}>
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <PageIntro eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} className="mb-6 sm:mb-8" />
        {materials && materials.length > 0 ? (
          <FabricLibrary materials={materials} initialFabricCode={initialFabricCode} />
        ) : materials === null ? (
          <FabricUnavailableState />
        ) : (
          <EmptyState
            icon={Layers}
            title={t("empty.title")}
            description={t("empty.description")}
            action={t("empty.action")}
            href="/contact"
          />
        )}
      </Container>
    </ClientMessages>
  );
}
