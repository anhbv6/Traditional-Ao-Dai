"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { useMutation } from "@tanstack/react-query";
import {
  ChevronRight,
  ExternalLink,
  ListTree,
  MessageSquareText,
  Plus,
  Search,
  Star,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminConfirmActionDialog,
  AdminDetailHeader,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminLanguageMenu,
  AdminNoticeHint,
  AdminSegmentedControl,
  AdminStatusText,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
  type AdminLanguageMenuProps,
  type AdminNotice,
} from "@/features/admin/core/ui";
import { createArticleAction, toggleArticlePublishAction, updateArticleAction } from "../../actions/cms.actions";
import { type AdminArticleCategory, type ArticleEditorData, type ArticleFormValues } from "../../types/cms.types";
import {
  ARTICLE_ISSUE_LEVEL,
  ARTICLE_LIMITS,
  articleIssues,
  countWords,
  needsArticleCommentReply,
  parseContent,
  readingMinutes,
} from "../../utils/cmsRules";
import { ArticleCommentsDialog } from "../dialog/ArticleCommentsDialog";
import { ArticleSeoPreviewDialog } from "../dialog/ArticleSeoPreviewDialog";
import { CreateArticleCategoryDialog } from "../dialog/CreateArticleCategoryDialog";
import { ArticlePreviewCover } from "./ArticlePreviewCover";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

type ActiveOption = "seo" | "comments" | null;

