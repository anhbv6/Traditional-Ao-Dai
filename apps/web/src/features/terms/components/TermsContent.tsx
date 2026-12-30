import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@repo/shared";
import {
  normalizeLegacyLegalSections,
  parseLegalContent,
  type LegalDocumentSlug,
  type LegacyLegalSection,
  type PublicLegalDocument,
} from "@repo/shared/legal";
import { ActionLink } from "@/components/shared/ActionLink";
import { PageIntro } from "@/components/shared/PageIntro";
import { Link } from "@/i18n/routing";
import { TermsToc } from "./TermsToc";

interface LegalDocumentViewProps {
  slug: LegalDocumentSlug;
  locale: Locale;
  document: PublicLegalDocument | null;
}

function formatLegalDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    day: "2-digit",
    month: locale === "en" ? "long" : "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

/**
 * Giao diện dùng chung cho 2 trang pháp lý tách biệt:
 * - `/terms`: Điều khoản sử dụng
 * - `/privacy`: Chính sách bảo mật
 * Ưu tiên dữ liệu động từ Express API (`/api/cms/legal/:slug`), tự động fallback về bản dịch tĩnh nếu chưa lưu DB hoặc API tạm gián đoạn.
 */
export async function LegalDocumentView({ slug, locale, document }: LegalDocumentViewProps) {
  const namespace = slug === "privacy" ? "PrivacyPage" : "TermsPage";
  const t = await getTranslations({ locale, namespace });

  const fallbackSections = normalizeLegacyLegalSections(t.raw("sections") as LegacyLegalSection[]);
  const parsedDynamic = document?.content?.trim() ? parseLegalContent(document.content) : [];

  const sections = parsedDynamic.length > 0 ? parsedDynamic : fallbackSections;
  const title = document?.title?.trim() || t("title");
  const subtitle = document?.subtitle?.trim() || t("subtitle");
  const rawDate = document?.effectiveDate || document?.updatedAt || null;
  const displayDate = (rawDate ? formatLegalDate(rawDate, locale) : "") || t("updatedDate");
  const relatedHref = slug === "privacy" ? "/terms" : "/privacy";

  return (
    <>
      <PageIntro eyebrow={t("eyebrow")} title={title} subtitle={subtitle} />

      <div className="mt-7 grid gap-10 border-t border-[var(--border)] pt-7 sm:mt-10 sm:pt-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        {/* Mục lục */}
        <TermsToc label={t("tocLabel")} sections={sections.map(({ id, title: sectionTitle }) => ({ id, title: sectionTitle }))} />

        {/* Nội dung văn bản pháp lý */}
        <article className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs italic text-[var(--text-light)]">
            <p>{t("lastUpdated", { date: displayDate })}</p>
            {document && document.version > 0 ? (
              <span aria-label={t("versionLabel", { version: document.version })} className="not-italic">
                · {t("versionLabel", { version: document.version })}
              </span>
            ) : null}
          </div>

          <div className="mt-8 space-y-10 sm:space-y-12">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="font-[family-name:var(--font-playfair)] text-xl font-semibold text-[var(--text-main)] sm:text-2xl">
                  {section.title}
                </h2>
                <div className="mt-4 space-y-3 text-[15px] leading-7 text-[var(--text-light)]">
                  {section.blocks.map((block, index) =>
                    block.type === "paragraph" ? (
                      <p key={index}>{block.text}</p>
                    ) : (
                      <ul key={index} className="space-y-2.5">
                        {block.items.map((item, itemIndex) => (
                          <li key={itemIndex} className="flex gap-3">
                            <span
                              aria-hidden="true"
                              className="mt-3 size-1.5 shrink-0 rotate-45 bg-[var(--primary-color)]"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>

          {/* Liên kết chéo sang văn bản pháp lý còn lại */}
          <div className="mt-12 border-t border-[var(--border)] pt-6 text-sm text-[var(--text-light)]">
            <span>{t("relatedPrefix")} </span>
            <Link
              href={relatedHref}
              className="font-semibold text-[var(--primary-ink)] underline decoration-[var(--primary-ink)]/35 underline-offset-4 transition-colors hover:text-[var(--accent-color)]"
            >
              {t("relatedLink")}
            </Link>
            <span>.</span>
          </div>

          {/* Liên hệ */}
          <div className="mt-10 flex flex-col gap-5 border border-[var(--border)] bg-[var(--bg-card)] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="font-[family-name:var(--font-playfair)] text-lg font-semibold text-[var(--primary-ink)]">
                {t("contactTitle")}
              </p>
              <p className="mt-1 text-sm text-[var(--text-light)]">{t("contactText")}</p>
            </div>
            <ActionLink href="/contact" variant="confirm" icon={<ArrowRight />} iconPosition="end" className="shrink-0">
              {t("contactCta")}
            </ActionLink>
          </div>
        </article>
      </div>
    </>
  );
}

/** Giữ tương thích ngược nếu nơi nào còn import `TermsContent` */
export function TermsContent({ locale = "vi", document = null }: { locale?: Locale; document?: PublicLegalDocument | null }) {
  return <LegalDocumentView slug="terms" locale={locale} document={document} />;
}
