import type { Metadata, Viewport } from "next";
import { Dancing_Script, Inter, Lora, Playfair_Display } from "next/font/google";
import "../globals.css";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AppProviders } from "@/components/providers/AppProviders";
import { SiteBrandProvider } from "@/components/providers/SiteBrandContext";
import { getSiteBrand } from "@/lib/site-brand.server";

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

  const t = await getTranslations({ locale, namespace: "HomePage.meta" });
  return { title: t("title"), description: t("description") };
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
  const siteBrand = await getSiteBrand();

  return (
    <html
      lang={locale}
      className={`${lora.variable} ${playfair.variable} ${dancingScript.variable} ${adminSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {/* Không gửi bản dịch ở gốc: từng nhóm route tự gửi đúng namespace client cần qua <ClientMessages> (i18n/ClientMessages.tsx).
            messages={{}} bắt buộc — bỏ trống thì next-intl tự gửi TOÀN BỘ bản dịch xuống trình duyệt. */}
        <NextIntlClientProvider messages={{}}>
          <SiteBrandProvider brand={siteBrand}>
            <AppProviders>
              {children}
            </AppProviders>
          </SiteBrandProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
