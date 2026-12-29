import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LOCALES, type Locale } from "@repo/shared";
import { Container } from "@/components/layout/Container";
import { FaqsExperience, fetchPublicFaqs, type FaqItem } from "@/features/faqs";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";
import { getStorefrontSettings } from "@/lib/storefront-settings.server";

interface FaqsPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const toLocale = (value: string): Locale => ((LOCALES as readonly string[]).includes(value) ? (value as Locale) : "vi");
const pickParam = (value: string | string[] | undefined) =>
  typeof value === "string" ? value.trim().slice(0, 60) : undefined;

/** Tạo dữ liệu có cấu trúc Schema.org `FAQPage` (thoát `<` để tránh chèn thẻ đóng script) */
function serializeFaqJsonLd(items: FaqItem[]): string {
  const payload = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}

/** Tiêu đề / mô tả riêng cho trang Câu hỏi thường gặp (SEO + chia sẻ mạng xã hội) */
export async function generateMetadata({ params }: FaqsPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "FaqsPage.meta" });
  return {
    title: t("title"),
    description: t("description"),
    openGraph: { title: t("title"), description: t("description") },
  };
}

/** Trang Câu hỏi thường gặp: lấy dữ liệu ở Server Component (SEO + `?topic=<code>` + JSON-LD `FAQPage`) */
export default async function FaqsPage({ params, searchParams }: FaqsPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const [faqsData, settings] = await Promise.all([fetchPublicFaqs(toLocale(locale)), getStorefrontSettings()]);
  const initialTopic = pickParam(query.topic);
  const primaryLocation = settings?.brand.locations.find((item) => item.isPrimary) ?? settings?.brand.locations[0];
  const hotline = primaryLocation?.hotline || settings?.brand.hotline || undefined;

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.faqs}>
      {faqsData && faqsData.items.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeFaqJsonLd(faqsData.items) }}
        />
      ) : null}
      <Container as="section" spacing="none" className="pt-5 pb-(--section-y) sm:pt-7">
        <FaqsExperience initialData={faqsData} initialTopic={initialTopic} hotline={hotline} />
      </Container>
    </ClientMessages>
  );
}
