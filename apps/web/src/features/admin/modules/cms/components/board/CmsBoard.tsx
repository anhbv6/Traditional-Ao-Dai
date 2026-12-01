"use client";

import { useState } from "react";
import { FileText, HelpCircle, Newspaper, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_PRIMARY_BUTTON_CLASS,
  AdminButton,
  AdminFilterSelect,
  AdminListPanel,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
} from "@/features/admin/core/ui";
import { type CmsBoardData } from "../../types/cms.types";
import { CMS_FAQ_TOPICS, isFaqTopic, type CmsFaqTopic } from "../../utils/cmsRules";
import { ArticlesTable } from "../articles/ArticlesTable";
import { FaqDesk } from "../faqs/FaqDesk";

export type CmsTab = "articles" | "faqs";
type ArticleFilter = "ALL" | "PUBLISHED" | "DRAFT" | "NO_EN";
type TopicFilter = "ALL" | CmsFaqTopic | "NONE";

/**
 * Màn Cấu hình › Nội dung & FAQs: hai tab dùng chung đầu màn (bộ lọc + tìm kiếm, nút tạo mới đặt bên phải tiêu đề).
 * Bài viết là bảng có phân trang → soạn ở màn riêng; FAQ là bàn soạn hai khung vì câu hỏi ngắn, cần sửa liên tục và xếp thứ tự.
 * Tab đang mở nằm trên URL (?tab=faqs) để quay lại đúng chỗ sau khi soạn bài.
 */
export function CmsBoard({ data, initialTab }: { data: CmsBoardData; initialTab: CmsTab }) {
  const t = useTranslations("AdminPage.cms");
  const tPage = useTranslations("AdminPage.pages.cms");
  const router = useRouter();
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [tab, setTab] = useState<CmsTab>(initialTab);
  const [search, setSearch] = useState("");
  const [articleFilter, setArticleFilter] = useState<ArticleFilter>("ALL");
  const [topic, setTopic] = useState<TopicFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [faqCreateNonce, setFaqCreateNonce] = useState(0);

  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
  }

  const switchTab = (next: CmsTab) => {
    setTab(next);
    setSearch("");
    setPage(1);
    router.replace(next === "faqs" ? "/admin/cms?tab=faqs" : "/admin/cms", { scroll: false });
  };

  const keyword = search.trim().toLowerCase();
  const articles = data.articles.filter(
    (article) =>
      (!keyword || `${article.title} ${article.slug} ${article.titleEn ?? ""}`.toLowerCase().includes(keyword)) &&
      (articleFilter === "ALL" ||
        (articleFilter === "PUBLISHED" ? article.isPublished : articleFilter === "DRAFT" ? !article.isPublished : !article.hasEnglish))
  );
  const topicCount = (value: TopicFilter) =>
    value === "ALL"
      ? data.faqs.length
      : value === "NONE"
        ? data.faqs.filter((faq) => !isFaqTopic(faq.category)).length
        : data.faqs.filter((faq) => faq.category === value).length;

  const counts = { articles: data.articles.length, faqs: data.faqs.length };
  const totalPages = Math.max(1, Math.ceil(articles.length / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <>
      <AdminListPanel
        icon={FileText}
        title={tPage("title")}
        description={tPage("description")}
        actions={
          tab === "articles" ? (
            <Link href="/admin/cms/articles/new" className={ADMIN_PRIMARY_BUTTON_CLASS}>
              <Plus size={15} aria-hidden />
              {t("articles.create")}
            </Link>
          ) : (
            <AdminButton variant="primary" icon={<Plus size={15} aria-hidden />} onClick={() => setFaqCreateNonce((n) => n + 1)}>
              {t("faqs.add")}
            </AdminButton>
          )
        }
        filters={
          tab === "articles" ? (
            <AdminFilterSelect<ArticleFilter>
              label={t("filter.label")}
              value={articleFilter}
              onChange={(value) => {
                setArticleFilter(value);
                setPage(1);
              }}
              options={(["ALL", "PUBLISHED", "DRAFT", "NO_EN"] as const).map((value) => ({ value, label: t(`filter.${value}`) }))}
            />
          ) : (
            <AdminFilterSelect<TopicFilter>
              label={t("filter.topic")}
              value={topic}
              onChange={setTopic}
              options={(["ALL", ...CMS_FAQ_TOPICS, ...(topicCount("NONE") ? ["NONE" as const] : [])] as TopicFilter[]).map((value) => ({
                value,
                label: `${value === "ALL" ? t("filter.ALL") : value === "NONE" ? t("topics.none") : t(`topics.${value}`)} · ${topicCount(value)}`,
              }))}
            />
          )
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: tab === "articles" ? t("articles.search") : t("faqs.search"),
        }}
      />

      <AdminTabs value={tab} onValueChange={(next) => switchTab(next as CmsTab)}>
        <AdminTabsList aria-label={t("tabsLabel")}>
          {(
            [
              ["articles", Newspaper],
              ["faqs", HelpCircle],
            ] as const
          ).map(([value, Icon]) => (
            <AdminTabsTrigger
              key={value}
              value={value}
              badge={
                <span className={cn("font-mono text-xs tabular-nums", counts[value] === 0 ? "text-[#D4D4D8]" : "text-[#71717A]")}>
                  {counts[value]}
                </span>
              }
            >
              <Icon size={16} aria-hidden />
              {t(`tab.${value}`)}
            </AdminTabsTrigger>
          ))}
        </AdminTabsList>
      </AdminTabs>

      {tab === "articles" ? (
        <ArticlesTable
          rows={articles}
          emptyText={data.articles.length === 0 ? t("articles.empty") : t("articles.noMatch")}
          pagination={{
            page: safePage,
            pageSize,
            onPageChange: setPage,
            pageSizeOptions: [10, 20, 50],
            onPageSizeChange: (size) => {
              setPageSize(size);
              setPage(1);
            },
          }}
        />
      ) : (
        <FaqDesk faqs={data.faqs} search={search} topic={topic} createNonce={faqCreateNonce} />
      )}

      <p className="px-1 text-xs text-[#A1A1AA]">{t("storefrontNote")}</p>
    </>
  );
}
