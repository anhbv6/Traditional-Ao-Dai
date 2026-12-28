"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import {
  Boxes,
  ChevronRight,
  Scissors,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Tags,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { PRODUCT_GROUP_TRAITS } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminConfirmActionDialog,
  AdminConfirmDiscardDialog,
  AdminDetailHeader,
  AdminField,
  AdminFilterSelect,
  AdminNoticeHint,
  AdminStatusText,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
  type AdminNotice,
} from "@/features/admin/core/ui";
import { toggleProductActiveAction, updateProductAction } from "../../actions/products.actions";
import { type AdminProductDetail, type AdminProductEditorOptions } from "../../types/products.types";
import { toFormState, toPayload, type ProductFormState } from "../../utils/productEditorForm";
import { getActivationIssues, hasDuplicateVariant } from "../../utils/products.utils";
import { allowedSaleModes, groupAllowsCustom, resolveSizeAxis, type SaleMode } from "../../utils/saleModes";
import {
  clearDraftProductImages,
  uploadPendingColorImages,
  uploadPendingProductImages,
} from "../../utils/productImage";
import { type ProductAdvancedDraft } from "../dialog/ProductAdvancedDialog";
import { type ProductMaterialDesignDraft } from "../dialog/ProductMaterialDesignDialog";
import { type ProductSaleModeDraft } from "../dialog/ProductSaleModeDialog";
import { type ProductSkuDraft } from "../dialog/ProductSkuDialog";
import { ProductPreviewGallery } from "./ProductPreviewGallery";

const ProductImagesDialog = dynamic(() =>
  import("../dialog/ProductImagesDialog").then((m) => m.ProductImagesDialog)
);
const ProductMaterialDesignDialog = dynamic(() =>
  import("../dialog/ProductMaterialDesignDialog").then((m) => m.ProductMaterialDesignDialog)
);
const ProductSaleModeDialog = dynamic(() =>
  import("../dialog/ProductSaleModeDialog").then((m) => m.ProductSaleModeDialog)
);
const ProductSkuDialog = dynamic(() => import("../dialog/ProductSkuDialog").then((m) => m.ProductSkuDialog));
const ProductAdvancedDialog = dynamic(() =>
  import("../dialog/ProductAdvancedDialog").then((m) => m.ProductAdvancedDialog)
);

type Lang = AdminContentLang;
type ActiveOption = "images" | "material" | "saleMode" | "sku" | "advanced" | null;

const LANG_FIELDS = {
  vi: { name: "name", description: "description" },
  en: { name: "nameEn", description: "descriptionEn" },
} as const;

