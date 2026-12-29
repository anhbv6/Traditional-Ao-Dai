"use client";

import React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type MockArticle } from "../../types/news.types";

interface NewsHeaderProps {
  article: MockArticle;
  authorName: string;
  fullDate: string;
  loc: "vi" | "en";
}

/**
 * Đầu bài nằm liền mạch trong cùng khối bài viết với thân bài (không tách khung gây đứt mạch).
 * Ảnh bìa thu gọn vừa khung đọc và giữ sắc nét (bỏ zoom/parallax gây mờ và quá cỡ).
 */
export function NewsHeader({ article, authorName, fullDate, loc }: NewsHeaderProps) {
  const t = useTranslations("NewsPage");
  const categoryLabel = article.category[loc]?.trim();
  const description = article.description[loc]?.trim();

  return (
    <header className="pb-6 sm:pb-7">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        {categoryLabel ? (
          <p className="flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[2.5px] text-[var(--primary-ink)]">
            <span aria-hidden="true" className="h-px w-6 bg-[var(--primary-color)]" />
            {categoryLabel}
            <span aria-hidden="true" className="h-px w-6 bg-[var(--primary-color)]" />
          </p>
        ) : null}

        <h1 className="mt-3 font-[family-name:var(--font-playfair)] text-[1.375rem] font-semibold leading-[1.28] text-[var(--primary-ink)] sm:text-[1.75rem] xl:text-[2rem]">
          {article.title[loc]}
        </h1>

        {description ? (
          <p className="mt-3 max-w-2xl text-[13.5px] leading-6 text-[var(--text-light)] sm:text-[14.5px] sm:leading-7">
            {description}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-y border-[var(--border)] py-3 text-[11px] text-[var(--text-light)] sm:mt-6 sm:text-xs">
        <span>
          <span className="uppercase tracking-[1.6px]">{t("author")}</span>{" "}
          <span className="font-semibold text-[var(--text-main)]">{authorName}</span>
        </span>
        <span aria-hidden="true" className="size-1 rotate-45 bg-[var(--accent-color)]" />
        <time>{fullDate}</time>
        <span aria-hidden="true" className="size-1 rotate-45 bg-[var(--accent-color)]" />
        <span>{article.readTime[loc]}</span>
      </div>

      {article.imageSrc ? (
        <div className="relative mt-6 aspect-[16/9] max-h-[440px] w-full overflow-hidden bg-[var(--bg-secondary)] sm:mt-7">
          <Image
            src={article.imageSrc}
            alt={article.title[loc]}
            fill
            quality={90}
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 1024px) 100vw, 1100px"
            className="object-cover object-center"
          />
        </div>
      ) : null}
    </header>
  );
}
