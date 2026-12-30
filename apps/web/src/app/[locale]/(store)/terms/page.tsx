import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LOCALES, type Locale } from "@repo/shared";
import { Container } from "@/components/layout/Container";
import { fetchPublicLegalDocument, LegalDocumentView } from "@/features/terms";

interface TermsPageProps {
  params: Promise<{ locale: string }>;
}

const toLocale = (value: string): Locale =>
  (LOCALES as readonly string[]).includes(value) ? (value as Locale) : "vi";

export async function generateMetadata({ params }: TermsPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = toLocale(rawLocale);
  const [t, doc] = await Promise.all([
    getTranslations({ locale, namespace: "TermsPage.meta" }),
    fetchPublicLegalDocument("terms", locale),
  ]);
  const title = doc?.title?.trim() || t("title");
  const description = doc?.subtitle?.trim() || t("description");
  return {
    title,
    description,
    openGraph: { title, description },
  };
}

/** Trang Điều khoản sử dụng (độc lập với Chính sách bảo mật) — dữ liệu từ API CMS, có fallback tĩnh */
export default async function TermsPage({ params }: TermsPageProps) {
  const { locale: rawLocale } = await params;
  const locale = toLocale(rawLocale);
  const document = await fetchPublicLegalDocument("terms", locale);

  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--section-y) sm:pt-7">
      <LegalDocumentView slug="terms" locale={locale} document={document} />
    </Container>
  );
}
