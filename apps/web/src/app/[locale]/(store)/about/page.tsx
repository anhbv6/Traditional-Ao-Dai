import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AboutExperience } from "@/features/about";
import { getStorefrontSettings } from "@/lib/storefront-settings.server";

interface AboutPageProps {
  params: Promise<{ locale: string }>;
}

/** Tiêu đề / mô tả riêng cho trang Giới thiệu (SEO + chia sẻ mạng xã hội) */
export async function generateMetadata({ params }: AboutPageProps): Promise<Metadata> {
  const { locale } = await params;
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "AboutPage.meta" }),
    getStorefrontSettings(),
  ]);
  const ogImage = settings?.about?.imageUrl ?? undefined;
  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      title: t("title"),
      description: t("description"),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

/** Trang Giới thiệu — Server Component thuần, đọc trực tiếp bản dịch và cấu hình cửa hàng */
export default function AboutPage() {
  return <AboutExperience />;
}