function Card({
  title,
  description,
  aside,
  children,
  className,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>}
        </div>
        {aside}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Popover mục lục gọn trong thẻ Thân bài — mở khi rê chuột hoặc bấm */
function TocHint({
  headings,
  title,
  emptyText,
}: {
  headings: string[];
  title: string;
  emptyText: string;
}) {
  const { positionMethod, captureAnchor } = useAnchorPositionMethod();

  return (
    <Popover.Root onOpenChange={(open, details) => open && captureAnchor(details.event)}>
      <Popover.Trigger
        openOnHover
        delay={80}
        closeDelay={150}
        aria-label={title}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2 text-xs font-medium text-[#3F3F46] outline-none transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 data-popup-open:bg-[#F4F4F5]",
          headings.length === 0 && "text-[#A1A1AA]"
        )}
      >
        <ListTree size={14} aria-hidden />
        <span aria-hidden className="font-mono text-2xs text-[#71717A]">{headings.length}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          positionMethod={positionMethod}
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 outline-none"
        >
          <Popover.Popup className="admin-shell admin-floating w-[280px] origin-[var(--transform-origin)] rounded-xl border border-[#D4D4D8] bg-white p-3.5 outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <Popover.Arrow className="size-2.5 rotate-45 border-l border-t border-[#D4D4D8] bg-white data-[side=bottom]:-top-[5px] data-[side=top]:-bottom-[5px] data-[side=top]:border-l-0 data-[side=top]:border-t-0 data-[side=top]:border-r data-[side=top]:border-b" />
            <Popover.Title className="mb-2 flex items-center justify-between text-xs font-semibold text-[#09090B]">
              <span>{title}</span>
              <span className="font-mono text-2xs font-normal text-[#71717A]">({headings.length})</span>
            </Popover.Title>
            {headings.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#71717A]">{emptyText}</p>
            ) : (
              <ol className="max-h-60 space-y-1.5 overflow-y-auto text-xs text-[#3F3F46]">
                {headings.map((text, index) => (
                  <li key={`${text}-${index}`} className="flex items-start gap-2">
                    <span className="w-4 shrink-0 font-mono text-2xs text-[#A1A1AA]">{index + 1}.</span>
                    <span className="min-w-0 leading-snug">{text}</span>
                  </li>
                ))}
              </ol>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * Soạn bài viết "Chuyện Của Lụa & Mây" (bố cục đồng bộ chi tiết sản phẩm):
 * - Cột chính: thông tin chung và nội dung bài viết.
 * - Cột phải: thẻ Preview gồm ảnh bìa (góc trên trái hiện link bài viết) → thông tin tác giả / cập nhật →
 *   mục Tùy chọn (Xem trước SEO, Bình luận, Tùy chọn nâng cao) → nút Đăng bài / Gỡ xuống ở cuối.
 */
export function ArticleEditor({ data }: { data: ArticleEditorData }) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();
  const existing = data.article;

  const [prevCategories, setPrevCategories] = useState(data.articleCategories);
  const [articleCategories, setArticleCategories] = useState<AdminArticleCategory[]>(data.articleCategories);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [activeOption, setActiveOption] = useState<ActiveOption>(null);

  if (prevCategories !== data.articleCategories) {
    setPrevCategories(data.articleCategories);
    setArticleCategories(data.articleCategories);
  }

  const [values, setValues] = useState<ArticleFormValues>({
    title: existing?.title ?? "",
    titleEn: existing?.titleEn ?? "",
    slug: existing?.slug ?? "",
    category: existing?.category ?? "",
    excerpt: existing?.excerpt ?? "",
    excerptEn: existing?.excerptEn ?? "",
    content: existing?.content ?? "",
    contentEn: existing?.contentEn ?? "",
    thumbnail: existing?.thumbnail ?? null,
    isPublished: existing?.isPublished ?? false,
    isFeatured: existing?.isFeatured ?? false,
  });
  const [saved, setSaved] = useState(values);
  const defaultLang = locale === "en" ? "en" : "vi";
  const [infoLang, setInfoLang] = useState<AdminContentLang>(defaultLang);
  const [bodyLang, setBodyLang] = useState<AdminContentLang>(defaultLang);
  const [seoLang, setSeoLang] = useState<AdminContentLang>(defaultLang);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [uploading, setUploading] = useState(false);
  const [savingOption, setSavingOption] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [pendingSave, setPendingSave] = useState<ArticleFormValues | null>(null);
  const [confirmRevertOpen, setConfirmRevertOpen] = useState(false);
  const [confirmTogglePublish, setConfirmTogglePublish] = useState(false);

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const set = <K extends keyof ArticleFormValues>(key: K, value: ArticleFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const titleField = infoLang === "vi" ? "title" : "titleEn";
  const excerptField = infoLang === "vi" ? "excerpt" : "excerptEn";
  const bodyField = bodyLang === "vi" ? "content" : "contentEn";

  const issues = articleIssues(values, data.takenSlugs);
  const savedIssues = articleIssues(saved, data.takenSlugs);
  const savedBlockingIssues = savedIssues.filter((issue) => ARTICLE_ISSUE_LEVEL[issue] === "block");
  const publishNotices: AdminNotice[] = (existing ? savedIssues : issues).map((issue) => ({
    tone: ARTICLE_ISSUE_LEVEL[issue] === "block" ? "warn" : "info",
    text: t(`issue.${issue}`, { min: ARTICLE_LIMITS.minPublishWords }),
  }));

  const words = countWords(values[bodyField]);
  const blocks = parseContent(values[bodyField]);
  const headings = blocks.filter((block) => block.type === "heading").map((block) => block.text);

  const setTitle = (next: string) => {
    set(titleField, next.slice(0, ARTICLE_LIMITS.title));
  };

  /** Lưu riêng một trường tùy chọn (ảnh bìa, bài nổi bật) mà không ghi đè thay đổi đang soạn ở cột chính */
  const saveOptionPatch = async <K extends keyof ArticleFormValues>(
    patch: Pick<ArticleFormValues, K>
  ): Promise<boolean> => {
    if (!existing) {
      setValues((prev) => ({ ...prev, ...patch }));
      return true;
    }
    setSavingOption(true);
    try {
      const merged: ArticleFormValues = { ...saved, ...patch };
      const res = await updateArticleAction({ articleId: existing.id, values: merged });
      if (!res.success) {
        notify.error(res.error, "ARTICLE_UPDATE_FAILED");
        return false;
      }
      setSaved((prev) => ({ ...prev, ...patch }));
      setValues((prev) => ({ ...prev, ...patch }));
      notify.success(t("toast.articleSaved"));
      router.refresh();
      return true;
    } catch (error) {
      notify.error(error, "ARTICLE_UPDATE_FAILED");
      return false;
    } finally {
      setSavingOption(false);
    }
  };

  const handleSelectCoverFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return notify.error("ONLY_IMAGE_FILES_ALLOWED");
    if (file.size > MAX_IMAGE_BYTES) return notify.error("FILE_TOO_LARGE");
    setUploading(true);
    try {
      const res = await uploadImageApi(file, "articles");
      await saveOptionPatch({ thumbnail: res.data.url });
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveCover = () => {
    if (saved.isPublished) return;
    void saveOptionPatch({ thumbnail: null });
  };

  const save = useMutation({
    mutationFn: (next: ArticleFormValues) =>
      existing ? updateArticleAction({ articleId: existing.id, values: next }) : createArticleAction(next),
    onSuccess: (res, next) => {
      if (!res.success) return notify.error(res.error, existing ? "ARTICLE_UPDATE_FAILED" : "ARTICLE_CREATE_FAILED");
      const synced = { ...next, slug: res.data.slug };
      setSaved(synced);
      setValues(synced);
      setShowErrors(false);
      setPendingSave(null);
      notify.success(t("toast.articleSaved"));
      if (!existing) router.replace(`/admin/cms/articles/${res.data.id}`);
      else router.refresh();
    },
    onError: () => notify.error(existing ? "ARTICLE_UPDATE_FAILED" : "ARTICLE_CREATE_FAILED"),
  });

  const togglePublish = useMutation({
    mutationFn: () => {
      if (!existing) throw new Error("ARTICLE_NOT_FOUND");
      return toggleArticlePublishAction({ articleId: existing.id, isPublished: !saved.isPublished });
    },
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_UPDATE_FAILED");
      const nextPublished = res.data.isPublished;
      setSaved((prev) => ({ ...prev, isPublished: nextPublished }));
      setValues((prev) => ({ ...prev, isPublished: nextPublished }));
      setConfirmTogglePublish(false);
      notify.success(nextPublished ? t("toast.published") : t("toast.unpublished"));
      router.refresh();
    },
    onError: () => notify.error("ARTICLE_UPDATE_FAILED"),
  });

  const busy = save.isPending || savingOption || uploading || togglePublish.isPending;

  /** Lưu thay đổi của Thông tin chung + Nội dung bài viết */
  const submit = () => {
    const next: ArticleFormValues = {
      ...values,
      title: values.title.trim(),
      titleEn: values.titleEn.trim(),
      slug: values.slug.trim(),
      excerpt: values.excerpt.trim(),
      excerptEn: values.excerptEn.trim(),
      content: values.content.trim(),
      contentEn: values.contentEn.trim(),
      isPublished: saved.isPublished,
    };
    const nextIssues = articleIssues(next, data.takenSlugs);
    const nextBlocking = nextIssues.filter((issue) => ARTICLE_ISSUE_LEVEL[issue] === "block");
    setShowErrors(true);
    if (nextIssues.includes("TITLE") || nextIssues.includes("SLUG") || nextIssues.includes("SLUG_TAKEN")) {
      if (nextIssues.includes("TITLE")) setInfoLang("vi");
      return notify.error(nextIssues.includes("SLUG_TAKEN") ? "ARTICLE_SLUG_TAKEN" : "ARTICLE_SAVE_INVALID");
    }
    if (next.isPublished && nextBlocking.length) {
      if (nextBlocking.includes("EXCERPT")) setInfoLang("vi");
      if (nextBlocking.includes("CONTENT_SHORT")) setBodyLang("vi");
      return notify.error("ARTICLE_PUBLISH_INCOMPLETE");
    }
    setPendingSave(next);
  };

  const revert = () => {
    setValues(saved);
    setShowErrors(false);
    setConfirmRevertOpen(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    submit();
  };

  const err = (issue: "TITLE" | "SLUG" | "SLUG_TAKEN" | "EXCERPT") =>
    showErrors && issues.includes(issue) && (issue !== "EXCERPT" || saved.isPublished) ? t(`issue.${issue}`) : undefined;
  const contentError = showErrors && saved.isPublished && bodyLang === "vi" && issues.includes("CONTENT_SHORT");

  const languageSelector = (
    value: AdminContentLang,
    onChange: (language: AdminContentLang) => void,
    missingEnglish: boolean,
  ): AdminLanguageMenuProps<AdminContentLang> => ({
    value,
    languages: ADMIN_CONTENT_LANGS,
    label: t("lang"),
    onChange,
    missing: missingEnglish ? { languages: ["en"], label: t("missing") } : undefined,
  });

  const missingEnglishInfo = !values.titleEn.trim() || !values.excerptEn.trim();
  const excerptLength = values[excerptField].trim().length;
  const updatedAtLabel = existing
    ? format.dateTime(new Date(existing.updatedAt), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: SHOP_TIME_ZONE,
      })
    : null;

  const displayTitle = (locale === "en" && values.titleEn.trim()) || values.title.trim() || t("editor.newTitle");
  const currentCategory = articleCategories.find((item) => item.code === (existing ? saved.category : values.category));
  const categoryName = currentCategory
    ? (locale === "en" && currentCategory.nameEn) || currentCategory.name
    : t("filter.noCategory");

  const pendingCommentCount = data.comments.reduce(
    (sum, comment) =>
      sum +
      (comment.status === "PENDING" ? 1 : 0) +
      comment.replies.filter((reply) => reply.status === "PENDING").length,
    0
  );
  const unansweredCount = data.comments.filter((comment) => needsArticleCommentReply(comment)).length;
  const commentsNeedAttention = pendingCommentCount > 0 || unansweredCount > 0;

  const commentsSummary = (() => {
    if (!existing) return t("editor.commentsNewHint");
    if (data.comments.length === 0) return t("comments.emptyArticle");
    const parts = [t("editor.commentsSummary", { count: existing.commentCount })];
    if (pendingCommentCount > 0) parts.push(t("comments.summary.pending", { count: pendingCommentCount }));
    else if (unansweredCount > 0) parts.push(t("comments.summary.unanswered", { count: unansweredCount }));
    return parts.join(" · ");
  })();

  const isFeatured = existing ? saved.isFeatured : values.isFeatured;
  const canTogglePublish = Boolean(existing) && !dirty && savedBlockingIssues.length === 0;

  const optionRows: Array<{
    key: Exclude<ActiveOption, null>;
    icon: LucideIcon;
    title: string;
    summary: string;
    warn?: boolean;
    disabled?: boolean;
  }> = [
    {
      key: "seo",
      icon: Search,
      title: t("editor.sections.google"),
      summary: t("editor.googleHint"),
    },
    {
      key: "comments",
      icon: MessageSquareText,
      title: t("editor.sections.comments"),
      summary: commentsSummary,
      warn: commentsNeedAttention,
      disabled: !existing,
    },
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={dirty}
        backHref="/admin/cms"
        backLabel={t("editor.back")}
        title={displayTitle}
        titleClassName="max-w-2xl"
        badge={
          <AdminStatusText tone={saved.isPublished ? "success" : "neutral"}>
            {saved.isPublished ? t("articles.published") : t("articles.draft")}
          </AdminStatusText>
        }
        actions={
          <>
            {dirty && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmRevertOpen(true)}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("discard")}
              </button>
            )}
            {saved.isPublished && existing && (
              <Link href={`/news/${saved.slug}`} target="_blank" className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <ExternalLink size={15} aria-hidden /> <span className="hidden sm:inline">{t("editor.view")}</span>
              </Link>
            )}
            <button type="submit" disabled={busy || !dirty} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {save.isPending ? t("saving") : t("editor.saveChanges")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          <Card title={t("editor.sections.main")} description={t("editor.mainDescription")}>
            <div className="space-y-4">
              <AdminTextField
                clearable
                required={infoLang === "vi"}
                label={t(infoLang === "vi" ? "editor.field.titleVi" : "editor.field.titleEn")}
                value={values[titleField]}
                onValueChange={setTitle}
                placeholder={t(infoLang === "vi" ? "editor.placeholder.title" : "editor.placeholder.titleEn")}
                error={infoLang === "vi" ? err("TITLE") : undefined}
                maxLength={ARTICLE_LIMITS.title}
                languageSelector={languageSelector(infoLang, setInfoLang, missingEnglishInfo)}
              />

              <div className={cn("grid gap-4", existing ? "sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : "grid-cols-1")}>
                {existing && (
                  <AdminTextField
                    disabled
                    label={t("editor.field.slug")}
                    hint={t("editor.hint.slugPublished")}
                    value={values.slug}
                    onValueChange={() => {}}
                    prefix={<span className="font-mono text-xs text-[#A1A1AA]">/news/</span>}
                    fieldClassName="cursor-default bg-[#FAFAFA] opacity-100"
                    inputClassName="font-mono text-sm disabled:cursor-default disabled:text-[#71717A]"
                  />
                )}
                <AdminField label={t("editor.field.category")}>
                  <AdminFilterSelect
                    value={values.category}
                    onChange={(category) => set("category", category)}
                    options={[
                      { value: "", label: t("filter.noCategory") },
                      ...articleCategories
                        .filter((item) => item.isActive || item.code === saved.category)
                        .sort((a, b) => a.order - b.order)
                        .map((item) => {
                          const name = (locale === "en" && item.nameEn) || item.name;
                          return {
                            value: item.code,
                            label: item.isActive ? name : t("taxonomyManager.hiddenCategory", { name }),
                          };
                        }),
                    ]}
                    keepOpen={addCategoryOpen}
                    maxVisibleOptions={5}
                    footerAction={{
                      label: t("articles.addCategory"),
                      icon: Plus,
                      onSelect: () => setAddCategoryOpen(true),
                    }}
                    className="h-10 w-full"
                  />
                </AdminField>
              </div>

              <div>
                <AdminTextArea
                  key={excerptField}
                  required={infoLang === "vi"}
                  label={t(infoLang === "vi" ? "editor.field.excerptVi" : "editor.field.excerptEn")}
                  hint={t("editor.hint.excerpt", { min: ARTICLE_LIMITS.excerptIdealMin, max: ARTICLE_LIMITS.excerptIdealMax })}
                  rows={3}
                  maxLength={ARTICLE_LIMITS.excerpt}
                  showCount
                  countPosition="inside"
                  value={values[excerptField]}
                  onChange={(event) => set(excerptField, event.target.value.slice(0, ARTICLE_LIMITS.excerpt))}
                  placeholder={t(infoLang === "vi" ? "editor.placeholder.excerpt" : "editor.placeholder.excerptEn")}
                  error={infoLang === "vi" ? err("EXCERPT") : undefined}
                />
                {/* Thước độ dài mô tả: vùng xanh là khoảng Google hiển thị trọn */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                    <span
                      className="absolute inset-y-0 bg-emerald-100"
                      style={{
                        left: `${(ARTICLE_LIMITS.excerptIdealMin / ARTICLE_LIMITS.excerpt) * 100}%`,
                        width: `${((ARTICLE_LIMITS.excerptIdealMax - ARTICLE_LIMITS.excerptIdealMin) / ARTICLE_LIMITS.excerpt) * 100}%`,
                      }}
                    />
                    <span
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full",
                        excerptLength > ARTICLE_LIMITS.excerptIdealMax ? "bg-amber-500" : "bg-[#3F3F46]"
                      )}
                      style={{ width: `${Math.min(100, (excerptLength / ARTICLE_LIMITS.excerpt) * 100)}%` }}
                    />
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <Card
            title={t("editor.sections.content")}
            description={t("editor.contentDescription")}
            aside={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <AdminLanguageMenu {...languageSelector(bodyLang, setBodyLang, !values.contentEn.trim())} />
                <AdminSegmentedControl
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "write", label: t("editor.write") },
                    { value: "preview", label: t("editor.previewMode") },
                  ]}
                />
              </div>
            }
          >
            {mode === "write" ? (
              <>
                <div className="mb-2.5 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-[#71717A]">
                  <span>
                    <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">## </code>{" "}
                    {t("editor.syntax.heading")}
                  </span>
                  <span>
                    <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">&gt; </code>{" "}
                    {t("editor.syntax.quote")}
                  </span>
                  <span>
                    <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">Enter ×2</code>{" "}
                    {t("editor.syntax.paragraph")}
                  </span>
                </div>
                <textarea
                  aria-label={t("editor.sections.content")}
                  value={values[bodyField]}
                  onChange={(event) => set(bodyField, event.target.value.slice(0, ARTICLE_LIMITS.content))}
                  placeholder={t(bodyLang === "vi" ? "editor.placeholder.content" : "editor.placeholder.contentEn")}
                  rows={20}
                  className={cn(
                    "min-h-80 w-full resize-y rounded-xl border bg-white px-4 py-3 font-mono text-sm leading-relaxed text-[#09090B] outline-none transition-[border-color,box-shadow] placeholder:font-sans placeholder:text-[#A1A1AA]",
                    contentError
                      ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                      : "border-[#E4E4E7] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/8"
                  )}
                />
              </>
            ) : (
              <article className="relative min-h-80 rounded-xl border border-[#E4E4E7] bg-(--bg-main) px-5 pt-12 pb-5 text-(--text-main) sm:px-8">
                <div className="absolute top-3 right-3">
                  <TocHint headings={headings} title={t("editor.sections.toc")} emptyText={t("editor.tocEmpty")} />
                </div>
                {blocks.length === 0 ? (
                  <p className="py-16 text-center text-sm text-[#A1A1AA]">{t("editor.previewEmpty")}</p>
                ) : (
                  <div className="mx-auto max-w-prose space-y-4">
                    {blocks.map((block, index) =>
                      block.type === "heading" ? (
                        <h3 key={index} className="pt-2 font-[family-name:var(--font-playfair)] text-xl font-semibold">
                          {block.text}
                        </h3>
                      ) : block.type === "quote" ? (
                        <blockquote key={index} className="border-l-2 border-(--primary-color) pl-4 italic text-(--text-light)">
                          {block.text}
                        </blockquote>
                      ) : (
                        <p key={index} className="text-body leading-relaxed">
                          {block.text}
                        </p>
                      )
                    )}
                  </div>
                )}
              </article>
            )}
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-[#71717A]">
              {words < ARTICLE_LIMITS.minPublishWords && (
                <span className={contentError ? "font-medium text-rose-600" : "text-amber-700"}>
                  {t("editor.minWords", { count: ARTICLE_LIMITS.minPublishWords })}
                </span>
              )}
              <span className="ml-auto text-right">{t("editor.words", { words, minutes: readingMinutes(words) })}</span>
            </p>
          </Card>
        </div>

        {/* Cột phải: Thẻ Preview đồng bộ phong cách ProductEditor */}
        <AdminRightRailSlot>
          <aside className="w-full">
            <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
              <ArticlePreviewCover
                thumbnail={existing ? saved.thumbnail : values.thumbnail}
                slug={values.slug}
                uploading={uploading}
                disabled={busy}
                canRemove={!saved.isPublished}
                onSelectFile={(file) => void handleSelectCoverFile(file)}
                onRemove={handleRemoveCover}
              />

              <div>
                {/* Thông tin đầu thẻ Preview: tiêu đề, điều kiện đăng (khi còn thiếu), tác giả, cập nhật & bài nổi bật */}
                <div className="space-y-5 px-5 py-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <p className="truncate text-body font-semibold text-[#09090B]">{displayTitle}</p>
                        {isFeatured && (
                          <Star
                            size={13}
                            className="shrink-0 fill-[#18181B] text-[#18181B]"
                            aria-label={t("editor.field.featured")}
                          />
                        )}
                      </div>
                      {publishNotices.length > 0 && (
                        <AdminNoticeHint
                          notices={publishNotices}
                          title={t("editor.sections.check")}
                          emptyText={t("check.allGood")}
                          ariaLabel={t("editor.sections.check")}
                        />
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-xs text-[#71717A]">
                      {categoryName} · {t("editor.words", { words, minutes: readingMinutes(words) })}
                    </p>
                  </div>

                  <dl className="space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="shrink-0 text-[#71717A]">{t("articles.column.author")}</dt>
                      <dd className="wrap-anywhere text-right font-medium text-[#09090B]">{existing?.authorName ?? "—"}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="shrink-0 text-[#71717A]">{t("editor.updatedAt")}</dt>
                      <dd className="text-right text-[#09090B]">
                        {existing ? <time dateTime={existing.updatedAt}>{updatedAtLabel}</time> : "—"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      <dt className="shrink-0 text-[#71717A]">{t("editor.field.featured")}</dt>
                      <dd className="shrink-0">
                        <AdminSwitch
                          size="sm"
                          checked={isFeatured}
                          disabled={busy}
                          onChange={(next) => void saveOptionPatch({ isFeatured: next })}
                          label={t("editor.field.featured")}
                        />
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Mục Tùy chọn mở dialog: Xem trước SEO, Bình luận */}
                <div className="border-t border-dashed border-[#E4E4E7] px-5 py-4">
                  <h2 className="mb-2 text-xs font-semibold text-[#09090B]">{t("editor.options")}</h2>
                  <div className="divide-y divide-dashed divide-[#E4E4E7]">
                    {optionRows.map(({ key, icon: Icon, title, summary, warn, disabled }) => (
                      <div key={key} className="py-1 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          disabled={busy || disabled}
                          onClick={() => setActiveOption(key)}
                          className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="relative grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors group-hover:text-[#09090B]">
                            <Icon size={15} aria-hidden />
                            {warn && (
                              <span
                                aria-hidden
                                className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-amber-500 ring-2 ring-white"
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-[#09090B]">{title}</span>
                            <span className="block truncate text-xs text-[#71717A]">{summary}</span>
                          </span>
                          <ChevronRight
                            size={16}
                            aria-hidden
                            className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Nút Đăng bài / Gỡ xuống ở cuối thẻ Preview (giống Mở bán / Ẩn sản phẩm) */}
                <div className="space-y-1.5 border-t border-dashed border-[#E4E4E7] px-5 py-3.5">
                  {dirty && !saved.isPublished && (
                    <p className="text-2xs text-amber-700">{t("editor.publishSaveFirst")}</p>
                  )}
                  <button
                    type="button"
                    disabled={busy || (!saved.isPublished && !canTogglePublish)}
                    onClick={() => setConfirmTogglePublish(true)}
                    className={
                      saved.isPublished
                        ? "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-sm font-medium text-[#3F3F46] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                        : "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-[#18181B] text-sm font-medium text-white transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                    }
                  >
                    {togglePublish.isPending
                      ? t("saving")
                      : saved.isPublished
                        ? t("articles.menu.unpublish")
                        : t("articles.menu.publish")}
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      {/* 3 Dialog cấu hình / tương tác độc lập */}
      {activeOption === "seo" && (
        <ArticleSeoPreviewDialog
          onOpenChange={(open) => !open && setActiveOption(null)}
          languageSelector={languageSelector(seoLang, setSeoLang, missingEnglishInfo)}
          title={seoLang === "vi" ? values.title : values.titleEn}
          excerpt={seoLang === "vi" ? values.excerpt : values.excerptEn}
          slug={values.slug}
        />
      )}

      {activeOption === "comments" && existing && (
        <ArticleCommentsDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          comments={data.comments}
          feedback={existing}
        />
      )}

      <CreateArticleCategoryDialog
        open={addCategoryOpen}
        onOpenChange={setAddCategoryOpen}
        existingCodes={articleCategories.map((item) => item.code)}
        onCreated={(created) => {
          setArticleCategories((prev) => [...prev, created]);
          set("category", created.code);
          router.refresh();
        }}
      />

      {confirmRevertOpen && (
        <AdminDialog
          open
          onOpenChange={setConfirmRevertOpen}
          tone="danger"
          title={t("editor.revertDialog.title")}
          description={values.title || t("editor.newTitle")}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirmRevertOpen(false)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button type="button" onClick={revert} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
                {t("discard")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("editor.revertDialog.body")}</p>
        </AdminDialog>
      )}

      {pendingSave && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !save.isPending && setPendingSave(null)}
          title={t("editor.saveDialog.title")}
          description={pendingSave.title}
          footer={
            <>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setPendingSave(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => save.mutate(pendingSave)}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {save.isPending ? t("saving") : t("editor.saveChanges")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("editor.saveDialog.body")}</p>
        </AdminDialog>
      )}

      {/* Xác nhận Đăng bài / Gỡ bài viết */}
      <AdminConfirmActionDialog
        open={confirmTogglePublish}
        onOpenChange={setConfirmTogglePublish}
        tone={saved.isPublished ? "danger" : "default"}
        pending={togglePublish.isPending}
        title={saved.isPublished ? t("articles.toggleDialog.unpublishTitle") : t("articles.toggleDialog.publishTitle")}
        description={saved.isPublished ? t("articles.toggleDialog.unpublishBody") : t("articles.toggleDialog.publishBody")}
        cancelLabel={t("cancel")}
        confirmLabel={
          togglePublish.isPending
            ? t("saving")
            : saved.isPublished
              ? t("articles.menu.unpublish")
              : t("articles.menu.publish")
        }
        onConfirm={() => togglePublish.mutate()}
      />
    </form>
  );
}
