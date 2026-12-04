"use client";

import { useState } from "react";
import { FileText, FolderCog, HelpCircle, MessageSquare, Newspaper, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminFilterSelect,
  AdminListPanel,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { type AdminArticleCategory, type AdminFaq, type AdminFaqTopic, type CmsBoardData } from "../../types/cms.types";
import { ArticlesTable } from "../articles/ArticlesTable";
import { CommentsBoard } from "../comments/CommentsBoard";
import { CreateArticleCategoryDialog } from "../dialog/CreateArticleCategoryDialog";
import { CreateArticleDialog } from "../dialog/CreateArticleDialog";
import { CreateFaqDialog } from "../dialog/CreateFaqDialog";
import { CreateFaqTopicDialog } from "../dialog/CreateFaqTopicDialog";
import { TaxonomyManagerDialog } from "../dialog/TaxonomyManagerDialog";
import { FaqDesk } from "../faqs/FaqDesk";

export type CmsTab = "articles" | "faqs" | "comments";
type ArticleFilter = "ALL" | "PUBLISHED" | "DRAFT" | "NO_EN";
type CommentFilter = "ALL" | "UNANSWERED" | "APPROVED" | "HIDDEN";
type TopicFilter = string;

/**
 * Màn Cấu hình › Nội dung & FAQs: hai tab dùng chung đầu màn (bộ lọc + tìm kiếm, nút tạo mới mở dialog).
 * Bài viết: lọc trạng thái + chuyên mục động (tạo mới qua nút +); bấm dòng mở dialog xem trước, chỉ Sửa mới mở chi tiết.
 * FAQ: bàn soạn hai khung, tạo chủ đề từ menu chọn chủ đề.
 */
export function CmsBoard({ data, initialTab }: { data: CmsBoardData; initialTab: CmsTab }) {
  const t = useTranslations("AdminPage.cms");
  const tPage = useTranslations("AdminPage.pages.cms");
  const locale = useLocale();
  const router = useRouter();
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [prevData, setPrevData] = useState(data);
  const [tab, setTab] = useState<CmsTab>(initialTab);
  const [search, setSearch] = useState("");
  const [articleFilter, setArticleFilter] = useState<ArticleFilter>("ALL");
  const [articleCategoryFilter, setArticleCategoryFilter] = useState<string>("ALL");
  const [commentFilter, setCommentFilter] = useState<CommentFilter>("ALL");
  const [topic, setTopic] = useState<TopicFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [articleCategories, setArticleCategories] = useState<AdminArticleCategory[]>(data.articleCategories);
  const [faqs, setFaqs] = useState<AdminFaq[]>(data.faqs);
  const [faqTopics, setFaqTopics] = useState<AdminFaqTopic[]>(data.faqTopics);
  const [selectedFaqId, setSelectedFaqId] = useState<string | null>(null);

  const [createArticleOpen, setCreateArticleOpen] = useState(false);
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [createFaqOpen, setCreateFaqOpen] = useState(false);
  const [createTopicOpen, setCreateTopicOpen] = useState(false);
  const [manageTopicsOpen, setManageTopicsOpen] = useState(false);

  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
  }
  if (prevData !== data) {
    setPrevData(data);
    setArticleCategories(data.articleCategories);
    setFaqs(data.faqs);
    setFaqTopics(data.faqTopics);
  }

  const handleCategoryCreated = (created: AdminArticleCategory) => {
    setArticleCategories((prev) => [...prev, created]);
    router.refresh();
  };

  const handleTopicCreated = (created: AdminFaqTopic) => {
    setFaqTopics((prev) => [...prev, created]);
    router.refresh();
  };

  const switchTab = (next: CmsTab) => {
    setTab(next);
    setSearch("");
    setPage(1);
    const query = next === "faqs" ? "?tab=faqs" : next === "comments" ? "?tab=comments" : "";
    router.replace(`/admin/cms${query}`, { scroll: false });
  };

  const keyword = search.trim().toLowerCase();
  const articles = data.articles.filter(
    (article) =>
      (!keyword || `${article.title} ${article.slug} ${article.titleEn ?? ""}`.toLowerCase().includes(keyword)) &&
      (articleCategoryFilter === "ALL" || (article.category ?? "") === articleCategoryFilter) &&
      (articleFilter === "ALL" ||
        (articleFilter === "PUBLISHED" ? article.isPublished : articleFilter === "DRAFT" ? !article.isPublished : article.missingTranslations.length > 0))
  );

  const comments = data.comments.filter((comment) => {
    const matchesKeyword =
      !keyword ||
      `${comment.authorName} ${comment.authorEmail ?? ""} ${comment.content} ${comment.articleTitle} ${comment.articleSlug} ${comment.replies.map((r) => r.content).join(" ")}`
        .toLowerCase()
        .includes(keyword);
    if (!matchesKeyword) return false;
    if (commentFilter === "APPROVED") return comment.status === "APPROVED";
    if (commentFilter === "HIDDEN") return comment.status === "HIDDEN";
    if (commentFilter === "UNANSWERED") {
      return comment.status === "APPROVED" && !comment.replies.some((reply) => reply.isAuthorReply && reply.status === "APPROVED");
    }
    return true;
  });

  const sortedCategories = [...articleCategories].sort((a, b) => a.order - b.order);
  const categoryLabel = (item: AdminArticleCategory) => (locale === "en" && item.nameEn ? item.nameEn : item.name);

  const topicCodes = new Set(faqTopics.map((item) => item.code));
  const hasTopic = (code: string | null | undefined): code is string => Boolean(code && topicCodes.has(code));
  const hasUncategorizedFaq = faqs.some((faq) => !hasTopic(faq.category));

  const topicLabel = (item: AdminFaqTopic) => (locale === "en" && item.nameEn ? item.nameEn : item.name);
  const sortedTopics = [...faqTopics].sort((a, b) => a.order - b.order);

  const counts = { articles: data.articles.length, faqs: faqs.length, comments: data.comments.length };
  const activeCount = tab === "articles" ? articles.length : comments.length;
  const totalPages = Math.max(1, Math.ceil(activeCount / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <>
      <AdminListPanel
        icon={FileText}
        title={tPage("title")}
        description={tPage("description")}
        actions={
          tab === "articles" ? (
            <>
              <AdminButton
                variant="secondary"
                onClick={() => setManageCategoriesOpen(true)}
              >
                {t("taxonomyManager.manageCategories")}
              </AdminButton>
              <AdminButton variant="primary" onClick={() => setCreateArticleOpen(true)}>
                {t("articles.create")}
              </AdminButton>
            </>
          ) : tab === "faqs" ? (
            <AdminButton variant="primary" onClick={() => setCreateFaqOpen(true)}>
              {t("faqs.add")}
            </AdminButton>
          ) : undefined
        }
        filters={
          tab === "articles" ? (
            <div className="flex flex-wrap items-center gap-2">
              <AdminFilterSelect<string>
                label={t("filter.topic")}
                value={articleCategoryFilter}
                className="w-48 max-w-full"
                onChange={(value) => {
                  setArticleCategoryFilter(value);
                  setPage(1);
                }}
                options={[
                  { value: "ALL", label: t("filter.ALL") },
                  { value: "", label: t("filter.noCategory") },
                  ...sortedCategories.map((item) => ({
                    value: item.code,
                    label: item.isActive ? categoryLabel(item) : t("taxonomyManager.hiddenCategory", { name: categoryLabel(item) }),
                  })),
                ]}
                keepOpen={createCategoryOpen}
                maxVisibleOptions={5}
                footerAction={{
                  label: t("articles.addCategory"),
                  icon: Plus,
                  onSelect: () => setCreateCategoryOpen(true),
                }}
              />
              <AdminFilterSelect<ArticleFilter>
                label={t("filter.status")}
                value={articleFilter}
                className="w-44 max-w-full"
                maxVisibleOptions={5}
                onChange={(value) => {
                  setArticleFilter(value);
                  setPage(1);
                }}
                options={(["ALL", "DRAFT", "PUBLISHED", "NO_EN"] as const).map((value) => ({ value, label: t(`filter.${value}`) }))}
              />
            </div>
          ) : tab === "comments" ? (
            <AdminFilterSelect<CommentFilter>
              label={t("filter.label")}
              value={commentFilter}
              onChange={(value) => {
                setCommentFilter(value);
                setPage(1);
              }}
              options={(["ALL", "UNANSWERED", "APPROVED", "HIDDEN"] as const).map((value) => ({
                value,
                label: t(`comments.filter.${value}`),
              }))}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <AdminFilterSelect<TopicFilter>
                label={t("filter.topic")}
                value={topic}
                onChange={setTopic}
                options={[
                  { value: "ALL", label: t("filter.ALL") },
                  ...sortedTopics.map((item) => ({
                    value: item.code,
                    label: topicLabel(item),
                  })),
                  ...(hasUncategorizedFaq ? [{ value: "NONE", label: t("topics.none") }] : []),
                ]}
                keepOpen={createTopicOpen}
                footerAction={{
                  label: t("faqs.addTopic"),
                  icon: Plus,
                  onSelect: () => setCreateTopicOpen(true),
                }}
              />
              <AdminTooltip content={t("taxonomyManager.manageTopics")}>
                <button
                  type="button"
                  onClick={() => setManageTopicsOpen(true)}
                  aria-label={t("taxonomyManager.manageTopics")}
                  className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "border border-[#E4E4E7] bg-white")}
                >
                  <FolderCog size={15} />
                </button>
              </AdminTooltip>
            </div>
          )
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: tab === "articles" ? t("articles.search") : tab === "comments" ? t("comments.search") : t("faqs.search"),
        }}
      />

      <AdminTabs value={tab} onValueChange={(next) => switchTab(next as CmsTab)}>
        <AdminTabsList aria-label={t("tabsLabel")}>
          {(
            [
              ["articles", Newspaper],
              ["comments", MessageSquare],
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
          showMissingTranslations={articleFilter === "NO_EN"}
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
      ) : tab === "comments" ? (
        <CommentsBoard
          rows={comments}
          emptyText={data.comments.length === 0 ? t("comments.empty") : t("comments.noMatch")}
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
        <FaqDesk
          faqs={faqs}
          topics={sortedTopics}
          search={search}
          topic={topic}
          selectedId={selectedFaqId}
          onSelectId={setSelectedFaqId}
          onTopicCreated={handleTopicCreated}
        />
      )}

      <p className="px-1 text-xs text-[#A1A1AA]">{t("storefrontNote")}</p>

      <CreateArticleDialog
        open={createArticleOpen}
        onOpenChange={setCreateArticleOpen}
        takenSlugs={data.articles.map((article) => article.slug)}
        categories={sortedCategories}
        onCategoryCreated={handleCategoryCreated}
      />

      <CreateArticleCategoryDialog
        open={createCategoryOpen}
        onOpenChange={setCreateCategoryOpen}
        existingCodes={articleCategories.map((item) => item.code)}
        onCreated={handleCategoryCreated}
      />

      <CreateFaqDialog
        open={createFaqOpen}
        onOpenChange={setCreateFaqOpen}
        topics={sortedTopics}
        defaultTopic={topic !== "ALL" && topic !== "NONE" ? topic : (sortedTopics[0]?.code ?? "sizing")}
        onCreated={(created) => {
          setFaqs((prev) => [...prev, created]);
          setSelectedFaqId(created.id);
          router.refresh();
        }}
        onTopicCreated={handleTopicCreated}
      />

      <CreateFaqTopicDialog
        open={createTopicOpen}
        onOpenChange={setCreateTopicOpen}
        existingCodes={faqTopics.map((item) => item.code)}
        onCreated={handleTopicCreated}
      />

      <TaxonomyManagerDialog
        mode="categories"
        open={manageCategoriesOpen}
        onOpenChange={setManageCategoriesOpen}
        onCreated={(created) => {
          if ("isActive" in created) handleCategoryCreated(created);
        }}
        items={sortedCategories.map((item) => ({
          ...item,
          count: data.articles.filter((article) => article.category === item.code).length,
        }))}
        onUpdated={(updated) => {
          if (!("isActive" in updated)) return;
          setArticleCategories((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          router.refresh();
        }}
        onDeleted={(id, code) => {
          setArticleCategories((prev) => prev.filter((item) => item.id !== id));
          if (articleCategoryFilter === code) setArticleCategoryFilter("ALL");
          router.refresh();
        }}
      />

      <TaxonomyManagerDialog
        mode="topics"
        open={manageTopicsOpen}
        onOpenChange={setManageTopicsOpen}
        onCreated={(created) => {
          if ("isSystem" in created) handleTopicCreated(created);
        }}
        items={sortedTopics.map((item) => ({
          ...item,
          count: faqs.filter((faq) => faq.category === item.code).length,
        }))}
        onUpdated={(updated) => {
          if (!("isSystem" in updated)) return;
          setFaqTopics((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          router.refresh();
        }}
        onDeleted={(id, code) => {
          setFaqTopics((prev) => prev.filter((item) => item.id !== id));
          if (topic === code) setTopic("ALL");
          router.refresh();
        }}
      />
    </>
  );
}
