"use client";

import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { useMutation } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  ImagePlus,
  ListTree,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import { toSlug } from "@/features/admin/modules/products";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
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
  AdminTooltip,
  type AdminContentLang,
  type AdminLanguageMenuProps,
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
import { ArticleCommentsCard } from "../comments/ArticleCommentsCard";
import { ArticleSeoPreviewDialog } from "../dialog/ArticleSeoPreviewDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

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
    <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5", className)}>
      <header className={cn("mb-3 flex flex-wrap items-center justify-between gap-3", description && "border-b border-[#F4F4F5] pb-3")}>
        <div>
          <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-[#71717A]">{description}</p>}
        </div>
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
 * - Cột chính: nội dung, bình luận và đánh giá, ảnh bìa.
 * - Cột phải: thông tin bài viết, xem trước SEO và tùy chọn đăng bài.
 */
export function ArticleEditor({ data }: { data: ArticleEditorData }) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();
  const existing = data.article;
  const fileRef = useRef<HTMLInputElement>(null);
  const slugInputRef = useRef<HTMLInputElement>(null);

  const [prevCategories, setPrevCategories] = useState(data.articleCategories);
  const [articleCategories, setArticleCategories] = useState<AdminArticleCategory[]>(data.articleCategories);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [seoPreviewOpen, setSeoPreviewOpen] = useState(false);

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
  const [slugMode, setSlugMode] = useState<"auto" | "manual" | "locked">(existing ? "locked" : "auto");
  const [uploading, setUploading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [triedPublish, setTriedPublish] = useState(false);
  const [pendingSave, setPendingSave] = useState<{ next: ArticleFormValues; wasPublished: boolean } | null>(null);
  const [confirmRevertOpen, setConfirmRevertOpen] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const set = <K extends keyof ArticleFormValues>(key: K, value: ArticleFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const titleField = infoLang === "vi" ? "title" : "titleEn";
  const excerptField = infoLang === "vi" ? "excerpt" : "excerptEn";
  const bodyField = bodyLang === "vi" ? "content" : "contentEn";

  const issues = articleIssues(values, data.takenSlugs);
  const publishNotices: AdminNotice[] = issues.map((issue) => ({
    tone: ARTICLE_ISSUE_LEVEL[issue] === "block" ? "warn" : "info",
    text: t(`issue.${issue}`, { min: ARTICLE_LIMITS.minPublishWords }),
  }));
  const words = countWords(values[bodyField]);
  const blocks = parseContent(values[bodyField]);
  const headings = blocks.filter((block) => block.type === "heading").map((block) => block.text);
  const editingSlug = slugMode === "manual";
  const slugModeLabel = t(editingSlug ? "editor.useAutoSlug" : "editor.editSlug");

  const setTitle = (next: string) => {
    const title = next.slice(0, ARTICLE_LIMITS.title);
    set(titleField, title);
    if (infoLang === "vi" && slugMode === "auto") set("slug", toSlug(title).slice(0, ARTICLE_LIMITS.slug).replace(/-+$/, ""));
  };

  const toggleSlugMode = () => {
    if (editingSlug) {
      setSlugMode("auto");
      set("slug", toSlug(values.title).slice(0, ARTICLE_LIMITS.slug).replace(/-+$/, ""));
      return;
    }
    setSlugMode("manual");
    requestAnimationFrame(() => slugInputRef.current?.focus());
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
      setSlugMode("locked");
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
      if (nextIssues.includes("TITLE")) setInfoLang("vi");
      return notify.error(nextIssues.includes("SLUG_TAKEN") ? "ARTICLE_SLUG_TAKEN" : "ARTICLE_SAVE_INVALID");
    }
    if (next.isPublished && nextBlocking.length) {
      if (nextBlocking.includes("EXCERPT")) setInfoLang("vi");
      if (nextBlocking.includes("CONTENT_SHORT")) setBodyLang("vi");
      return notify.error("ARTICLE_PUBLISH_INCOMPLETE");
    }
    setPendingSave({ next, wasPublished: saved.isPublished });
  };

  const revert = () => {
    setValues(saved);
    setShowErrors(false);
    setTriedPublish(false);
    setSlugMode(existing ? "locked" : "auto");
    setConfirmRevertOpen(false);
  };

  const copySlug = async () => {
    if (!values.slug) return;
    const path = `/news/${values.slug}`;
    try {
      await navigator.clipboard.writeText(path);
      setCopiedSlug(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSlug(false), 1500);
      notify.success(t("editor.slugCopied"));
    } catch {
      notify.error("COPY_FAILED");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    submit();
  };

  const err = (issue: "TITLE" | "SLUG" | "SLUG_TAKEN" | "EXCERPT") =>
    showErrors && issues.includes(issue) && (issue !== "EXCERPT" || triedPublish) ? t(`issue.${issue}`) : undefined;
  const contentError = showErrors && triedPublish && bodyLang === "vi" && issues.includes("CONTENT_SHORT");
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

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={dirty}
        backHref="/admin/cms"
        backLabel={t("editor.back")}
        title={values.title || t("editor.newTitle")}
        titleClassName="max-w-2xl"
        badge={
          <span className="text-sm">
            <AdminStatusText tone={dirty ? "warning" : saved.isPublished ? "success" : "neutral"}>
              {dirty ? t("editor.editing") : saved.isPublished ? t("articles.published") : t("articles.draft")}
            </AdminStatusText>
          </span>
        }
        // subtitle={dirty ? <span className="text-amber-700">{t("unsaved")}</span> : !existing && t("editor.newSubtitle")}
        actions={
          <>
            {publishNotices.length > 0 && (
              <AdminNoticeHint
                notices={publishNotices}
                title={t("editor.sections.check")}
                emptyText={t("check.allGood")}
                ariaLabel={t("editor.sections.check")}
                className="m-0 size-9"
              />
            )}
            {dirty && (
              <button
                type="button"
                disabled={save.isPending}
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
            <button type="submit" disabled={save.isPending || !dirty} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {save.isPending ? t("saving") : t("editor.saveChanges")}
            </button>
          </>
        }
      />

      <div className="space-y-6">
        <div className="min-w-0 space-y-6">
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

                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                  <AdminTextField
                    ref={slugInputRef}
                    required
                    disabled={!editingSlug || save.isPending}
                    label={t("editor.field.slug")}
                    hint={saved.isPublished ? t("editor.hint.slugPublished") : t("editor.hint.slug")}
                    value={values.slug}
                    onValueChange={(next) => {
                      set("slug", next.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, ARTICLE_LIMITS.slug));
                    }}
                    placeholder={t(editingSlug ? "editor.placeholder.slug" : "editor.placeholder.slugAuto")}
                    prefix={<span className="font-mono text-xs text-[#A1A1AA]">/news/</span>}
                    error={err("SLUG") ?? err("SLUG_TAKEN")}
                    fieldClassName={!editingSlug ? "cursor-default bg-[#FAFAFA] opacity-100" : undefined}
                    inputClassName="font-mono text-sm disabled:cursor-default disabled:text-[#71717A]"
                    suffix={
                      <AdminTooltip content={slugModeLabel}>
                        <button
                          type="button"
                          disabled={save.isPending}
                          onClick={toggleSlugMode}
                          aria-label={slugModeLabel}
                          className="grid size-7 cursor-pointer place-items-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                        >
                          {editingSlug ? <RotateCcw size={14} aria-hidden /> : <Pencil size={14} aria-hidden />}
                        </button>
                      </AdminTooltip>
                    }
                  />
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
                        style={{ left: `${(ARTICLE_LIMITS.excerptIdealMin / ARTICLE_LIMITS.excerpt) * 100}%`, width: `${((ARTICLE_LIMITS.excerptIdealMax - ARTICLE_LIMITS.excerptIdealMin) / ARTICLE_LIMITS.excerpt) * 100}%` }}
                      />
                      <span className={cn("absolute inset-y-0 left-0 rounded-full", excerptLength > ARTICLE_LIMITS.excerptIdealMax ? "bg-amber-500" : "bg-[#3F3F46]")} style={{ width: `${Math.min(100, (excerptLength / ARTICLE_LIMITS.excerpt) * 100)}%` }} />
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
                      <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">## </code> {t("editor.syntax.heading")}
                    </span>
                    <span>
                      <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">&gt; </code> {t("editor.syntax.quote")}
                    </span>
                    <span>
                      <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#09090B]">Enter ×2</code> {t("editor.syntax.paragraph")}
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
                    <TocHint
                      headings={headings}
                      title={t("editor.sections.toc")}
                      emptyText={t("editor.tocEmpty")}
                    />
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

            {existing && <ArticleCommentsCard comments={data.comments} feedback={existing} />}
          </div>

          <AdminRightRailSlot>
            <aside className="w-full min-w-0 space-y-6">
            <Card title={t("editor.sections.details")}>
              <dl className="text-xs">
                <div className="flex items-start justify-between gap-3 py-2.5">
                  <dt className="shrink-0 text-[#71717A]">{t("articles.column.author")}</dt>
                  <dd className="wrap-anywhere text-right font-medium text-[#09090B]">{existing?.authorName ?? "—"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3 py-2.5">
                  <dt className="shrink-0 text-[#71717A]">{t("editor.updatedAt")}</dt>
                  <dd className="text-right text-[#09090B]">
                    {existing ? <time dateTime={existing.updatedAt}>{updatedAtLabel}</time> : "—"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 py-2.5">
                  <dt className="shrink-0 text-[#71717A]">{t("editor.field.slug")}</dt>
                  <dd className="min-w-0 text-right font-mono text-2xs text-[#09090B]">
                    {values.slug ? (
                      <AdminTooltip content={copiedSlug ? t("editor.slugCopied") : t("editor.copySlug")}>
                        <button
                          type="button"
                          onClick={copySlug}
                          className="group inline-flex max-w-full cursor-pointer items-center justify-end gap-1.5 rounded px-1 py-0.5 text-right transition-colors hover:bg-[#F4F4F5]"
                        >
                          <span className="wrap-anywhere">{`/news/${values.slug}`}</span>
                          {copiedSlug ? (
                            <Check size={12} className="shrink-0 text-emerald-600" aria-hidden />
                          ) : (
                            <Copy size={12} className="shrink-0 text-[#A1A1AA] group-hover:text-[#09090B]" aria-hidden />
                          )}
                        </button>
                      </AdminTooltip>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>

              <div className="space-y-4 border-t border-[#F4F4F5] pt-2.5">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setSeoPreviewOpen(true)}
                  className="group -mx-1.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52525B]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] shadow-2xs">
                    <Search size={16} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#09090B]">{t("editor.sections.google")}</span>
                    <span className="block text-2xs text-[#71717A]">{t("editor.googleHint")}</span>
                  </span>
                  <ChevronRight size={15} className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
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

            <Card title={t("editor.sections.cover")}>
              <div className="max-w-xl">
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
                        <X size={14} aria-hidden />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 text-sm text-[#71717A] hover:text-[#09090B]"
                    >
                      {uploading ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <ImagePlus size={20} aria-hidden />}
                      {uploading ? t("editor.uploading") : t("editor.uploadCover")}
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#71717A]">{t("editor.coverHint")}</p>
                {values.thumbnail && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "mt-2 w-full")}
                  >
                    {uploading ? t("editor.uploading") : t("editor.replaceCover")}
                  </button>
                )}
              </div>
            </Card>
            </aside>
          </AdminRightRailSlot>
        </div>

      {seoPreviewOpen && (
        <ArticleSeoPreviewDialog
          onOpenChange={setSeoPreviewOpen}
          languageSelector={languageSelector(seoLang, setSeoLang, missingEnglishInfo)}
          title={seoLang === "vi" ? values.title : values.titleEn}
          excerpt={seoLang === "vi" ? values.excerpt : values.excerptEn}
          slug={values.slug}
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
              <button
                type="button"
                onClick={revert}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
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
