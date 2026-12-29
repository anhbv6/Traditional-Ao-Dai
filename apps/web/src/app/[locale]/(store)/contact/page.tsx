import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactExperience } from "@/features/contact";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

interface ContactPageProps {
  params: Promise<{ locale: string }>;
}

/** Tiêu đề / mô tả riêng cho trang Liên hệ (SEO + chia sẻ mạng xã hội) */
export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ContactPage.meta" });
  return {
    title: t("title"),
    description: t("description"),
    openGraph: { title: t("title"), description: t("description") },
  };
}

/** Trang Liên hệ: dữ liệu showroom, kênh liên hệ và câu hỏi thường gặp lấy ở Server Component */
export default function ContactPage() {
  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.contact}>
      <ContactExperience />
    </ClientMessages>
  );
}
