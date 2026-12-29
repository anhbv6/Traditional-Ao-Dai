"use client";

import React from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { type ArticleVoteValue } from "../../api/publicNews.api";

interface NewsHelpfulProps {
  vote: ArticleVoteValue | null;
  likeCount: number;
  dislikeCount: number;
  disabled?: boolean;
  onToggle: (vote: ArticleVoteValue) => void;
}

/**
 * Khối "Bài viết có hữu ích không?" đặt ở cột phải phần đầu mục của `NewsEngagement`
 * (thay cho thanh phân bố sao vì bình luận bài viết không có chấm sao từng bình luận).
 */
export function NewsHelpful({ vote, likeCount, dislikeCount, disabled, onToggle }: NewsHelpfulProps) {
  const t = useTranslations("NewsPage.feedback");
  const totalVotes = likeCount + dislikeCount;

  const buttonClass = (active: boolean) =>
    cn(
      "inline-flex h-9 cursor-pointer items-center justify-center gap-2 border px-3.5 text-xs font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60",
      active
        ? "border-(--primary-color) bg-(--primary-color) text-white"
        : "border-(--border) bg-(--bg-main) text-(--text-main) hover:border-(--primary-color) hover:text-(--primary-ink)"
    );

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm font-medium text-(--text-main)">{t("helpfulQuestion")}</p>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={vote === "LIKE"}
          onClick={() => onToggle("LIKE")}
          className={buttonClass(vote === "LIKE")}
        >
          <ThumbsUp size={14} strokeWidth={1.7} className={vote === "LIKE" ? "fill-current" : undefined} />
          <span>{t("like")}</span>
          <span className={cn("tabular-nums", vote === "LIKE" ? "text-white/85" : "text-(--text-light)")}>
            {likeCount}
          </span>
        </button>

        <button
          type="button"
          disabled={disabled}
          aria-pressed={vote === "DISLIKE"}
          onClick={() => onToggle("DISLIKE")}
          className={buttonClass(vote === "DISLIKE")}
        >
          <ThumbsDown size={14} strokeWidth={1.7} className={vote === "DISLIKE" ? "fill-current" : undefined} />
          <span>{t("dislike")}</span>
          <span className={cn("tabular-nums", vote === "DISLIKE" ? "text-white/85" : "text-(--text-light)")}>
            {dislikeCount}
          </span>
        </button>
      </div>

      {vote ? (
        <p className="text-xs text-(--primary-ink)">{t("voteThanks")}</p>
      ) : totalVotes > 0 ? (
        <p className="text-xs text-(--text-light) tabular-nums">
          {t("helpfulSummary", { helpful: likeCount, total: totalVotes })}
        </p>
      ) : null}
    </div>
  );
}
