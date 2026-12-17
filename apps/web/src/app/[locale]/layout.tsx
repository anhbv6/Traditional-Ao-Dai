import type { Metadata, Viewport } from "next";
import { Dancing_Script, Inter, Lora, Playfair_Display } from "next/font/google";
import "../globals.css";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AppProviders } from "@/components/providers/AppProviders";
import { SiteBrandProvider } from "@/components/providers/SiteBrandContext";
import { getStorefrontSettings } from "@/lib/storefront-settings.server";
import { localizedSetting } from "@repo/shared/storefront-settings";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const lora = Lora({
  subsets: ["latin", "vietnamese"],
  variable: "--font-lora",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  variable: "--font-dancing",
  display: "swap",
  fallback: ["cursive"],
});

// Font của khu vực admin (xem .admin-shell). Inter thay Geist vì Geist không có bộ ký tự tiếng Việt
// (dấu ạ, ả, ấ... bị lấy từ font dự phòng -> chữ lẫn 2 font). preload: false để storefront không tải font này.
const adminSans = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-admin",
  display: "swap",
  preload: false,
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "HomePage.meta" }),
    getStorefrontSettings(),
  ]);
  const seo = settings?.seo;
  const title = (seo && localizedSetting(seo.metaTitleVi, seo.metaTitleEn, locale)) || t("title");
  const description = (seo && localizedSetting(seo.metaDescriptionVi, seo.metaDescriptionEn, locale)) || t("description");
  return {
    title,
    description,
    icons: { icon: settings?.brand.faviconUrl || "/icon.png" },
    ...(seo?.ogImageUrl ? { openGraph: { title, description, images: [seo.ogImageUrl] } } : {}),
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const settings = await getStorefrontSettings();
  const season = settings?.theme.activeSeason;
  const seasonEvent = season === "TET" || season === "CHRISTMAS" ? season : undefined;

  return (
    <html
      lang={locale}
      data-season={season === "TET" ? "SPRING" : season === "CHRISTMAS" ? "WINTER" : season}
      data-season-event={seasonEvent}
      className={`${lora.variable} ${playfair.variable} ${dancingScript.variable} ${adminSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {/* Không gửi bản dịch ở gốc: từng nhóm route tự gửi đúng namespace client cần qua <ClientMessages> (i18n/ClientMessages.tsx).
            messages={{}} bắt buộc — bỏ trống thì next-intl tự gửi TOÀN BỘ bản dịch xuống trình duyệt. */}
        <NextIntlClientProvider messages={{}}>
          <SiteBrandProvider settings={settings}>
            <AppProviders theme={settings?.theme}>
              {children}
            </AppProviders>
          </SiteBrandProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
