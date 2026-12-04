"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, Pencil } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_BODY_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminDialogFooter,
  AdminLanguageMenu,
  AdminStatusText,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { getArticlePreviewAction } from "../../actions/cms.actions";
import { type AdminArticle } from "../../types/cms.types";
import { countWords, parseContent, readingMinutes } from "../../utils/cmsRules";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Dialog xem trước bài viết giống giao diện ngoài storefront (NewsHeader + NewsBody) */
export function ArticlePreviewDialog({
  articleId,
  onOpenChange,
}: {
  articleId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const defaultLang: AdminContentLang = locale === "en" ? "en" : "vi";
  const [prevArticleId, setPrevArticleId] = useState(articleId);
  const [lang, setLang] = useState<AdminContentLang>(defaultLang);

  if (prevArticleId !== articleId) {
    setPrevArticleId(articleId);
    if (articleId) setLang(defaultLang);
  }

  const query = useQuery({
    queryKey: ["admin", "cms", "article-preview", articleId],
    queryFn: async (): Promise<AdminArticle> => {
      const res = await getArticlePreviewAction({ articleId: articleId! });
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    enabled: Boolean(articleId),
  });

  const article = query.data;
  const hasEn = Boolean(article?.titleEn?.trim() || article?.contentEn?.trim());
  const title = (lang === "en" && article?.titleEn?.trim()) || article?.title || "";
  const excerpt = (lang === "en" && article?.excerptEn?.trim()) || article?.excerpt || "";
  const rawContent = (lang === "en" && article?.contentEn?.trim()) || article?.content || "";
  const blocks = parseContent(rawContent);
  const words = countWords(rawContent);
  const displayDate = article?.publishedAt ?? article?.updatedAt;

  const headingOrderByIndex = new Map<number, number>();
  for (let i = 0, count = 0; i < blocks.length; i += 1) {
    if (blocks[i]?.type === "heading") {
      count += 1;
      headingOrderByIndex.set(i, count);
    }
  }

  return (
    <AdminDialog
      open={Boolean(articleId)}
      onOpenChange={onOpenChange}
      size="3xl"
      bare
      title={
        article ? (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="wrap-anywhere">/news/{article.slug}</span>
            <AdminStatusText tone={article.isPublished ? "success" : "neutral"}>
              {article.isPublished ? t("articles.published") : t("articles.draft")}
            </AdminStatusText>
          </span>
        ) : (
          t("previewDialog.loading")
        )
      }
    >
      <div className={cn(ADMIN_DIALOG_BODY_CLASS, "bg-(--bg-main)")}>
        {query.isPending ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-2 text-sm text-[#71717A]">
            <Loader2 size={20} className="animate-spin" aria-hidden />
            <span>{t("previewDialog.loading")}</span>
          </div>
        ) : query.isError || !article ? (
          <div className="py-16 text-center text-sm text-rose-600">{t("previewDialog.loadError")}</div>
        ) : (
          <article className="relative border border-(--border) bg-(--bg-card)">
            <div className="flex justify-end px-5 pt-4 sm:absolute sm:right-8 sm:top-6 sm:p-0">
              <AdminLanguageMenu
                value={lang}
                languages={ADMIN_CONTENT_LANGS}
                onChange={setLang}
                label={t("lang")}
                missing={!hasEn ? { languages: ["en"], label: t("missing") } : undefined}
              />
            </div>
            <header className="font-[family-name:var(--font-lora)]">
              <div className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-7 pt-7 text-center sm:px-8 sm:pt-8">
                {article.category && (
                  <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[3px] text-(--primary-ink)">
                    <span aria-hidden className="h-px w-8 shrink-0 bg-(--primary-color)" />
                    {(lang === "en" && article.categoryNameEn) || article.categoryName || article.category}
                    <span aria-hidden className="h-px w-8 shrink-0 bg-(--primary-color)" />
                  </p>
                )}

                <h2 className="wrap-anywhere text-balance font-[family-name:var(--font-playfair)] text-2xl font-semibold leading-tight text-(--primary-ink) not-first:mt-4 sm:text-4xl">
                  {title}
                </h2>

                {excerpt && <p className="mt-4 max-w-2xl text-body leading-7 text-(--text-light)">{excerpt}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-y border-(--border) px-4 py-3.5 text-center text-2xs text-(--text-light)">
                <span>
                  <span className="uppercase tracking-[2px]">{t("previewDialog.author")} </span>
                  <span className="font-semibold text-(--text-main)">{article.authorName ?? "Thiên Canh"}</span>
                </span>
                <span aria-hidden className="size-1 rotate-45 bg-(--accent-color)" />
                {displayDate && (
                  <>
                    <time dateTime={displayDate}>
                      {format.dateTime(new Date(displayDate), {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                        timeZone: SHOP_TIME_ZONE,
                      })}
                    </time>
                    <span aria-hidden className="size-1 rotate-45 bg-(--accent-color)" />
                  </>
                )}
                <span>{t("articles.minutes", { count: readingMinutes(words) })}</span>
              </div>
            </header>

            {article.thumbnail && (
              <div className="px-5 pt-6 sm:px-8 sm:pt-8">
                {/* eslint-disable-next-line @next/next/no-img-element -- Ảnh bìa từ URL tùy ý do admin lưu. */}
                <img src={article.thumbnail} alt={title} className="block h-auto w-full" />
              </div>
            )}

            <div className="px-5 pb-7 pt-6 text-(--text-main) sm:px-8 sm:pb-8">
              {blocks.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#A1A1AA]">{t("editor.previewEmpty")}</p>
              ) : (
                <div className="space-y-5 text-body leading-8">
                  {blocks.map((block, index) => {
                    if (block.type === "heading") {
                      const headingNumber = headingOrderByIndex.get(index) ?? 1;
                      return (
                        <h3
                          key={index}
                          className="flex items-baseline gap-3 pt-4 font-[family-name:var(--font-playfair)] text-xl font-semibold leading-snug text-(--primary-ink)"
                        >
                          <span className="font-[family-name:var(--font-lora)] text-xs font-normal tracking-[2px]">
                            {String(headingNumber).padStart(2, "0")}
                          </span>
                          <span>{block.text}</span>
                        </h3>
                      );
                    }
                    if (block.type === "quote") {
                      return (
                        <blockquote
                          key={index}
                          className="my-6 border-l-2 border-(--primary-color) bg-(--bg-main) py-4 pl-5 pr-4 font-[family-name:var(--font-playfair)] text-lg italic leading-relaxed text-(--primary-ink)"
                        >
                          {block.text}
                        </blockquote>
                      );
                    }
                    return (
                      <p
                        key={index}
                        className={cn(
                          index === 0 &&
                            "first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-[family-name:var(--font-playfair)] first-letter:text-5xl first-letter:font-semibold first-letter:leading-[0.85] first-letter:text-(--primary-ink)"
                        )}
                      >
                        {block.text}
                      </p>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        )}
      </div>

      <AdminDialogFooter>
        <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
          {t("previewDialog.close")}
        </button>
        {article && article.isPublished && (
          <Link href={`/news/${article.slug}`} target="_blank" className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            <ExternalLink size={14} aria-hidden />
            {t("articles.menu.view")}
          </Link>
        )}
        {article && (
          <Link href={`/admin/cms/articles/${article.id}`} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            <Pencil size={14} aria-hidden />
            {t("articles.menu.edit")}
          </Link>
        )}
      </AdminDialogFooter>
    </AdminDialog>
  );
}
