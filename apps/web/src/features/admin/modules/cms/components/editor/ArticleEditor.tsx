"use client";

import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Heading2, ImagePlus, ListTree, Loader2, Plus, Quote, Save, Sparkles, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import { toSlug } from "@/features/admin/modules/products";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDetailHeader,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminLangSwitch,
  AdminNoticeHint,
  AdminSegmentedControl,
  AdminStatusText,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
  type AdminNotice,
} from "@/features/admin/core/ui";
import { createArticleAction, updateArticleAction } from "../../actions/cms.actions";
import { type AdminArticleCategory, type ArticleEditorData, type ArticleFormValues } from "../../types/cms.types";
import {
  ARTICLE_ISSUE_LEVEL,
  ARTICLE_LIMITS,
  articleIssues,
  countWords,
  parseContent,
  readingMinutes,
} from "../../utils/cmsRules";
import { CreateArticleCategoryDialog } from "../dialog/CreateArticleCategoryDialog";
import { ArticleCommentsCard, ArticleFeedbackSummaryCard } from "../comments/ArticleCommentsCard";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

function Card({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5", className)}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** Dòng công tắc bật/tắt kèm mô tả — đồng bộ kiểu "Lưu trữ lookbook" ở chi tiết bộ sưu tập */
function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[#09090B]">{label}</span>
        <span className="mt-0.5 block text-2xs leading-4 text-[#71717A]">{hint}</span>
      </span>
      <AdminSwitch checked={checked} onChange={onChange} label={label} className="mt-0.5 origin-top-right scale-90" />
    </label>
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
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#3F3F46] outline-none transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 data-popup-open:bg-[#F4F4F5]",
          headings.length === 0 && "text-[#A1A1AA]"
        )}
      >
        <ListTree size={14} aria-hidden />
        <span>{title}</span>
        <span className="font-mono text-2xs text-[#71717A]">({headings.length})</span>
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
          <Popover.Popup className="admin-shell w-[280px] origin-[var(--transform-origin)] rounded-xl border border-[#D4D4D8] bg-white p-3.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18),0_2px_8px_rgba(0,0,0,0.06)] outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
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
 * Soạn bài viết "Chuyện Của Lụa & Mây".
 * - Header dính: trạng thái, icon ⓘ kiểm tra trước khi đăng, nút Lưu nháp / Đăng bài.
 * - Thẻ Tiêu đề & mô tả: công tắc VI / EN ở góc phải, Tiêu đề + Đường dẫn cùng 1 hàng, Chuyên mục + Nổi bật, Mô tả.
 * - Thẻ Thân bài: chú thích cú pháp nhập gọn + tooltip Mục lục + Soạn / Xem trước.
 * - Cột phải: Ảnh bìa + Xem trước trên Google.
 */
export function ArticleEditor({ data }: { data: ArticleEditorData }) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();
  const existing = data.article;
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [prevCategories, setPrevCategories] = useState(data.articleCategories);
  const [articleCategories, setArticleCategories] = useState<AdminArticleCategory[]>(data.articleCategories);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);

  if (prevCategories !== data.articleCategories) {
    setPrevCategories(data.articleCategories);
    setArticleCategories(data.articleCategories);
  }

  const [values, setValues] = useState<ArticleFormValues>({
    title: existing?.title ?? "",
    titleEn: existing?.titleEn ?? "",
    slug: existing?.slug ?? "",
    category: existing?.category ?? data.articleCategories[0]?.code ?? "guide",
    excerpt: existing?.excerpt ?? "",
    excerptEn: existing?.excerptEn ?? "",
    content: existing?.content ?? "",
    contentEn: existing?.contentEn ?? "",
    thumbnail: existing?.thumbnail ?? null,
    isPublished: existing?.isPublished ?? false,
    isFeatured: existing?.isFeatured ?? false,
  });
  const [saved, setSaved] = useState(values);
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [uploading, setUploading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [triedPublish, setTriedPublish] = useState(false);
  const [pendingSave, setPendingSave] = useState<{ next: ArticleFormValues; wasPublished: boolean } | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const set = <K extends keyof ArticleFormValues>(key: K, value: ArticleFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const key = <F extends "title" | "excerpt" | "content">(field: F) => (lang === "vi" ? field : (`${field}En` as const));

  const issues = articleIssues(values, data.takenSlugs);
  const publishNotices: AdminNotice[] = issues.map((issue) => ({
    tone: ARTICLE_ISSUE_LEVEL[issue] === "block" ? "warn" : "info",
    text: t(`issue.${issue}`, { min: ARTICLE_LIMITS.minPublishWords }),
  }));
  const words = countWords(values[key("content")]);
  const blocks = parseContent(values[key("content")]);
  const headings = blocks.filter((block) => block.type === "heading").map((block) => block.text);

  const setTitle = (next: string) => {
    set(key("title"), next.slice(0, ARTICLE_LIMITS.title));
    // Bài mới: đường dẫn đi theo tiêu đề tiếng Việt cho tới khi người soạn tự sửa
    if (lang === "vi" && !slugTouched) set("slug", toSlug(next).slice(0, ARTICLE_LIMITS.slug));
  };

  const insert = (prefix: string) => {
    const area = contentRef.current;
    const field = key("content");
    const text = values[field];
    const at = area?.selectionStart ?? text.length;
    const before = text.slice(0, at).replace(/\s*$/, "");
    const next = `${before}${before ? "\n\n" : ""}${prefix}${text.slice(at).replace(/^\s*/, before ? "\n\n" : "")}`;
    set(field, next);
    requestAnimationFrame(() => {
      const cursor = before.length + (before ? 2 : 0) + prefix.length;
      area?.focus();
      area?.setSelectionRange(cursor, cursor);
    });
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify.error("ONLY_IMAGE_FILES_ALLOWED");
    if (file.size > MAX_IMAGE_BYTES) return notify.error("FILE_TOO_LARGE");
    setUploading(true);
    try {
      const res = await uploadImageApi(file, "articles");
      set("thumbnail", res.data.url);
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: ({ next }: { next: ArticleFormValues; wasPublished: boolean }) =>
      existing ? updateArticleAction({ articleId: existing.id, values: next }) : createArticleAction(next),
    onSuccess: (res, { next, wasPublished }) => {
      if (!res.success) return notify.error(res.error, existing ? "ARTICLE_UPDATE_FAILED" : "ARTICLE_CREATE_FAILED");
      const synced = { ...next, slug: res.data.slug };
      setSaved(synced);
      setValues(synced);
      setShowErrors(false);
      setTriedPublish(false);
      setPendingSave(null);
      notify.success(
        synced.isPublished && !wasPublished
          ? t("toast.published")
          : !synced.isPublished && wasPublished
            ? t("toast.unpublished")
            : t("toast.articleSaved")
      );
      if (!existing) router.replace(`/admin/cms/articles/${res.data.id}`);
      else router.refresh();
    },
    onError: () => notify.error(existing ? "ARTICLE_UPDATE_FAILED" : "ARTICLE_CREATE_FAILED"),
  });

  /** Lưu chỉnh sửa (kèm trạng thái đăng bài & nổi bật từ công tắc bên cột phải) */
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
      isPublished: values.isPublished,
    };
    const nextIssues = articleIssues(next, data.takenSlugs);
    const nextBlocking = nextIssues.filter((issue) => ARTICLE_ISSUE_LEVEL[issue] === "block");
    setShowErrors(true);
    setTriedPublish(next.isPublished);
    if (nextIssues.includes("TITLE") || nextIssues.includes("SLUG") || nextIssues.includes("SLUG_TAKEN")) {
      setLang("vi");
      return notify.error(nextIssues.includes("SLUG_TAKEN") ? "ARTICLE_SLUG_TAKEN" : "ARTICLE_SAVE_INVALID");
    }
    if (next.isPublished && nextBlocking.length) {
      if (nextBlocking.some((issue) => issue === "EXCERPT" || issue === "CONTENT_SHORT")) setLang("vi");
      return notify.error("ARTICLE_PUBLISH_INCOMPLETE");
    }
    setPendingSave({ next, wasPublished: saved.isPublished });
  };

  const revert = () => {
    setValues(saved);
    setShowErrors(false);
    setTriedPublish(false);
    setSlugTouched(Boolean(existing));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const err = (issue: "TITLE" | "SLUG" | "SLUG_TAKEN" | "EXCERPT") =>
    showErrors && lang === "vi" && issues.includes(issue) && (issue !== "EXCERPT" || triedPublish) ? t(`issue.${issue}`) : undefined;
  const contentError = showErrors && triedPublish && lang === "vi" && issues.includes("CONTENT_SHORT");
  const excerptLength = values[key("excerpt")].trim().length;
  const subtitle = dirty
    ? t("unsaved")
    : existing
      ? t("editor.savedSubtitle", {
          author: existing.authorName ?? "—",
          date: format.dateTime(new Date(existing.updatedAt), {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
            timeZone: SHOP_TIME_ZONE,
          }),
        })
      : t("editor.newSubtitle");

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={dirty}
        backHref="/admin/cms"
        backLabel={t("editor.back")}
        title={values.title || t("editor.newTitle")}
        badge={
          <span className="text-sm">
            <AdminStatusText tone={saved.isPublished ? "success" : "neutral"}>{saved.isPublished ? t("articles.published") : t("articles.draft")}</AdminStatusText>
          </span>
        }
        subtitle={<span className={cn(dirty && "text-amber-700")}>{subtitle}</span>}
        actions={
          <>
            {publishNotices.length > 0 && (
              <AdminNoticeHint
                notices={publishNotices}
                title={t("editor.sections.check")}
                emptyText={t("check.allGood")}
                ariaLabel={t("editor.sections.check")}
              />
            )}
            {saved.isPublished && existing && (
              <Link href={`/news/${saved.slug}`} target="_blank" className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <ExternalLink size={15} aria-hidden /> <span className="hidden sm:inline">{t("editor.view")}</span>
              </Link>
            )}
            {dirty && (
              <button type="button" disabled={save.isPending} onClick={revert} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                {t("discard")}
              </button>
            )}
            <button type="submit" disabled={save.isPending || !dirty} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {save.isPending ? t("saving") : t("editor.saveChanges")}
            </button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
            <Card
              title={t("editor.sections.main")}
              aside={
                <AdminLangSwitch
                  value={lang}
                  onChange={setLang}
                  label={t("lang")}
                  hint={t("editor.langHint")}
                  status={{ en: !values.titleEn.trim() || !values.contentEn.trim() ? "missing" : undefined }}
                  missingLabel={t("missing")}
                />
              }
            >
              <div className="space-y-4">
                <AdminTextField
                  key={`title-${lang}`}
                  required={lang === "vi"}
                  label={t("editor.field.title")}
                  value={values[key("title")]}
                  onValueChange={setTitle}
                  placeholder={t(lang === "vi" ? "editor.placeholder.title" : "editor.placeholder.titleEn")}
                  error={err("TITLE")}
                  suffix={<span className="font-mono text-2xs text-[#A1A1AA]">{values[key("title")].length}/{ARTICLE_LIMITS.title}</span>}
                />

                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                  <AdminTextField
                    required
                    label={t("editor.field.slug")}
                    hint={saved.isPublished ? t("editor.hint.slugPublished") : t("editor.hint.slug")}
                    value={values.slug}
                    onValueChange={(next) => {
                      setSlugTouched(true);
                      set("slug", next.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, ARTICLE_LIMITS.slug));
                    }}
                    prefix={<span className="font-mono text-xs text-[#A1A1AA]">/news/</span>}
                    error={err("SLUG") ?? err("SLUG_TAKEN")}
                    inputClassName="font-mono text-sm"
                    suffix={
                      <AdminTooltip content={t("editor.slugFromTitle")}>
                        <button
                          type="button"
                          onClick={() => {
                            setSlugTouched(true);
                            set("slug", toSlug(values.title).slice(0, ARTICLE_LIMITS.slug));
                          }}
                          aria-label={t("editor.slugFromTitle")}
                          className="grid size-7 cursor-pointer place-items-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                        >
                          <Sparkles size={14} />
                        </button>
                      </AdminTooltip>
                    }
                  />
                  <AdminField label={t("editor.field.category")} required>
                    <AdminFilterSelect
                      value={values.category}
                      onChange={(category) => set("category", category)}
                      options={[...articleCategories]
                        .sort((a, b) => a.order - b.order)
                        .map((item) => ({
                          value: item.code,
                          label: locale === "en" && item.nameEn ? item.nameEn : item.name,
                        }))}
                      keepOpen={addCategoryOpen}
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
                    key={`excerpt-${lang}`}
                    required={lang === "vi"}
                    label={t("editor.field.excerpt")}
                    hint={t("editor.hint.excerpt", { min: ARTICLE_LIMITS.excerptIdealMin, max: ARTICLE_LIMITS.excerptIdealMax })}
                    rows={3}
                    value={values[key("excerpt")]}
                    onChange={(event) => set(key("excerpt"), event.target.value.slice(0, ARTICLE_LIMITS.excerpt))}
                    placeholder={t(lang === "vi" ? "editor.placeholder.excerpt" : "editor.placeholder.excerptEn")}
                    error={err("EXCERPT")}
                  />
                  {/* Thước độ dài mô tả: vùng xanh là khoảng Google hiển thị trọn */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                      <span
                        className="absolute inset-y-0 bg-emerald-100"
                        style={{ left: `${(ARTICLE_LIMITS.excerptIdealMin / ARTICLE_LIMITS.excerpt) * 100}%`, width: `${((ARTICLE_LIMITS.excerptIdealMax - ARTICLE_LIMITS.excerptIdealMin) / ARTICLE_LIMITS.excerpt) * 100}%` }}
                      />
                      <span className={cn("absolute inset-y-0 left-0 rounded-full", excerptLength > ARTICLE_LIMITS.excerptIdealMax ? "bg-amber-500" : "bg-[#3F3F46]")} style={{ width: `${Math.min(100, (excerptLength / ARTICLE_LIMITS.excerpt) * 100)}%` }} />
                    </span>
                    <span className="font-mono text-2xs tabular-nums text-[#A1A1AA]">{excerptLength}</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card
              title={t("editor.sections.content")}
              aside={
                <div className="flex items-center gap-2">
                  <TocHint
                    headings={headings}
                    title={t("editor.sections.toc")}
                    emptyText={t("editor.tocEmpty")}
                  />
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
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={() => insert("## ")} className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}>
                        <Heading2 size={14} aria-hidden /> {t("editor.insertHeading")}
                      </button>
                      <button type="button" onClick={() => insert("> ")} className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}>
                        <Quote size={14} aria-hidden /> {t("editor.insertQuote")}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#71717A]">
                      <span>
                        <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">## </code> {t("editor.syntax.heading")}
                      </span>
                      <span>
                        <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">&gt; </code> {t("editor.syntax.quote")}
                      </span>
                      <span>
                        <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">Enter ×2</code> {t("editor.syntax.paragraph")}
                      </span>
                    </div>
                  </div>
                  <textarea
                    ref={contentRef}
                    aria-label={t("editor.sections.content")}
                    value={values[key("content")]}
                    onChange={(event) => set(key("content"), event.target.value.slice(0, ARTICLE_LIMITS.content))}
                    placeholder={t(lang === "vi" ? "editor.placeholder.content" : "editor.placeholder.contentEn")}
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
                <article className="min-h-80 rounded-xl border border-[#E4E4E7] bg-(--bg-main) px-5 py-5 text-(--text-main) sm:px-8">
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
              <p className="mt-2 flex justify-between text-xs text-[#71717A]">
                <span>{t("editor.words", { words, minutes: readingMinutes(words) })}</span>
                {words < ARTICLE_LIMITS.minPublishWords && (
                  <span className={contentError ? "font-medium text-rose-600" : "text-amber-700"}>
                    {t("editor.minWords", { count: ARTICLE_LIMITS.minPublishWords })}
                  </span>
                )}
              </p>
            </Card>

            {existing && <ArticleCommentsCard comments={data.comments} />}
          </div>

          <aside className="grid min-w-0 items-start gap-5 md:grid-cols-2 xl:sticky xl:top-[8.5rem] xl:grid-cols-1 xl:self-start">
            <Card title={t("editor.sections.cover")}>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA]">
                {values.thumbnail ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- ảnh bìa do admin tải lên, URL tùy ý */}
                    <img src={values.thumbnail} alt="" className="size-full object-cover" />
                    <button
                      type="button"
                      onClick={() => set("thumbnail", null)}
                      aria-label={t("editor.removeCover")}
                      className="absolute right-2 top-2 grid size-7 cursor-pointer place-items-center rounded-full bg-white/90 text-[#3F3F46] shadow-2xs hover:text-[#09090B]"
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 text-sm text-[#71717A] hover:text-[#09090B]">
                    {uploading ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <ImagePlus size={20} aria-hidden />}
                    {uploading ? t("editor.uploading") : t("editor.uploadCover")}
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-[#71717A]">{t("editor.coverHint")}</p>
              {values.thumbnail && (
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "mt-2 w-full")}>
                  {uploading ? t("editor.uploading") : t("editor.replaceCover")}
                </button>
              )}

              <div className="mt-4 space-y-4 border-t border-dashed border-[#E4E4E7] pt-4">
                <ToggleRow
                  label={t("editor.field.featured")}
                  hint={t("editor.hint.featured")}
                  checked={values.isFeatured}
                  onChange={(checked) => set("isFeatured", checked)}
                />
                <ToggleRow
                  label={t("editor.field.publish")}
                  hint={t("editor.hint.publish")}
                  checked={values.isPublished}
                  onChange={(checked) => set("isPublished", checked)}
                />
              </div>
            </Card>

            <Card title={t("editor.sections.google")}>
              {/* Mô phỏng kết quả tìm kiếm — giữ kiểu chữ / màu của Google như quy chuẩn màn xem trước */}
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 font-[Arial,sans-serif]">
                <p className="truncate text-xs text-[#202124]">tiemthiencanh · /news/{values.slug || "…"}</p>
                <p className="mt-1 line-clamp-2 text-lg leading-snug text-[#1a0dab]">{values[key("title")] || t("editor.placeholder.title")}</p>
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#4d5156]">{values[key("excerpt")] || t("editor.googleEmpty")}</p>
              </div>
            </Card>

            {existing && (
              <ArticleFeedbackSummaryCard
                likeCount={existing.likeCount}
                dislikeCount={existing.dislikeCount}
                ratingSum={existing.ratingSum}
                ratingCount={existing.ratingCount}
                commentCount={existing.commentCount}
                className="md:col-span-2 xl:col-span-1"
              />
            )}
          </aside>
        </div>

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

      {pendingSave && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !save.isPending && setPendingSave(null)}
          icon={Save}
          title={
            pendingSave.next.isPublished && !pendingSave.wasPublished
              ? t("editor.saveDialog.publishTitle")
              : !pendingSave.next.isPublished && pendingSave.wasPublished
                ? t("editor.saveDialog.unpublishTitle")
                : t("editor.saveDialog.title")
          }
          description={pendingSave.next.title}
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
          <p className="text-sm text-[#3F3F46]">
            {pendingSave.next.isPublished && !pendingSave.wasPublished
              ? t("editor.saveDialog.publishBody")
              : !pendingSave.next.isPublished && pendingSave.wasPublished
                ? t("editor.saveDialog.unpublishBody")
                : t("editor.saveDialog.body")}
          </p>
        </AdminDialog>
      )}
    </form>
  );
}
