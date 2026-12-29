import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { localizedSetting } from "@repo/shared/storefront-settings";
import { Container } from "@/components/layout/Container";
import { ActionLink } from "@/components/shared/ActionLink";
import { PageIntro } from "@/components/shared/PageIntro";
import { Reveal } from "@/components/shared/Reveal";
import { Link } from "@/i18n/routing";
import { getStorefrontSettings } from "@/lib/storefront-settings.server";

const PILLAR_KEYS = ["comfort", "fit", "fabric"] as const;

function galleryGridClass(count: number): string {
  if (count === 1) return "grid-cols-1 max-w-xl";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2";
  if (count === 4) return "grid-cols-2 lg:grid-cols-4";
  return "grid-cols-1 sm:grid-cols-3";
}

/**
 * Trang Giới thiệu lấy dữ liệu thật từ Admin SiteSettings (không dùng ảnh hay nội dung mock):
 * 1. Ảnh đại diện + lời giới thiệu (chưa cấu hình → hiện dòng thông báo gọn).
 * 2. Ba điểm cốt lõi của dịch vụ may đo tại tiệm.
 * 3. Dải 1–4 ảnh thực tế tại xưởng (chưa tải ảnh → hiện dòng thông báo gọn).
 */
export async function AboutExperience() {
  const [t, locale, settings] = await Promise.all([
    getTranslations("AboutPage"),
    getLocale(),
    getStorefrontSettings(),
  ]);

  const brand = settings?.brand;
  const about = settings?.about;
  const pageTitle = (brand && localizedSetting(brand.nameVi, brand.nameEn, locale)) || t("title");
  const subtitle = brand ? localizedSetting(brand.taglineVi, brand.taglineEn, locale) : "";

  const aboutImage = about?.imageUrl ?? null;
  const storyTitle = about ? localizedSetting(about.titleVi, about.titleEn, locale) : "";
  const customStory = about ? localizedSetting(about.storyVi, about.storyEn, locale) : "";
  const storyParagraphs = customStory
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const galleryItems = (about?.gallery ?? []).map((item) => ({
    imageUrl: item.imageUrl,
    caption: localizedSetting(item.captionVi, item.captionEn, locale),
  }));

  const gallerySizes =
    galleryItems.length >= 4
      ? "(max-width: 1024px) 50vw, 25vw"
      : galleryItems.length === 2
        ? "(max-width: 640px) 100vw, 50vw"
        : "(max-width: 640px) 100vw, 33vw";

  return (
    <Container as="div" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
      <PageIntro eyebrow={t("eyebrow")} title={pageTitle} subtitle={subtitle || undefined} />

      {/* 1. Ảnh đại diện + lời giới thiệu từ Admin */}
      <section className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14">
        {aboutImage ? (
          <div className="relative aspect-[4/3] overflow-hidden border border-(--border) bg-(--bg-secondary)">
            <Image
              src={aboutImage}
              alt={storyTitle || pageTitle}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 52vw"
              className="object-cover object-[50%_25%]"
            />
          </div>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center border border-dashed border-(--border) bg-(--bg-secondary)/40 px-6 text-center">
            <p className="text-sm text-(--text-light)">{t("story.emptyImage")}</p>
          </div>
        )}

        <Reveal className="max-w-xl">
          <h2 className="font-[family-name:var(--font-playfair)] text-xl font-semibold leading-snug text-(--text-main) sm:text-2xl">
            {storyTitle || t("story.headingFallback")}
          </h2>

          {storyParagraphs.length > 0 ? (
            <div className="mt-4 space-y-3.5 text-[15px] leading-relaxed text-(--text-main)/90">
              {storyParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-(--text-light)">{t("story.emptyStory")}</p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ActionLink href="/custom" variant="confirm">
              {t("story.tailorAction")}
            </ActionLink>
            <ActionLink href="/products" variant="cancel">
              {t("story.shopAction")}
            </ActionLink>
          </div>
        </Reveal>
      </section>

      {/* 2. Ba điểm thực tế người mặc quan tâm */}
      <section aria-labelledby="about-pillars-heading" className="mt-14 border-t border-(--border) pt-10 sm:mt-16 sm:pt-12">
        <h2
          id="about-pillars-heading"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-(--primary-ink)"
        >
          {t("pillars.heading")}
        </h2>

        <dl className="mt-6 grid gap-8 sm:grid-cols-3 sm:gap-10">
          {PILLAR_KEYS.map((key) => (
            <div key={key}>
              <dt className="font-[family-name:var(--font-playfair)] text-lg font-semibold leading-snug text-(--text-main)">
                {t(`pillars.${key}.title`)}
              </dt>
              <dd className="mt-2 text-sm leading-6 text-(--text-light)">
                <p>{t(`pillars.${key}.description`)}</p>
                {key === "fabric" ? (
                  <Link
                    href="/fabrics"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-(--primary-ink) underline-offset-4 hover:underline"
                  >
                    {t("pillars.fabric.action")}
                    <ArrowRight size={13} strokeWidth={1.7} aria-hidden="true" />
                  </Link>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 3. Ảnh thật tại tiệm / đường may từ Admin */}
      <section aria-labelledby="about-gallery-heading" className="mt-14 border-t border-(--border) pt-10 sm:mt-16 sm:pt-12">
        <h2
          id="about-gallery-heading"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-(--primary-ink)"
        >
          {t("gallery.heading")}
        </h2>

        {galleryItems.length > 0 ? (
          <div className={`mt-6 grid gap-5 sm:gap-6 ${galleryGridClass(galleryItems.length)}`}>
            {galleryItems.map((item, index) => (
              <Reveal key={`${item.imageUrl}-${index}`} delay={index * 0.06}>
                <figure>
                  <div className="relative aspect-[4/3] overflow-hidden border border-(--border) bg-(--bg-secondary)">
                    <Image
                      src={item.imageUrl}
                      alt={item.caption || t("gallery.heading")}
                      fill
                      sizes={gallerySizes}
                      className="object-cover"
                    />
                  </div>
                  {item.caption ? (
                    <figcaption className="mt-2.5 text-xs leading-5 text-(--text-light)">{item.caption}</figcaption>
                  ) : null}
                </figure>
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-(--text-light)">{t("gallery.empty")}</p>
        )}
      </section>
    </Container>
  );
}
