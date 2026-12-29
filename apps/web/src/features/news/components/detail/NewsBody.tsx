"use client";

import React from "react";
import { type ArticleContentBlock } from "@repo/shared/catalog";
import { cn } from "@/lib/utils";

interface NewsBodyProps {
  blocks: ArticleContentBlock[];
}

/**
 * Thân bài đồng bộ thiết kế với bản xem trước ở Admin (`ArticlePreviewDialog`):
 * - `heading`: đánh số `01`, `02`, … màu đỏ đô Playfair Display, gắn `id="section-<n>"` khớp Mục lục.
 * - `quote`: khung nền `--bg-main`, viền trái đỏ đô, chữ nghiêng Playfair Display màu `--primary-ink`.
 * - `paragraph`: chữ đều dễ đọc; chỉ chữ đầu của đoạn đầu tiên (khi block đầu là đoạn văn, không phải trích dẫn) có drop-cap.
 */
export function NewsBody({ blocks }: NewsBodyProps) {
  if (blocks.length === 0) return null;

  const headingOrderByIndex = new Map<number, number>();
  for (let i = 0, count = 0; i < blocks.length; i += 1) {
    if (blocks[i]?.type === "heading") {
      count += 1;
      headingOrderByIndex.set(i, count);
    }
  }

  return (
    <div className="space-y-5 text-[15px] leading-8 text-(--text-main) sm:text-base sm:leading-8">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const headingNumber = headingOrderByIndex.get(index) ?? 1;
          return (
            <h2
              key={`heading-${headingNumber}`}
              id={`section-${headingNumber}`}
              className="scroll-mt-32 flex items-baseline gap-3 pt-4 font-[family-name:var(--font-playfair)] text-xl font-semibold leading-snug text-(--primary-ink)"
            >
              <span className="font-[family-name:var(--font-lora)] text-xs font-normal tracking-[2px]">
                {String(headingNumber).padStart(2, "0")}
              </span>
              <span>{block.text}</span>
            </h2>
          );
        }

        if (block.type === "quote") {
          return (
            <blockquote
              key={`quote-${index}`}
              className="my-6 border-l-2 border-(--primary-color) bg-(--bg-main) py-4 pl-5 pr-4 font-[family-name:var(--font-playfair)] text-lg italic leading-relaxed text-(--primary-ink)"
            >
              {block.text}
            </blockquote>
          );
        }

        return (
          <p
            key={`p-${index}`}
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
  );
}
