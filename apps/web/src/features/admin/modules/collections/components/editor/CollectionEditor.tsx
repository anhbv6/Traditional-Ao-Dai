"use client";

import { useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { ChevronRight, PackagePlus, Search, SlidersHorizontal, Star, Undo2, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDateRangePicker,
  AdminDetailHeader,
  AdminDeviceSwitch,
  AdminField,
  AdminImageGallery,
  AdminImageSlot,
  AdminMediaGroup,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
  type AdminMediaDevice,
} from "@/features/admin/core/ui";
import { saveCollectionAction } from "../../actions/collections.actions";
import {
  COLLECTION_TEXT_LIMITS,
  saveCollectionSchema,
  type SaveCollectionValues,
} from "../../schemas/collections.schemas";
import {
  type AdminCollectionDetail,
  type AdminCollectionItem,
  type AdminCollectionProduct,
  type CollectionColorAttribute,
  type CollectionPickerProduct,
  type CollectionStatus,
} from "../../types/collections.types";
import { daysUntil, MAX_GALLERY_IMAGES, toDateInputValue } from "../../utils/collectionLifecycle";
import { compressCollectionImage } from "../../utils/collectionImage";
import { CollectionStatusBadge } from "../shared/CollectionStatusBadge";
import { type CollectionAdvancedDraft } from "../dialog/CollectionAdvancedDialog";
import { CollectionAccentColorField } from "./CollectionAccentColorField";
import { CollectionLifecyclePanel } from "./CollectionLifecyclePanel";
import { CollectionNoticeHint, type CollectionNotice } from "./CollectionNoticeHint";
import { CollectionProgressDock } from "./CollectionProgressDock";

const CollectionSeoDialog = dynamic(() => import("../dialog/CollectionSeoDialog").then((m) => m.CollectionSeoDialog));
const CollectionAdvancedDialog = dynamic(() =>
  import("../dialog/CollectionAdvancedDialog").then((m) => m.CollectionAdvancedDialog)
);
const CollectionProductsDialog = dynamic(() =>
  import("../dialog/CollectionProductsDialog").then((m) => m.CollectionProductsDialog)
);
const ChangeCollectionStatusDialog = dynamic(() =>
  import("../dialog/ChangeCollectionStatusDialog").then((m) => m.ChangeCollectionStatusDialog)
);

interface CollectionEditorProps {
  collection: AdminCollectionDetail;
  products: CollectionPickerProduct[];
  /** Số bộ sưu tập khác đang chiếm chỗ trên trang chủ */
  homepageUsedByOthers: number;
  /** Bảng màu dùng chung từ module Thuộc tính (nhóm COLOR) */
  colorAttributes: CollectionColorAttribute[];
}

function toFormValues(c: AdminCollectionDetail): SaveCollectionValues {
  return {
    collectionId: c.id,
    name: c.name,
    nameEn: c.nameEn ?? "",
    tagline: c.tagline ?? "",
    taglineEn: c.taglineEn ?? "",
    season: c.season ?? "",
    seasonEn: c.seasonEn ?? "",
    description: c.description ?? "",
    descriptionEn: c.descriptionEn ?? "",
    story: c.story ?? "",
    storyEn: c.storyEn ?? "",
    coverImage: c.coverImage ?? "",
    coverImageMobile: c.coverImageMobile ?? "",
    bannerImage: c.bannerImage ?? "",
    bannerImageMobile: c.bannerImageMobile ?? "",
    autoPushOosToBottom: c.autoPushOosToBottom,
    gallery: c.gallery,
    accentColor: c.accentColor ?? "",
    launchAt: toDateInputValue(c.launchAt),
    endAt: toDateInputValue(c.endAt),
    showOnHomepage: c.showOnHomepage,
    homepageOrder: c.homepageOrder,
    showInLookbook: c.showInLookbook,
    seoTitle: c.seoTitle ?? "",
    seoTitleEn: c.seoTitleEn ?? "",
    seoDescription: c.seoDescription ?? "",
    seoDescriptionEn: c.seoDescriptionEn ?? "",
    products: c.products,
  };
}

/** Ngôn ngữ nội dung soạn trong thẻ "Thông tin chung" */
type ContentLang = AdminContentLang;

/** Tên trường form theo ngôn ngữ — cột gốc tiếng Việt, cột `En` cho tiếng Anh (AGENTS.md §9) */
const LANG_FIELDS = {
  vi: { name: "name", season: "season", tagline: "tagline", description: "description", story: "story" },
  en: { name: "nameEn", season: "seasonEn", tagline: "taglineEn", description: "descriptionEn", story: "storyEn" },
} as const satisfies Record<ContentLang, Record<string, keyof SaveCollectionValues>>;

function Section({
  title,
  description,
  children,
  aside,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    // @container: phần đầu thẻ co giãn theo độ rộng thẻ (cột chính hẹp lại ở iPad / khi mở panel bên phải)
    <section className={cn(ADMIN_CARD_CLASS, "@container divide-y divide-dashed divide-[#E4E4E7]")}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-[12rem] flex-1">
          <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>}
        </div>
        {aside}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Nút hành động mở dialog đặt dưới Tiến trình ở cột phải (cùng kiểu AdminAdvancedAction) */
function RailActionRow({
  icon: Icon,
  label,
  description,
  tone = "default",
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  description?: string;
  tone?: "default" | "error";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left outline-none transition-colors hover:bg-[#F4F4F5] focus-visible:bg-[#F4F4F5]"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors group-hover:border-[#D4D4D8] group-hover:text-[#09090B]">
        <Icon size={15} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-[#09090B]">{label}</span>
        {description && (
          <span className={cn("block truncate text-xs", tone === "error" ? "text-rose-700" : "text-[#71717A]")}>
            {description}
          </span>
        )}
      </span>
      <ChevronRight
        size={16}
        aria-hidden
        className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
      />
    </button>
  );
}

/** Trình soạn bộ sưu tập: nội dung & hình ảnh bên trái, vòng đời + thao tác nhanh (sản phẩm, SEO, tùy chọn nâng cao) ở cột phải */
export function CollectionEditor({
  collection: initial,
  products,
  homepageUsedByOthers,
  colorAttributes,
}: CollectionEditorProps) {
  const t = useTranslations("AdminPage.collections");
  const tLang = useTranslations("AdminPage.langSuffix");
  const notify = useNotify();
  const [saved, setSaved] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingSeo, setIsSavingSeo] = useState(false);
  const [isSavingAdvanced, setIsSavingAdvanced] = useState(false);
  const [isSavingProducts, setIsSavingProducts] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [isSeoOpen, setIsSeoOpen] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<CollectionStatus | null>(null);

  const form = useForm<SaveCollectionValues>({
    resolver: zodResolver(saveCollectionSchema),
    defaultValues: toFormValues(initial),
  });
  const { errors, isDirty } = form.formState;
  const values = useWatch({ control: form.control }) as SaveCollectionValues;
  const locale = useLocale();
  const [contentLang, setContentLang] = useState<ContentLang>(locale === "en" ? "en" : "vi");
  const [mediaDevice, setMediaDevice] = useState<AdminMediaDevice>("desktop");
  const isEnglish = contentLang === "en";
  const mobileCustomCount = Number(Boolean(values.coverImageMobile)) + Number(Boolean(values.bannerImageMobile));
  const langFields = LANG_FIELDS[contentLang];
  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const err = (key?: string) => (key ? notify.translateError(key) : undefined);

  // Nhắc việc: gom toàn bộ điều kiện thiếu / lưu ý vào icon ⓘ góc thẻ Tiến trình (không lặp dưới nút)
  const selected = values.products.flatMap((item) => productsById.get(item.productId) ?? []);
  const sellingCount = selected.filter((p) => p.isActive).length;
  const hidden = selected.filter((p) => !p.isActive);
  const notReady = hidden.filter((p) => !p.isReady);
  const sellableCount = selected.filter((p) => p.isActive || p.isReady).length;
  const outOfStock = selected.filter((p) => p.totalStock <= 0);
  const shared = selected.filter((p) => p.collections.some((c) => c.id !== saved.id));
  const sellingBeforeLaunch = selected.filter(
    (p) => p.isActive && !p.collections.some((c) => c.id !== saved.id && c.status === "ACTIVE")
  );

  const warnings: CollectionNotice[] = [];
  if (values.products.length === 0) warnings.push({ tone: "info", text: t("warnings.noProducts") });
  else if (saved.status !== "ACTIVE" && sellableCount === 0)
    warnings.push({ tone: "warn", text: notify.translateError("COLLECTION_NO_SELLABLE_PRODUCTS") });
  if (!values.coverImage) warnings.push({ tone: "info", text: t("warnings.noCover") });
  if (!values.coverImageMobile) warnings.push({ tone: "info", text: t("warnings.noCoverMobile") });
  if ((saved.status === "DRAFT" || saved.status === "COMING_SOON") && !values.launchAt)
    warnings.push({ tone: "info", text: t("warnings.noLaunchAt") });
  if (saved.status === "DRAFT" && values.launchAt && daysUntil(values.launchAt) <= 0)
    warnings.push({ tone: "info", text: notify.translateError("COLLECTION_LAUNCH_DATE_MUST_BE_FUTURE") });
  if (saved.status !== "ACTIVE" && values.endAt && daysUntil(values.endAt) < 0)
    warnings.push({ tone: "warn", text: notify.translateError("COLLECTION_END_DATE_PASSED") });
  if (saved.status === "ACTIVE" && hidden.length > 0)
    warnings.push({ tone: "warn", text: t("warnings.hiddenInActive", { count: hidden.length }) });
  if (saved.status !== "ACTIVE" && notReady.length > 0)
    warnings.push({ tone: "info", text: t("warnings.notReady", { count: notReady.length }) });
  if (saved.status === "COMING_SOON" && sellingBeforeLaunch.length > 0)
    warnings.push({ tone: "warn", text: t("warnings.sellingBeforeLaunch", { count: sellingBeforeLaunch.length }) });
  if (outOfStock.length > 0)
    warnings.push({
      tone: values.autoPushOosToBottom ? "info" : "warn",
      text: values.autoPushOosToBottom
        ? t("warnings.oosPushed", { count: outOfStock.length })
        : t("warnings.oosKept", { count: outOfStock.length }),
    });
  if (shared.length > 0) warnings.push({ tone: "info", text: t("warnings.shared", { count: shared.length }) });
  if (saved.status === "COMING_SOON" && saved.launchAt && daysUntil(saved.launchAt) <= 0)
    warnings.push({ tone: "warn", text: t("warnings.launchReached") });
  if (saved.status === "ACTIVE" && saved.endAt && daysUntil(saved.endAt) < 0)
    warnings.push({ tone: "warn", text: t("warnings.endPassed") });
  if (saved.status === "DRAFT" && values.showOnHomepage)
    warnings.push({ tone: "info", text: t("warnings.homepageDraft") });

  const homepageBadge =
    saved.showOnHomepage && saved.status !== "ARCHIVED" ? (
      <p className="flex items-center gap-1.5 px-1 text-xs text-[#71717A]">
        <Star size={13} className="fill-[#18181B] text-[#18181B]" aria-hidden /> {t("homepageBadge")}
      </p>
    ) : null;

  const langHasError = (lang: ContentLang, source: FieldErrors<SaveCollectionValues> = errors) =>
    Object.values(LANG_FIELDS[lang]).some((name) => source[name]);
  const seoError = Boolean(
    errors.seoTitle || errors.seoTitleEn || errors.seoDescription || errors.seoDescriptionEn
  );
  const advancedActiveCount =
    Number(saved.showOnHomepage && saved.status !== "ARCHIVED") +
    Number(saved.showInLookbook) +
    Number(saved.autoPushOosToBottom);

  const onInvalid = (invalid: FieldErrors<SaveCollectionValues>) => {
    if (invalid.seoTitle || invalid.seoTitleEn || invalid.seoDescription || invalid.seoDescriptionEn) {
      setIsSeoOpen(true);
    } else if (invalid.products) {
      setIsProductsOpen(true);
    } else if (!langHasError(contentLang, invalid)) {
      const other: ContentLang = contentLang === "vi" ? "en" : "vi";
      if (langHasError(other, invalid)) setContentLang(other);
    }
    const firstMessage = Object.values(invalid).find(
      (fieldError): fieldError is { message: string } => typeof fieldError?.message === "string"
    )?.message;
    notify.error(firstMessage, "VALIDATION_ERROR");
  };

  const onSubmit = async (data: SaveCollectionValues) => {
    setIsSaving(true);
    try {
      const res = await saveCollectionAction(data);
      if (!res.success) {
        notify.error(res.error, "COLLECTION_UPDATE_FAILED");
        return;
      }
      const next = { ...data };
      form.reset(next);
      const selling = next.products.filter((p) => productsById.get(p.productId)?.isActive).length;
      setSaved((prev) => ({
        ...prev,
        ...next,
        slug: res.data.slug,
        nameEn: next.nameEn || null,
        tagline: next.tagline || null,
        taglineEn: next.taglineEn || null,
        season: next.season || null,
        seasonEn: next.seasonEn || null,
        description: next.description || null,
        descriptionEn: next.descriptionEn || null,
        story: next.story || null,
        storyEn: next.storyEn || null,
        coverImage: next.coverImage || null,
        coverImageMobile: next.coverImageMobile || null,
        bannerImage: next.bannerImage || null,
        bannerImageMobile: next.bannerImageMobile || null,
        accentColor: next.accentColor || null,
        launchAt: next.launchAt ? new Date(`${next.launchAt}T00:00:00+07:00`).toISOString() : null,
        endAt: next.endAt ? new Date(`${next.endAt}T00:00:00+07:00`).toISOString() : null,
        showOnHomepage: prev.status === "ARCHIVED" ? false : next.showOnHomepage,
        productCount: next.products.length,
        sellingCount: selling,
      }));
      notify.success(t("editor.saved"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSeo = async (seo: {
    seoTitle: string;
    seoTitleEn: string;
    seoDescription: string;
    seoDescriptionEn: string;
  }): Promise<boolean> => {
    setIsSavingSeo(true);
    try {
      const payload: SaveCollectionValues = { ...toFormValues(saved), ...seo };
      const res = await saveCollectionAction(payload);
      if (!res.success) {
        notify.error(res.error, "COLLECTION_UPDATE_FAILED");
        return false;
      }
      setSaved((prev) => ({
        ...prev,
        seoTitle: seo.seoTitle || null,
        seoTitleEn: seo.seoTitleEn || null,
        seoDescription: seo.seoDescription || null,
        seoDescriptionEn: seo.seoDescriptionEn || null,
      }));
      if (isDirty) {
        form.setValue("seoTitle", seo.seoTitle, { shouldDirty: false });
        form.setValue("seoTitleEn", seo.seoTitleEn, { shouldDirty: false });
        form.setValue("seoDescription", seo.seoDescription, { shouldDirty: false });
        form.setValue("seoDescriptionEn", seo.seoDescriptionEn, { shouldDirty: false });
      } else {
        form.reset({ ...form.getValues(), ...seo });
      }
      notify.success(t("editor.saved"));
      return true;
    } finally {
      setIsSavingSeo(false);
    }
  };

  const handleSaveAdvanced = async (advanced: CollectionAdvancedDraft): Promise<boolean> => {
    setIsSavingAdvanced(true);
    try {
      const payload: SaveCollectionValues = { ...toFormValues(saved), ...advanced };
      const res = await saveCollectionAction(payload);
      if (!res.success) {
        notify.error(res.error, "COLLECTION_UPDATE_FAILED");
        return false;
      }
      const effectiveHomepage = saved.status === "ARCHIVED" ? false : advanced.showOnHomepage;
      const synced = { ...advanced, showOnHomepage: effectiveHomepage };
      setSaved((prev) => ({ ...prev, ...synced }));
      if (isDirty) {
        form.setValue("showOnHomepage", synced.showOnHomepage, { shouldDirty: false });
        form.setValue("homepageOrder", synced.homepageOrder, { shouldDirty: false });
        form.setValue("showInLookbook", synced.showInLookbook, { shouldDirty: false });
        form.setValue("autoPushOosToBottom", synced.autoPushOosToBottom, { shouldDirty: false });
      } else {
        form.reset({ ...form.getValues(), ...synced });
      }
      notify.success(t("editor.saved"));
      return true;
    } finally {
      setIsSavingAdvanced(false);
    }
  };

  const handleSaveProducts = async (nextProducts: AdminCollectionProduct[]): Promise<boolean> => {
    setIsSavingProducts(true);
    try {
      const payload: SaveCollectionValues = { ...toFormValues(saved), products: nextProducts };
      const res = await saveCollectionAction(payload);
      if (!res.success) {
        notify.error(res.error, "COLLECTION_UPDATE_FAILED");
        return false;
      }
      const selling = nextProducts.filter((p) => productsById.get(p.productId)?.isActive).length;
      setSaved((prev) => ({
        ...prev,
        products: nextProducts,
        productCount: nextProducts.length,
        sellingCount: selling,
      }));
      if (isDirty) {
        form.setValue("products", nextProducts, { shouldDirty: false });
      } else {
        form.reset({ ...form.getValues(), products: nextProducts });
      }
      notify.success(t("editor.saved"));
      return true;
    } finally {
      setIsSavingProducts(false);
    }
  };

  const handleStatusChanged = (item: AdminCollectionItem) => {
    setSaved((prev) => ({ ...prev, ...item }));
    const nextLaunchAt = toDateInputValue(item.launchAt);
    if (isDirty) {
      form.setValue("showOnHomepage", item.showOnHomepage, { shouldDirty: false });
      form.setValue("launchAt", nextLaunchAt, { shouldDirty: false });
    } else {
      form.reset({ ...form.getValues(), showOnHomepage: item.showOnHomepage, launchAt: nextLaunchAt });
    }
  };

  /** 3 nút mở dialog nằm ngay dưới Tiến trình — dùng chung cho cột phải (PC) và nút nổi Tiến trình (iPad / mobile) */
  const renderRailActions = (beforeOpen?: () => void) => (
    <div className="mt-4 divide-y divide-dashed divide-[#E4E4E7] border-t border-dashed border-[#E4E4E7] pt-2">
      <div className="py-1">
        <RailActionRow
          icon={PackagePlus}
          label={t("productsDialog.open")}
          description={
            values.products.length === 0
              ? t("productsDialog.empty")
              : t("productSummary", { count: values.products.length, selling: sellingCount })
          }
          tone={errors.products ? "error" : "default"}
          onClick={() => {
            beforeOpen?.();
            setIsProductsOpen(true);
          }}
        />
      </div>
      <div className="py-1">
        <RailActionRow
          icon={Search}
          label={t("seoDialog.open")}
          description={
            seoError
              ? t("seoDialog.hasError")
              : values.seoTitle || values.seoDescription || values.seoTitleEn || values.seoDescriptionEn
                ? t("seoDialog.customized")
                : t("seoDialog.auto")
          }
          tone={seoError ? "error" : "default"}
          onClick={() => {
            beforeOpen?.();
            setIsSeoOpen(true);
          }}
        />
      </div>
      <div className="pt-1">
        <RailActionRow
          icon={SlidersHorizontal}
          label={t("advancedDialog.open")}
          description={
            advancedActiveCount > 0
              ? t("advancedDialog.activeSummary", { count: advancedActiveCount })
              : t("advancedDialog.noneActive")
          }
          onClick={() => {
            beforeOpen?.();
            setIsAdvancedOpen(true);
          }}
        />
      </div>
    </div>
  );

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={isDirty}
        backHref="/admin/catalog/collections"
        backLabel={t("editor.back")}
        title={values.name || t("editor.untitled")}
        badge={<CollectionStatusBadge status={saved.status} />}
        actions={
          <>
            {isDirty && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button type="submit" disabled={!isDirty || isSaving} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? t("processing") : t("editor.save")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          <Section title={t("editor.sections.info")} description={t("editor.sections.infoHint")}>
            <div key={contentLang} role="tabpanel" className="grid gap-4 sm:grid-cols-2">
              {/* Hàng 1: Tên bộ sưu tập (tích hợp chọn ngôn ngữ VI / EN trong ô) + Nhãn mùa */}
              <AdminTextField
                {...form.register(langFields.name)}
                required={!isEnglish}
                label={`${t("field.name")} ${tLang(contentLang)}`}
                maxLength={COLLECTION_TEXT_LIMITS.name}
                error={err(errors[langFields.name]?.message)}
                shakeKey={form.formState.submitCount}
                placeholder={t(`field.placeholders.${contentLang}.name`)}
                languageSelector={{
                  value: contentLang,
                  languages: ADMIN_CONTENT_LANGS,
                  label: t("editor.langTabs.label"),
                  onChange: setContentLang,
                  missing: !values.nameEn?.trim()
                    ? { languages: ["en"], label: t("editor.langTabs.untranslated") }
                    : undefined,
                }}
              />
              <AdminTextField
                {...form.register(langFields.season)}
                label={`${t("field.season")} ${tLang(contentLang)}`}
                hint={t("field.seasonHint")}
                maxLength={COLLECTION_TEXT_LIMITS.season}
                error={err(errors[langFields.season]?.message)}
                placeholder={t(`field.placeholders.${contentLang}.season`)}
              />

              {/* Hàng 2: Câu giới thiệu ngắn + Lịch mở bán (Range Date) */}
              <AdminTextField
                {...form.register(langFields.tagline)}
                label={`${t("field.tagline")} ${tLang(contentLang)}`}
                maxLength={COLLECTION_TEXT_LIMITS.tagline}
                error={err(errors[langFields.tagline]?.message)}
                placeholder={t(`field.placeholders.${contentLang}.tagline`)}
              />
              <AdminField
                label={t("field.scheduleRange")}
                hint={t("field.scheduleHint")}
                error={err(errors.endAt?.message)}
              >
                <AdminDateRangePicker
                  start={values.launchAt ?? ""}
                  end={values.endAt ?? ""}
                  allowOpenEnd
                  placeholder={t("field.schedulePlaceholder")}
                  invalid={Boolean(errors.endAt)}
                  className="h-10"
                  onChange={({ start, end }) => {
                    form.setValue("launchAt", start, { shouldDirty: true, shouldValidate: true });
                    form.setValue("endAt", end, { shouldDirty: true, shouldValidate: true });
                  }}
                />
              </AdminField>

              {/* Hàng 3: Mô tả + Câu chuyện chia đôi 50/50, cố định chiều cao bằng nhau */}
              <AdminTextArea
                {...form.register(langFields.description)}
                label={`${t("field.description")} ${tLang(contentLang)}`}
                rows={4}
                autoResize={false}
                textareaClassName="h-36 resize-none overflow-y-auto"
                maxLength={COLLECTION_TEXT_LIMITS.description}
                error={err(errors[langFields.description]?.message)}
                placeholder={t(`field.placeholders.${contentLang}.description`)}
              />
              <AdminTextArea
                {...form.register(langFields.story)}
                label={`${t("editor.sections.story")} ${tLang(contentLang)}`}
                hint={t("editor.sections.storyHint")}
                rows={4}
                autoResize={false}
                textareaClassName="h-36 resize-none overflow-y-auto"
                maxLength={COLLECTION_TEXT_LIMITS.story}
                error={err(errors[langFields.story]?.message)}
                placeholder={t(`field.placeholders.${contentLang}.story`)}
              />

              {/* Hàng 4: Màu nhấn đồng bộ với thuộc tính màu (nhóm COLOR) */}
              <div className="sm:col-span-2">
                <Controller
                  control={form.control}
                  name="accentColor"
                  render={({ field }) => (
                    <CollectionAccentColorField
                      value={field.value}
                      onChange={field.onChange}
                      colorAttributes={colorAttributes}
                    />
                  )}
                />
              </div>
            </div>
          </Section>

          <Section
            title={t("editor.sections.media")}
            description={t("editor.sections.mediaHint")}
            aside={
              <AdminDeviceSwitch
                value={mediaDevice}
                onChange={setMediaDevice}
                mobileBadgeCount={mobileCustomCount}
              />
            }
          >
            {/*
              Chuyển ngữ cảnh Máy tính / Điện thoại ngay trên đầu thẻ để ảnh bìa và banner luôn thẳng hàng cao (~235px),
              tránh bày 4 khung trống cồng kềnh cùng lúc.
            */}
            <div className="@container">
              {mediaDevice === "desktop" ? (
                <div className="grid gap-5 @lg:grid-cols-[176px_minmax(0,1fr)]">
                  <AdminMediaGroup title={t("media.cover")} ratio="3:4" className="max-w-[176px] @lg:max-w-none">
                    <Controller
                      control={form.control}
                      name="coverImage"
                      render={({ field }) => (
                        <AdminImageSlot
                          value={field.value}
                          onChange={field.onChange}
                          aspectClass="aspect-[3/4]"
                          dashedPlaceholder
                          prepareFile={compressCollectionImage}
                          placeholderText={t("media.upload")}
                          replaceText={t("media.replace")}
                          uploadingText={t("media.uploading")}
                        />
                      )}
                    />
                  </AdminMediaGroup>

                  <AdminMediaGroup title={t("media.banner")} ratio="16:7">
                    <Controller
                      control={form.control}
                      name="bannerImage"
                      render={({ field }) => (
                        <AdminImageSlot
                          value={field.value}
                          onChange={field.onChange}
                          aspectClass="aspect-[16/7]"
                          dashedPlaceholder
                          prepareFile={compressCollectionImage}
                          placeholderText={t("media.upload")}
                          replaceText={t("media.replace")}
                          uploadingText={t("media.uploading")}
                        />
                      )}
                    />
                  </AdminMediaGroup>
                </div>
              ) : (
                <div className="grid gap-5 @sm:grid-cols-[176px_188px] @xl:grid-cols-[176px_188px_minmax(0,1fr)]">
                  <AdminMediaGroup title={t("media.cover")} ratio="3:4" className="max-w-[176px] @sm:max-w-none">
                    <Controller
                      control={form.control}
                      name="coverImageMobile"
                      render={({ field }) => (
                        <AdminImageSlot
                          value={field.value}
                          onChange={field.onChange}
                          aspectClass="aspect-[3/4]"
                          dashedPlaceholder
                          fallback={values.coverImage}
                          prepareFile={compressCollectionImage}
                          placeholderText={values.coverImage ? t("media.useOwn") : t("media.upload")}
                          replaceText={t("media.replace")}
                          uploadingText={t("media.uploading")}
                        />
                      )}
                    />
                  </AdminMediaGroup>

                  <AdminMediaGroup title={t("media.banner")} ratio="4:5" className="max-w-[188px] @sm:max-w-none">
                    <Controller
                      control={form.control}
                      name="bannerImageMobile"
                      render={({ field }) => (
                        <AdminImageSlot
                          value={field.value}
                          onChange={field.onChange}
                          aspectClass="aspect-[4/5]"
                          dashedPlaceholder
                          fallback={values.bannerImage}
                          prepareFile={compressCollectionImage}
                          placeholderText={values.bannerImage ? t("media.useOwn") : t("media.upload")}
                          replaceText={t("media.replace")}
                          uploadingText={t("media.uploading")}
                        />
                      )}
                    />
                  </AdminMediaGroup>

                  <div className="flex flex-col justify-center rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] p-4 @sm:col-span-2 @xl:col-span-1 @xl:mt-6">
                    <p className="text-xs font-medium text-[#09090B]">{t("media.mobileFallbackTitle")}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#71717A]">{t("media.mobileFallbackHint")}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-dashed border-[#E4E4E7] pt-4">
              <Controller
                control={form.control}
                name="gallery"
                render={({ field }) => (
                  <AdminImageGallery
                    title={t("media.lookbook")}
                    value={field.value}
                    onChange={field.onChange}
                    maxImages={MAX_GALLERY_IMAGES}
                    aspectClass="aspect-[3/4]"
                    prepareFile={compressCollectionImage}
                    addLabel={t("media.addLookbook")}
                  />
                )}
              />
            </div>
          </Section>
        </div>

        <AdminRightRailSlot>
          <aside className="hidden w-full space-y-4 xl:block">
            <Section
              title={t("editor.sections.lifecycle")}
              description={t("editor.sections.lifecycleHint")}
              aside={<CollectionNoticeHint notices={warnings} />}
            >
              <CollectionLifecyclePanel collection={saved} isDirty={isDirty} onChangeStatus={setStatusTarget} />
              {renderRailActions()}
            </Section>
            {homepageBadge}
          </aside>
        </AdminRightRailSlot>
      </div>

      {/* iPad / điện thoại: thẻ Tiến trình + các nút dialog chuyển vào nút nổi cạnh nút trợ lý AI */}
      <CollectionProgressDock
        status={saved.status}
        tone={warnings.some((w) => w.tone === "warn") ? "warn" : warnings.length > 0 ? "info" : "ok"}
        title={t("editor.sections.lifecycle")}
        aside={<CollectionNoticeHint notices={warnings} />}
      >
        {(close) => (
          <div className="space-y-4">
            <CollectionLifecyclePanel
              collection={saved}
              isDirty={isDirty}
              onChangeStatus={(target) => {
                close();
                setStatusTarget(target);
              }}
            />
            {renderRailActions(close)}
            {homepageBadge}
          </div>
        )}
      </CollectionProgressDock>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => form.reset(toFormValues(saved))}
      />
      {isProductsOpen && (
        <CollectionProductsDialog
          open
          onOpenChange={setIsProductsOpen}
          collectionId={saved.id}
          initialProducts={saved.products}
          productsById={productsById}
          allProducts={products}
          autoPushOosToBottom={saved.autoPushOosToBottom}
          saving={isSavingProducts}
          onSave={handleSaveProducts}
        />
      )}
      {isAdvancedOpen && (
        <CollectionAdvancedDialog
          open
          onOpenChange={setIsAdvancedOpen}
          initialValue={{
            showOnHomepage: saved.showOnHomepage,
            homepageOrder: saved.homepageOrder,
            showInLookbook: saved.showInLookbook,
            autoPushOosToBottom: saved.autoPushOosToBottom,
          }}
          status={saved.status}
          homepageUsedByOthers={homepageUsedByOthers}
          saving={isSavingAdvanced}
          onSave={handleSaveAdvanced}
        />
      )}
      {isSeoOpen && (
        <CollectionSeoDialog
          open
          onOpenChange={setIsSeoOpen}
          slug={saved.slug}
          initialValue={{
            seoTitle: saved.seoTitle ?? "",
            seoTitleEn: saved.seoTitleEn ?? "",
            seoDescription: saved.seoDescription ?? "",
            seoDescriptionEn: saved.seoDescriptionEn ?? "",
          }}
          previewMeta={{
            name: values.name,
            nameEn: values.nameEn ?? "",
            tagline: values.tagline ?? "",
            taglineEn: values.taglineEn ?? "",
            description: values.description ?? "",
            descriptionEn: values.descriptionEn ?? "",
          }}
          saving={isSavingSeo}
          onSave={handleSaveSeo}
        />
      )}
      {statusTarget && (
        <ChangeCollectionStatusDialog
          collection={saved}
          target={statusTarget}
          onOpenChange={(open) => !open && setStatusTarget(null)}
          onChanged={handleStatusChanged}
        />
      )}
    </form>
  );
}