function Section({
  title,
  description,
  aside,
  children,
}: {
  title: ReactNode;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7] overflow-hidden")}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/**
 * Màn chi tiết sản phẩm (đồng bộ kiến trúc với MaterialEditor & CollectionEditor):
 * - Cột chính: Thông tin chung (không có ô Mã sản phẩm) và Chương trình sale.
 * - Cột phải (`AdminRightRailSlot`): thẻ Preview có slide ảnh đại diện + nút tải ảnh chi tiết & góc chụp,
 *   mã sản phẩm sao chép nhanh, mục Tùy chọn mở 4 dialog (Chất liệu vải, Hình thức bán, Giá & SKU, Tùy chọn nâng cao)
 *   và 1 nút Mở bán / Ẩn sản phẩm duy nhất ở cuối thẻ.
 */
export function ProductEditor({
  initialProduct,
  options,
}: {
  initialProduct: AdminProductDetail;
  options: AdminProductEditorOptions;
}) {
  const t = useTranslations("AdminPage.products");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const notify = useNotify();

  const [product, setProduct] = useState(initialProduct);
  const [values, setValues] = useState<ProductFormState>(() => toFormState(initialProduct));
  const [baseline, setBaseline] = useState(values);
  const [lang, setLang] = useState<Lang>(locale === "en" ? "en" : "vi");
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingOption, setIsSavingOption] = useState(false);
  const [isTogglingActive, setIsTogglingActive] = useState(false);
  const [confirmToggleActive, setConfirmToggleActive] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [activeOption, setActiveOption] = useState<ActiveOption>(null);

  const [sizeCharts, setSizeCharts] = useState(options.sizeCharts);
  const [attributes, setAttributes] = useState(options.attributes);
  const [designGroups, setDesignGroups] = useState(options.designGroups);

  const fields = LANG_FIELDS[lang];
  const isDirty = JSON.stringify(values) !== JSON.stringify(baseline);
  const busy = isSaving || isSavingOption || isTogglingActive;

  // Dọn dẹp URL blob nháp khi rời trang mà không lưu
  useEffect(() => {
    return () => {
      clearDraftProductImages();
    };
  }, []);

  // Phân cấp Loại sản phẩm (Cha → Con) theo dữ liệu đang nhập ở màn chính
  const rootCategories = options.categories.filter((c) => c.parentId === null);
  const currentCategory = options.categories.find((c) => c.id === values.categoryId) ?? options.categories[0];
  const currentRootCategory =
    currentCategory.parentId === null
      ? currentCategory
      : (rootCategories.find((r) => r.id === currentCategory.parentId) ??
        rootCategories.find((r) => r.group === currentCategory.group) ??
        rootCategories[0]);
  const childCategories = options.categories.filter((c) => c.parentId === currentRootCategory.id);

  // Loại & nhóm hàng đã lưu (dùng cho các dialog tùy chọn lưu trực tiếp độc lập)
  const savedCategory = options.categories.find((c) => c.id === baseline.categoryId) ?? options.categories[0];
  const savedGroup = savedCategory.group;
  const savedTraits = PRODUCT_GROUP_TRAITS[savedGroup];
  const savedChartId = baseline.sizeChartId || savedCategory.defaultSizeChartId;
  const savedChart = sizeCharts.find((c) => c.id === savedChartId) ?? null;
  const savedAxis = resolveSizeAxis({
    group: savedGroup,
    saleMode: baseline.saleMode,
    chartSizes: savedChart?.sizeLabels ?? null,
    attributeSizes: attributes.filter((a) => a.group === "SIZE" && a.isActive).map((a) => a.code),
  });
  const savedStockUnit = baseline.saleMode === "CUSTOM" ? null : savedTraits.sellUnit === "METER" ? "meter" : "piece";

  const colors = attributes.filter((a) => a.group === "COLOR");
  const savedIssues = getActivationIssues({ ...baseline, setItemCount: baseline.setItems.length });
  const productNotices: AdminNotice[] = savedIssues
    .filter((issue) => issue !== "SET_ITEMS" || baseline.saleMode === "SET")
    .map((issue) => ({
      tone: "info",
      text: t(`ready.${issue}`),
    }));

  const savedTotalStock = baseline.variants.reduce((acc, v) => acc + (v.stock || 0), 0);
  const savedMaterial = options.materials.find((m) => m.id === baseline.materialId) ?? null;

  // Lọc nhóm đặc tính phù hợp với nhóm hàng đã lưu (luôn giữ nhóm đang có giá trị đã gắn)
  const visibleDesignGroups = designGroups.filter((designGroup) => {
    const hasSelected = attributes.some(
      (a) => a.group === designGroup.code && baseline.attributeIds.includes(a.id)
    );
    if (hasSelected) return true;
    if (!designGroup.isActive) return false;
    return designGroup.applicableGroups.length === 0 || designGroup.applicableGroups.includes(savedGroup);
  });

  const set = <K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleRootChange = (nextRootId: string) => {
    const nextRoot = rootCategories.find((r) => r.id === nextRootId);
    if (!nextRoot) return;
    const children = options.categories.filter((c) => c.parentId === nextRoot.id);
    const nextChild = children[0] ?? nextRoot;
    changeCategory(nextChild.id);
  };

  const changeCategory = (categoryId: string) => {
    const next = options.categories.find((c) => c.id === categoryId);
    if (!next) return;
    setValues((prev) => {
      const keepChart = sizeCharts.find((c) => c.id === prev.sizeChartId)?.group === next.group;
      const mode: SaleMode = allowedSaleModes(next.group).includes(prev.saleMode) ? prev.saleMode : "SINGLE";
      return {
        ...prev,
        categoryId,
        saleMode: mode,
        sizeChartId: keepChart ? prev.sizeChartId : "",
        isCustomFit: mode === "CUSTOM" || (prev.isCustomFit && groupAllowsCustom(next.group)),
      };
    });
  };

  /** Lưu Thông tin chung (Tên, Nhóm hàng, Loại, Mô tả) */
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setLang("vi");
      notify.error("PRODUCT_NAME_REQUIRED", "PRODUCT_UPDATE_FAILED");
      return;
    }
    setIsSaving(true);
    try {
      const [finalImages, finalColorImages] = await Promise.all([
        uploadPendingProductImages(values.images),
        uploadPendingColorImages(values.colorImages),
      ]);
      const nextValues = { ...values, images: finalImages, colorImages: finalColorImages };
      const res = await updateProductAction({ ...toPayload(nextValues, baseline), productId: product.id });
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return;
      }
      notify.success(t("updateSuccess"));
      const next = toFormState(res.data);
      setProduct(res.data);
      setValues(next);
      setBaseline(next);
    } catch (error) {
      notify.error(error, "PRODUCT_UPDATE_FAILED");
    } finally {
      setIsSaving(false);
    }
  };

  /** Lưu trực tiếp một phần tùy chọn độc lập (không ghi đè thay đổi đang dở trên Thông tin chung) */
  const saveOptionPatch = async <K extends keyof ProductFormState>(
    patch: Pick<ProductFormState, K>
  ): Promise<boolean> => {
    setIsSavingOption(true);
    try {
      const merged: ProductFormState = { ...baseline, ...patch };
      const [finalImages, finalColorImages] = await Promise.all([
        uploadPendingProductImages(merged.images),
        uploadPendingColorImages(merged.colorImages),
      ]);
      const finalState: ProductFormState = { ...merged, images: finalImages, colorImages: finalColorImages };
      const res = await updateProductAction({ ...toPayload(finalState, baseline), productId: product.id });
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return false;
      }
      const nextBaseline = toFormState(res.data);
      setProduct(res.data);
      setBaseline(nextBaseline);
      setValues((prev) => {
        const updated = { ...prev };
        for (const key of Object.keys(patch) as K[]) {
          updated[key] = nextBaseline[key];
        }
        return updated;
      });
      notify.success(t("updateSuccess"));
      return true;
    } catch (error) {
      notify.error(error, "PRODUCT_UPDATE_FAILED");
      return false;
    } finally {
      setIsSavingOption(false);
    }
  };

  const handleSaveImages = (images: string[]) => saveOptionPatch({ images });

  const handleSaveMaterial = (draft: ProductMaterialDesignDraft) => saveOptionPatch(draft);

  const handleSaveSaleMode = (draft: ProductSaleModeDraft) => saveOptionPatch(draft);

  const handleSaveSku = (draft: ProductSkuDraft) => saveOptionPatch(draft);

  const handleSaveAdvanced = (draft: ProductAdvancedDraft) => saveOptionPatch(draft);

  /** Nút Mở bán / Ẩn sản phẩm ở cuối thẻ Preview */
  const handleToggleActive = async () => {
    if (busy) return;
    const nextActive = !baseline.isActive;
    setIsTogglingActive(true);
    try {
      const res = await toggleProductActiveAction(product.id, nextActive);
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return;
      }
      setProduct((prev) => ({ ...prev, isActive: nextActive }));
      setBaseline((prev) => ({ ...prev, isActive: nextActive }));
      setValues((prev) => ({ ...prev, isActive: nextActive }));
      setConfirmToggleActive(false);
      notify.success(nextActive ? t("statusChanged.activated") : t("statusChanged.hidden"));
    } finally {
      setIsTogglingActive(false);
    }
  };

  // Trạng thái cảnh báo thiếu thông tin cho từng dòng trong mục Tùy chọn
  const takesMeasurements = baseline.saleMode === "CUSTOM" || baseline.isCustomFit;
  const materialNeedsData = !baseline.materialId;
  const saleModeNeedsData =
    (baseline.saleMode === "SET" && baseline.setItems.length < 2) ||
    (takesMeasurements && (baseline.leadTimeDays === null || baseline.leadTimeDays <= 0)) ||
    (baseline.saleMode !== "CUSTOM" &&
      savedTraits.sizing !== "NONE" &&
      !baseline.sizeChartId &&
      !savedCategory.defaultSizeChartId);
  const skuNeedsData =
    baseline.basePrice <= 0 || baseline.variants.length === 0 || hasDuplicateVariant(baseline.variants);

  const optionRows: Array<{
    key: Exclude<ActiveOption, null | "images">;
    icon: LucideIcon;
    title: string;
    summary: string;
    warn?: boolean;
  }> = [
    {
      key: "material",
      icon: Scissors,
      title: t("sections.design"),
      summary: (() => {
        if (!savedMaterial) return t("optionSummary.noMaterial");
        const color = savedMaterial.colors.find((c) => c.colorId === baseline.materialColorId) ?? null;
        const colorLabel = color ? (locale === "en" && color.nameEn ? color.nameEn : color.name) : null;
        const matLabel = colorLabel ? `${savedMaterial.name} (${colorLabel})` : savedMaterial.name;
        return baseline.attributeIds.length > 0
          ? `${matLabel} · ${t("optionSummary.traitsCount", { count: baseline.attributeIds.length })}`
          : matLabel;
      })(),
      warn: materialNeedsData,
    },
    {
      key: "saleMode",
      icon: ShoppingBag,
      title: t("sections.saleMode"),
      summary: [
        t(`mode.${baseline.saleMode}.label`),
        baseline.saleMode === "SET"
          ? t("optionSummary.setItems", { count: baseline.setItems.length })
          : savedChart
            ? savedChart.name
            : takesMeasurements && baseline.leadTimeDays
              ? t("optionSummary.leadTime", { days: baseline.leadTimeDays })
              : null,
      ]
        .filter(Boolean)
        .join(" · "),
      warn: saleModeNeedsData,
    },
    {
      key: "sku",
      icon: Boxes,
      title: t("sections.pricing"),
      summary:
        baseline.variants.length > 0
          ? `${baseline.basePrice > 0 ? formatVnd(baseline.basePrice, locale) : t("optionSummary.noPrice")} · ${t("skuCount", { count: baseline.variants.length })}`
          : t("noSku"),
      warn: skuNeedsData,
    },
    {
      key: "advanced",
      icon: SlidersHorizontal,
      title: t("advancedDialog.title"),
      summary: baseline.isFeatured ? t("preview.featuredYes") : t("optionSummary.defaultAdvanced"),
    },
  ];

  const displayName = values[fields.name] || values.name || product.name;
  const winningSale = product.saleEvents.find((sale) => sale.isWinning) ?? null;
  const canPublish = !isDirty && savedIssues.length === 0;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={isDirty}
        backHref="/admin/products"
        backLabel={t("editor.back")}
        title={displayName}
        badge={
          <AdminStatusText tone={baseline.isActive ? "success" : "neutral"}>
            {baseline.isActive ? t("active") : t("hidden")}
          </AdminStatusText>
        }
        actions={
          <>
            {isDirty && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button type="submit" disabled={!isDirty || busy} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? t("saving") : t("editor.save")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        {/* Cột chính: Thông tin chung + Chương trình sale */}
        <div className="min-w-0 space-y-5">
          <Section title={t("sections.general")} description={t("sections.generalDescription")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminTextField
                key={`name-${lang}`}
                className="sm:col-span-2"
                clearable
                required={lang === "vi"}
                label={`${t("field.name")} ${tLang(lang)}`}
                value={values[fields.name]}
                onValueChange={(value) => set(fields.name, value)}
                placeholder={t(`placeholders.${lang}.name`)}
                languageSelector={{
                  value: lang,
                  languages: ADMIN_CONTENT_LANGS,
                  label: t("editor.langLabel"),
                  onChange: setLang,
                  missing: !values.nameEn ? { languages: ["en"], label: t("editor.langLabel") } : undefined,
                }}
              />

              <AdminField label={t("field.categoryParent")} hint={t("hints.categoryParent")}>
                <AdminFilterSelect
                  value={currentRootCategory.id}
                  options={rootCategories.map((r) => ({ value: r.id, label: r.name }))}
                  onChange={handleRootChange}
                  className="h-10 w-full"
                />
              </AdminField>

              <AdminField label={t("field.category")} hint={t("hints.categoryChild")}>
                <AdminFilterSelect
                  value={currentCategory.id}
                  options={(childCategories.length > 0 ? childCategories : [currentRootCategory]).map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                  onChange={changeCategory}
                  className="h-10 w-full"
                />
              </AdminField>

              <AdminTextArea
                key={`description-${lang}`}
                className="sm:col-span-2"
                label={`${t("field.description")} ${tLang(lang)}`}
                value={values[fields.description]}
                onValueChange={(value) => set(fields.description, value)}
                rows={4}
                placeholder={t(`placeholders.${lang}.description`)}
              />
            </div>
          </Section>

          {/* Chương trình sale chuyển ra cột nội dung chính */}
          <Section
            title={t("saleEvents.title")}
            description={t("saleEvents.description")}
            aside={
              <Link
                href="/admin/sale-events"
                className="text-xs font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
              >
                {t("saleEvents.manage")}
              </Link>
            }
          >
            {product.saleEvents.length === 0 ? (
              <p className="py-2 text-sm text-[#71717A]">{t("saleEvents.empty")}</p>
            ) : (
              <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                {product.saleEvents.map((sale) => {
                  const saleTitle = locale === "en" ? sale.nameEn || sale.name : sale.name;
                  const tone =
                    sale.state === "RUNNING" ? "success" : sale.state === "SCHEDULED" ? "warning" : "danger";
                  const day = (iso: string) =>
                    format.dateTime(new Date(iso), {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      timeZone: "Asia/Ho_Chi_Minh",
                    });
                  return (
                    <li key={sale.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        href={`/admin/sale-events/${sale.id}`}
                        className="group -mx-2 flex flex-col gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-[#09090B] group-hover:underline">
                              <Tags size={14} className="shrink-0 text-[#71717A]" aria-hidden />
                              <span className="truncate">{saleTitle}</span>
                            </span>
                            <AdminStatusText tone={tone}>{t(`saleEvents.state.${sale.state}`)}</AdminStatusText>
                            {sale.isWinning && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-2xs font-medium text-emerald-700">
                                {t("saleEvents.applying")}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-2xs tabular-nums text-[#71717A]">
                            {day(sale.startAt)} → {day(sale.endAt)}
                          </p>
                        </div>

                        <div className="shrink-0 text-left sm:text-right">
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#09090B]">
                            {formatVnd(sale.salePrice, locale)}
                          </span>
                          {sale.discountPercent > 0 && (
                            <span className="ml-1.5 font-mono text-xs tabular-nums text-[#71717A]">
                              (−{sale.discountPercent}%)
                            </span>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>

        {/* Cột phải: Thẻ Preview theo phong cách MaterialEditor */}
        <AdminRightRailSlot>
          <aside className="w-full">
            <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
              <ProductPreviewGallery
                images={baseline.images}
                code={product.code}
                onOpenImages={() => setActiveOption("images")}
                disabled={busy}
              />

              <div>
                {/* Khối thông tin đầu thẻ Preview: tên, trạng thái, phân loại & 3 chỉ số đồng bộ font sans-serif */}
                <div className="space-y-3 px-5 py-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <p className="truncate text-body font-semibold text-[#09090B]">{displayName}</p>
                        {baseline.isFeatured && (
                          <Star
                            size={13}
                            className="shrink-0 fill-[#18181B] text-[#18181B]"
                            aria-label={t("field.isFeatured")}
                          />
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <AdminStatusText tone={baseline.isActive ? "success" : "neutral"}>
                          {baseline.isActive ? t("active") : t("hidden")}
                        </AdminStatusText>
                        <AdminNoticeHint
                          notices={productNotices}
                          title={t("hints.readyConditions")}
                          emptyText={t("hints.readyAllMet")}
                          ariaLabel={t("hints.readyConditions")}
                        />
                      </div>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#71717A]">
                      {currentCategory.name}
                      {" · "}
                      {t(`mode.${baseline.saleMode}.label`)}
                      {savedMaterial ? ` · ${savedMaterial.name}` : ""}
                    </p>
                  </div>

                  {/* Dải chỉ số preview 3 cột — giữ nguyên font chữ sans-serif đồng đều, không đổi sang font-mono */}
                  <div className="grid grid-cols-3 divide-x divide-[#E4E4E7] rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] py-2">
                    <div className="min-w-0 px-2.5">
                      <span className="block text-[11px] font-medium text-[#71717A]">{t("preview.priceLabel")}</span>
                      {winningSale ? (
                        <span className="mt-0.5 block truncate text-xs font-semibold tabular-nums text-rose-700">
                          {formatVnd(winningSale.salePrice, locale)}
                        </span>
                      ) : (
                        <span className="mt-0.5 block truncate text-xs font-semibold tabular-nums text-[#09090B]">
                          {baseline.basePrice > 0 ? formatVnd(baseline.basePrice, locale) : "—"}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 px-2.5">
                      <span className="block text-[11px] font-medium text-[#71717A]">
                        {baseline.saleMode === "CUSTOM" ? t("preview.leadTimeLabel") : t("preview.stockLabel")}
                      </span>
                      <span className="mt-0.5 block truncate text-xs font-semibold tabular-nums text-[#09090B]">
                        {baseline.saleMode === "CUSTOM"
                          ? baseline.leadTimeDays
                            ? t("preview.leadDays", { days: baseline.leadTimeDays })
                            : "—"
                          : `${savedTotalStock} (${t("preview.skuSub", { count: baseline.variants.length })})`}
                      </span>
                    </div>
                    <div className="min-w-0 px-2.5">
                      <span className="block text-[11px] font-medium text-[#71717A]">{t("preview.soldLabel")}</span>
                      <span className="mt-0.5 block truncate text-xs font-semibold tabular-nums text-[#09090B]">
                        {product.soldCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mục Tùy chọn mở 4 dialog — nhịp giãn cách đều chuẩn theo SiteSettingsPreview */}
                <div className="border-t border-dashed border-[#E4E4E7] px-5 py-4">
                  <h2 className="mb-2 text-xs font-semibold text-[#09090B]">{t("editor.options")}</h2>
                  <div className="divide-y divide-dashed divide-[#E4E4E7]">
                    {optionRows.map(({ key, icon: Icon, title, summary, warn }) => (
                      <div key={key} className="py-1 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          disabled={busy}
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

                {/* Nút Mở bán / Ẩn sản phẩm ở cuối thẻ Preview (luôn xác nhận qua dialog) */}
                <div className="space-y-1.5 border-t border-dashed border-[#E4E4E7] px-5 py-3.5">
                  {isDirty && !baseline.isActive && (
                    <p className="text-2xs text-amber-700">{t("publishButton.saveFirst")}</p>
                  )}
                  <button
                    type="button"
                    disabled={busy || (!baseline.isActive && !canPublish)}
                    onClick={() => setConfirmToggleActive(true)}
                    className={
                      baseline.isActive
                        ? "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-sm font-medium text-[#3F3F46] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                        : "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-[#18181B] text-sm font-medium text-white transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                    }
                  >
                    {isTogglingActive
                      ? t("saving")
                      : baseline.isActive
                        ? t("hideProduct")
                        : t("showProduct")}
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      {/* Xác nhận hoàn tác thay đổi trên Thông tin chung */}
      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => {
          clearDraftProductImages();
          setValues(baseline);
        }}
      />

      {/* Xác nhận Ẩn / Mở bán sản phẩm */}
      <AdminConfirmActionDialog
        open={confirmToggleActive}
        onOpenChange={setConfirmToggleActive}
        tone={baseline.isActive ? "danger" : "default"}
        pending={isTogglingActive}
        title={baseline.isActive ? t("confirm.hideTitle") : t("confirm.showTitle")}
        description={
          baseline.isActive
            ? t("confirm.hideDesc", { name: displayName })
            : t("confirm.showDesc", { name: displayName })
        }
        cancelLabel={t("confirm.cancel")}
        confirmLabel={
          isTogglingActive ? t("saving") : baseline.isActive ? t("hideProduct") : t("showProduct")
        }
        onConfirm={handleToggleActive}
      />

      {/* 5 Dialog cấu hình độc lập */}
      {activeOption === "images" && (
        <ProductImagesDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          initialImages={baseline.images}
          saving={isSavingOption}
          onSave={handleSaveImages}
        />
      )}

      {activeOption === "material" && (
        <ProductMaterialDesignDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          initialValue={{
            materialId: baseline.materialId,
            materialColorId: baseline.materialColorId,
            attributeIds: baseline.attributeIds,
          }}
          materials={options.materials}
          designGroups={visibleDesignGroups}
          attributes={attributes}
          saving={isSavingOption}
          onSave={handleSaveMaterial}
          onGroupCreated={(newGroup) => setDesignGroups((prev) => [...prev, newGroup])}
          onAttributesCreated={(newAttrs) => setAttributes((prev) => [...prev, ...newAttrs])}
        />
      )}

      {activeOption === "saleMode" && (
        <ProductSaleModeDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          initialValue={{
            saleMode: baseline.saleMode,
            setItems: baseline.setItems,
            sizeChartId: baseline.sizeChartId,
            isCustomFit: baseline.isCustomFit,
            leadTimeDays: baseline.leadTimeDays,
            customMeasurementKeys: baseline.customMeasurementKeys,
          }}
          productName={baseline.name}
          category={savedCategory}
          group={savedGroup}
          materials={options.materials}
          mainMaterialId={baseline.materialId}
          mainMaterialColorId={baseline.materialColorId}
          sizeCharts={sizeCharts}
          onChartCreated={(newChart) => setSizeCharts((prev) => [newChart, ...prev])}
          lang={lang}
          saving={isSavingOption}
          onSave={handleSaveSaleMode}
        />
      )}

      {activeOption === "sku" && (
        <ProductSkuDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          initialValue={{
            basePrice: baseline.basePrice,
            variants: baseline.variants,
            colorImages: baseline.colorImages,
            primaryColorId: baseline.primaryColorId,
            images: baseline.images,
          }}
          productCode={product.code}
          axis={savedAxis}
          colors={colors}
          colorGroup={options.colorGroup}
          onColorCreated={(newColor) => setAttributes((prev) => [...prev, newColor])}
          stockUnit={savedStockUnit}
          lang={lang}
          saving={isSavingOption}
          onSave={handleSaveSku}
        />
      )}

      {activeOption === "advanced" && (
        <ProductAdvancedDialog
          open
          onOpenChange={(open) => !open && setActiveOption(null)}
          initialValue={{ isFeatured: baseline.isFeatured }}
          productCode={product.code}
          hasMaterial={Boolean(baseline.materialId)}
          saving={isSavingOption}
          onSave={handleSaveAdvanced}
        />
      )}
    </form>
  );
}
