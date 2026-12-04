"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { toSlug } from "@/features/admin/modules/products";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createArticleAction } from "../../actions/cms.actions";
import { type AdminArticleCategory } from "../../types/cms.types";
import { ARTICLE_LIMITS, ARTICLE_SLUG_REGEX } from "../../utils/cmsRules";
import { CreateArticleCategoryDialog } from "./CreateArticleCategoryDialog";

/** Dialog tạo nhanh bài viết mới (tiêu đề, đường dẫn, chuyên mục, mô tả ngắn) rồi chuyển vào màn soạn chi tiết */
export function CreateArticleDialog({
  open,
  onOpenChange,
  takenSlugs,
  categories,
  onCategoryCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  takenSlugs: readonly string[];
  categories: AdminArticleCategory[];
  onCategoryCreated: (category: AdminArticleCategory) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();

  const [prevOpen, setPrevOpen] = useState(open);
  const [title, setTitle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [excerptEn, setExcerptEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [showErrors, setShowErrors] = useState(false);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setTitle("");
      setTitleEn("");
      setSlug("");
      setSlugTouched(false);
      setCategory("");
      setExcerpt("");
      setExcerptEn("");
      setLang("vi");
      setShowErrors(false);
    }
  }

  const effectiveSlug = (slugTouched ? slug : toSlug(title)).slice(0, ARTICLE_LIMITS.slug);
  const slugInvalid = !ARTICLE_SLUG_REGEX.test(effectiveSlug);
  const slugTaken = Boolean(effectiveSlug) && takenSlugs.includes(effectiveSlug);
  const isVietnamese = lang === "vi";
  const activeTitle = isVietnamese ? title : titleEn;

  const create = useMutation({
    mutationFn: () =>
      createArticleAction({
        title: title.trim(),
        titleEn: titleEn.trim(),
        slug: effectiveSlug,
        category,
        excerpt: excerpt.trim(),
        excerptEn: excerptEn.trim(),
        content: "",
        contentEn: "",
        thumbnail: null,
        isPublished: false,
        isFeatured: false,
      }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_CREATE_FAILED");
      notify.success(t("toast.articleCreated"));
      onOpenChange(false);
      router.push(`/admin/cms/articles/${res.data.id}`);
    },
    onError: () => notify.error("ARTICLE_CREATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!title.trim()) {
      setLang("vi");
      return notify.error("ARTICLE_SAVE_INVALID");
    }
    if (slugInvalid) return notify.error("ARTICLE_SAVE_INVALID");
    if (slugTaken) return notify.error("ARTICLE_SLUG_TAKEN");
    create.mutate();
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && create.isPending) return;
          onOpenChange(next);
        }}
        size="lg"
        title={t("createArticle.title")}
        description={t("createArticle.description")}
        onSubmit={handleSubmit}
        footer={
          <>
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => onOpenChange(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button type="submit" disabled={create.isPending} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {create.isPending ? t("saving") : t("createArticle.submit")}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <AdminTextField
            autoFocus
            clearable
            required={isVietnamese}
            label={t("editor.field.title")}
            value={activeTitle}
            onValueChange={isVietnamese ? setTitle : setTitleEn}
            maxLength={ARTICLE_LIMITS.title}
            placeholder={t(isVietnamese ? "editor.placeholder.title" : "editor.placeholder.titleEn")}
            error={isVietnamese && showErrors && !title.trim() ? t("issue.TITLE") : undefined}
            suffix={<span className="font-mono text-2xs text-[#A1A1AA]">{activeTitle.length}/{ARTICLE_LIMITS.title}</span>}
            languageSelector={{ value: lang, languages: ADMIN_CONTENT_LANGS, label: t("lang"), onChange: setLang }}
          />
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <AdminTextField
              required
              label={t("editor.field.slug")}
              hint={t("editor.hint.slug")}
              value={effectiveSlug}
              onValueChange={(next) => {
                setSlugTouched(true);
                setSlug(next.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, ARTICLE_LIMITS.slug));
              }}
              prefix={<span className="font-mono text-xs text-[#A1A1AA]">/news/</span>}
              error={
                showErrors
                  ? slugInvalid
                    ? t("issue.SLUG")
                    : slugTaken
                      ? t("issue.SLUG_TAKEN")
                      : undefined
                  : slugTaken
                    ? t("issue.SLUG_TAKEN")
                    : undefined
              }
              inputClassName="font-mono text-sm"
              suffix={
                <AdminTooltip content={t("editor.slugFromTitle")}>
                  <button
                    type="button"
                    onClick={() => {
                      setSlugTouched(true);
                      setSlug(toSlug(title).slice(0, ARTICLE_LIMITS.slug));
                    }}
                    aria-label={t("editor.slugFromTitle")}
                    className="grid size-7 cursor-pointer place-items-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  >
                    <Sparkles size={14} />
                  </button>
                </AdminTooltip>
              }
            />
            <AdminField label={t("editor.field.category")}>
              <AdminFilterSelect
                value={category}
                onChange={setCategory}
                options={[
                  { value: "", label: t("filter.noCategory") },
                  ...categories.filter((item) => item.isActive).map((item) => ({
                    value: item.code,
                    label: locale === "en" && item.nameEn ? item.nameEn : item.name,
                  })),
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
          <AdminTextArea
            label={t("editor.field.excerpt")}
            hint={t("editor.hint.excerpt", { min: ARTICLE_LIMITS.excerptIdealMin, max: ARTICLE_LIMITS.excerptIdealMax })}
            rows={3}
            value={isVietnamese ? excerpt : excerptEn}
            onChange={(event) => (isVietnamese ? setExcerpt : setExcerptEn)(event.target.value.slice(0, ARTICLE_LIMITS.excerpt))}
            placeholder={t(isVietnamese ? "editor.placeholder.excerpt" : "editor.placeholder.excerptEn")}
          />
        </div>
      </AdminDialog>

      <CreateArticleCategoryDialog
        open={addCategoryOpen}
        onOpenChange={setAddCategoryOpen}
        existingCodes={categories.map((item) => item.code)}
        onCreated={(created) => {
          onCategoryCreated(created);
          setCategory(created.code);
          router.refresh();
        }}
      />
    </>
  );
}
