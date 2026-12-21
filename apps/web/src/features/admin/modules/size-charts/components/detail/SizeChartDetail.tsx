"use client";

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ChevronRight, Copy, ImagePlus, Loader2, Plus, TableProperties, Trash2, Undo2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatVnd } from "@repo/shared";
import { PRODUCT_GROUPS, PRODUCT_GROUP_TRAITS, type ProductGroup } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDetailHeader,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminImageSlot,
  AdminStatusText,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { groupUsesSizeChart } from "@/features/admin/modules/categories";
import { uploadImageApi } from "@/features/upload";
import {
  deleteSizeChartAction,
  duplicateSizeChartAction,
  updateSizeChartInfoAction,
} from "../../actions/sizeCharts.actions";
import { type AdminSizeChartDetail, type SurchargeType } from "../../types/sizeCharts.types";
import { prepareGuideImage } from "../../utils/prepareGuideImage";
import { parseNumberInput } from "../../utils/sizeChartData";
import { SizeChartTable } from "../shared/SizeChartTable";

// Dialog chỉ cần khi thao tác nên tách khỏi bundle đầu trang
const SizeChartGridDialog = dynamic(() => import("../dialog/SizeChartGridDialog").then((m) => m.SizeChartGridDialog));
const QuickCreateGroupDialog = dynamic(() =>
  import("../dialog/QuickCreateGroupDialog").then((m) => m.QuickCreateGroupDialog)
);

const SIZED_GROUPS = PRODUCT_GROUPS.filter(groupUsesSizeChart);
const PREVIEW_CONTROL_CLASS =
  "grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-sm transition-colors hover:bg-white hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-50";

type SurchargeOption = "NONE" | SurchargeType;

interface DetailFormValues {
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  measurementGuide: string;
  measurementGuideEn: string;
  guideImage: string;
  group: ProductGroup;
  surchargeType: SurchargeType | null;
  surchargeValue: number | null;
  extraFabric: number | null;
  isActive: boolean;
}

const LANG_FIELDS = {
  vi: { name: "name", description: "description", guide: "measurementGuide" },
  en: { name: "nameEn", description: "descriptionEn", guide: "measurementGuideEn" },
} as const satisfies Record<AdminContentLang, Record<string, keyof DetailFormValues>>;

function toFormValues(chart: AdminSizeChartDetail): DetailFormValues {
  return {
    name: chart.name,
    nameEn: chart.nameEn,
    description: chart.description,
    descriptionEn: chart.descriptionEn,
    measurementGuide: chart.measurementGuide,
    measurementGuideEn: chart.measurementGuideEn,
    guideImage: chart.guideImage,
    group: chart.group,
    surchargeType: chart.surchargeType,
    surchargeValue: chart.surchargeValue,
    extraFabric: chart.extraFabric,
    isActive: chart.isActive,
  };
}

function Card({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      <header className="px-4 py-4 sm:px-5">
        <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/**
 * Khung ảnh minh họa vị trí đo tích hợp trong Preview cột phải:
 * - Chưa có ảnh: dùng mặc định `AdminImageSlot` (bấm để tải lên, tự cắt 3:4 & nén WebP).
 * - Đã có ảnh: hiển thị ảnh rõ nét kèm 2 icon ở góc trên phải (thay ảnh / xóa ảnh) đồng bộ với Chất liệu vải.
 */
function GuideImagePreview({
  value,
  groupLabel,
  disabled,
  onChange,
}: {
  value: string;
  groupLabel: string;
  disabled: boolean;
  onChange: (url: string) => void;
}) {
  const t = useTranslations("AdminPage.sizeCharts");
  const tImageSlot = useTranslations("AdminPage.imageSlot");
  const notify = useNotify();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleReplace = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setIsUploading(true);
    try {
      const prepared = await prepareGuideImage(file);
      if (!prepared.success) {
        notify.error(prepared.error, "IMAGE_UPLOAD_FAILED");
        return;
      }
      const res = await uploadImageApi(prepared.file, "size-charts");
      onChange(res.data.url);
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E4E4E7] bg-[#F4F4F5]">
      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh tải lên Cloudinary, chưa khai báo remotePatterns */}
          <img src={value} alt={t("field.guideImage")} className="size-full object-cover" />
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
            <AdminTooltip content={tImageSlot("replace")}>
              <button
                type="button"
                disabled={disabled || isUploading}
                aria-label={tImageSlot("replace")}
                onClick={() => inputRef.current?.click()}
                className={PREVIEW_CONTROL_CLASS}
              >
                {isUploading ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                ) : (
                  <ImagePlus size={15} aria-hidden />
                )}
              </button>
            </AdminTooltip>
            <AdminTooltip content={tImageSlot("remove")}>
              <button
                type="button"
                disabled={disabled || isUploading}
                aria-label={tImageSlot("remove")}
                onClick={() => onChange("")}
                className={cn(PREVIEW_CONTROL_CLASS, "hover:text-rose-600")}
              >
                <X size={15} aria-hidden />
              </button>
            </AdminTooltip>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            disabled={disabled || isUploading}
            onChange={handleReplace}
          />
        </>
      ) : (
        <AdminImageSlot
          value=""
          onChange={onChange}
          aspectClass="aspect-[4/3]"
          folder="size-charts"
          prepareFile={prepareGuideImage}
          frameless
          disabled={disabled}
          placeholderText={t("detail.preview.noImage")}
          className="size-full"
        />
      )}

      <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-2xs font-medium text-[#3F3F46] shadow-2xs backdrop-blur-xs">
        {groupLabel}
      </span>
    </div>
  );
}

type OpenDialog = "grid" | "duplicate" | "delete" | null;

/**
 * Màn chi tiết bảng size mẫu (soạn thảo trực tiếp):
 * - Thanh tiêu đề: tên, trạng thái + nút Hoàn tác, Nhân bản, Xóa, Lưu thay đổi bên phải.
 * - Cột trái: Form Thông tin chung gọn gàng (Hàng 1: Tên bảng + Nhóm hàng · Hàng 2: Kiểu phụ phí + Mức phụ phí +
 *   Vải cộng thêm theo nhóm · Hàng 3: Ghi chú + Hướng dẫn tự đo) và Bảng size (`SizeChartTable`).
 * - Cột phải (`AdminRightRailSlot`): Xem trước trực tiếp tích hợp ảnh minh họa vị trí đo (mặc định tải ảnh khi
 *   trống, có icon thay/xóa ở góc khi đã có ảnh), công tắc áp dụng và mục mở dialog chỉnh sửa lưới số đo.
 */
export function SizeChartDetail({ chart }: { chart: AdminSizeChartDetail }) {
  const t = useTranslations("AdminPage.sizeCharts");
  const tLang = useTranslations("AdminPage.langSuffix");
  const tSizing = useTranslations("AdminPage.sizing");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();

  const [baseline, setBaseline] = useState<DetailFormValues>(() => toFormValues(chart));
  const [values, setValues] = useState<DetailFormValues>(baseline);
  const [contentLang, setContentLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [nameError, setNameError] = useState(false);
  const [surchargeError, setSurchargeError] = useState(false);
  const [open, setOpen] = useState<OpenDialog>(null);
  const [addGroupOpen, setAddGroupOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [gridDirty, setGridDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const fields = LANG_FIELDS[contentLang];
  const isEn = locale === "en";
  const groupLocked = chart.categoryNames.length > 0 || chart.productCount > 0;
  const hasRows = chart.rows.length > 0;
  const inUse = chart.productCount > 0 || chart.categoryNames.length > 0;
  const supportsTailoring = PRODUCT_GROUP_TRAITS[values.group].customMeasurement !== null;
  const bigsizeColumns = chart.columns.filter((column) => column.bigsizeFrom !== null);

  const isDirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(baseline), [values, baseline]);
  const busy = isSaving || isBusy;

  const surchargeOption: SurchargeOption = values.surchargeType ?? "NONE";
  const surchargeInvalid =
    supportsTailoring &&
    values.surchargeType !== null &&
    (!values.surchargeValue ||
      values.surchargeValue <= 0 ||
      (values.surchargeType === "PERCENTAGE" && values.surchargeValue > 100));

  const displayName = (contentLang === "en" ? values.nameEn : values.name) || values.name || chart.name;
  const groupLabel = tSizing(`group.${values.group}`);
  const surchargeText =
    supportsTailoring && values.surchargeType === "PERCENTAGE" && values.surchargeValue
      ? `${values.surchargeValue}%`
      : supportsTailoring && values.surchargeType === "FIXED_AMOUNT" && values.surchargeValue
        ? formatVnd(values.surchargeValue, isEn ? "en" : "vi")
        : null;

  const gridSummary = hasRows
    ? t("detail.options.gridSummary", { sizes: chart.rows.length, columns: chart.columns.length })
    : t("noRows");
  const maxPreviewSizes = 6;
  const previewSizes = chart.rows.slice(0, maxPreviewSizes).map((row) => row.sizeLabel);
  const extraSizeCount = Math.max(0, chart.rows.length - maxPreviewSizes);

  const set = <K extends keyof DetailFormValues>(key: K, value: DetailFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleGroupChange = (nextGroup: ProductGroup) => {
    const nextSupportsTailoring = PRODUCT_GROUP_TRAITS[nextGroup].customMeasurement !== null;
    if (!nextSupportsTailoring) setSurchargeError(false);
    setValues((prev) => ({
      ...prev,
      group: nextGroup,
      ...(nextSupportsTailoring ? {} : { surchargeType: null, surchargeValue: null, extraFabric: null }),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    const missingName = !values.name.trim();
    if (missingName || surchargeInvalid) {
      if (missingName) {
        setContentLang("vi");
        setNameError(true);
      }
      if (surchargeInvalid) setSurchargeError(true);
      return;
    }
    if (busy || !isDirty) return;

    setIsSaving(true);
    try {
      const res = await updateSizeChartInfoAction({ ...values, sizeChartId: chart.id });
      if (!res.success) {
        notify.error(res.error, "SIZE_CHART_UPDATE_FAILED");
        return;
      }
      const nextBaseline: DetailFormValues = {
        ...values,
        ...(supportsTailoring ? {} : { surchargeType: null, surchargeValue: null, extraFabric: null }),
        surchargeValue: supportsTailoring && values.surchargeType ? values.surchargeValue : null,
      };
      setValues(nextBaseline);
      setBaseline(nextBaseline);
      notify.success(t("dialog.saved"));
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (busy) return;
    setIsBusy(true);
    try {
      const res = await duplicateSizeChartAction(chart.id);
      if (!res.success) {
        notify.error(res.error, "SIZE_CHART_CREATE_FAILED");
        return;
      }
      notify.success(t("duplicated"));
      setOpen(null);
      setBaseline(values);
      router.push(`/admin/catalog/size-charts/${res.data.id}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setIsBusy(true);
    try {
      const res = await deleteSizeChartAction(chart.id);
      if (!res.success) {
        notify.error(res.error, "SIZE_CHART_DELETE_FAILED");
        return;
      }
      notify.success(t("deleted"));
      setOpen(null);
      setBaseline(values);
      router.push("/admin/catalog/size-charts");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={isDirty || gridDirty}
        backHref="/admin/catalog/size-charts"
        backLabel={t("detail.back")}
        title={displayName}
        badge={
          <AdminStatusText tone={values.isActive ? "success" : "neutral"}>
            {values.isActive ? t("status.active") : t("status.inactive")}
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
                <Undo2 size={15} aria-hidden /> {t("dialog.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen("duplicate")}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              <Copy size={15} aria-hidden /> {t("menu.duplicate")}
            </button>
            <AdminTooltip content={inUse ? t("deleteBlocked") : null}>
              <button
                type="button"
                disabled={busy || inUse}
                onClick={() => setOpen("delete")}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <Trash2 size={15} aria-hidden /> {t("menu.delete")}
              </button>
            </AdminTooltip>
            <button
              type="submit"
              disabled={!isDirty || busy}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {isSaving ? t("processing") : t("dialog.save")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          {/* Thông tin chung: gọn gàng theo 3 hàng logic, ảnh minh họa tích hợp vào Preview bên phải */}
          <Card title={t("detail.sections.general")} description={t("detail.sections.generalDescription")}>
            <div key={`general-${contentLang}`} role="tabpanel" className="space-y-4">
              {/* Hàng 1: tên bảng + nhóm hàng */}
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminTextField
                  clearable
                  required={contentLang === "vi"}
                  label={`${t("field.name")} ${tLang(contentLang)}`}
                  value={values[fields.name]}
                  onValueChange={(value) => {
                    set(fields.name, value);
                    if (contentLang === "vi") setNameError(false);
                  }}
                  placeholder={t(`dialog.placeholders.${contentLang}.name`)}
                  error={contentLang === "vi" && nameError ? t("dialog.nameRequired") : undefined}
                  languageSelector={{
                    value: contentLang,
                    languages: ADMIN_CONTENT_LANGS,
                    label: t("dialog.langLabel"),
                    onChange: setContentLang,
                    missing: !values.nameEn.trim()
                      ? { languages: ["en"], label: t("dialog.untranslated") }
                      : undefined,
                  }}
                />
                <AdminField
                  required
                  label={t("field.group")}
                  hint={groupLocked ? t("dialog.groupLocked") : t("create.groupHint")}
                >
                  <AdminFilterSelect
                    value={values.group}
                    onChange={handleGroupChange}
                    disabled={groupLocked}
                    options={(groupLocked ? [values.group] : SIZED_GROUPS).map((group) => ({
                      value: group,
                      label: tSizing(`group.${group}`),
                    }))}
                    keepOpen={addGroupOpen}
                    footerAction={
                      groupLocked
                        ? undefined
                        : {
                            label: t("dialog.addGroup"),
                            icon: Plus,
                            onSelect: () => setAddGroupOpen(true),
                          }
                    }
                    className="h-10 w-full"
                  />
                </AdminField>
              </div>

              {/* Hàng 2 (chỉ nhóm có may đo): kiểu phụ phí + mức phụ phí (ẩn khi Không) + vải cộng thêm */}
              {supportsTailoring && (
                <div className={cn("grid gap-4", values.surchargeType !== null ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
                  <AdminField label={t("field.surchargeType")} hint={t("dialog.bigsizeHint")}>
                    <AdminFilterSelect<SurchargeOption>
                      value={surchargeOption}
                      onChange={(value) => {
                        set("surchargeType", value === "NONE" ? null : value);
                        if (value === "NONE") set("surchargeValue", null);
                        setSurchargeError(false);
                      }}
                      options={[
                        { value: "NONE", label: t("surcharge.NONE") },
                        { value: "FIXED_AMOUNT", label: t("surcharge.FIXED_AMOUNT") },
                        { value: "PERCENTAGE", label: t("surcharge.PERCENTAGE") },
                      ]}
                      className="h-10 w-full"
                    />
                  </AdminField>

                  {values.surchargeType !== null && (
                    <AdminTextField
                      required
                      label={t("field.surchargeValue")}
                      inputMode="numeric"
                      value={values.surchargeValue === null ? "" : String(values.surchargeValue)}
                      onValueChange={(value) => {
                        setSurchargeError(false);
                        set(
                          "surchargeValue",
                          values.surchargeType === "FIXED_AMOUNT"
                            ? parseNumberInput(value.replace(/\D/g, ""))
                            : parseNumberInput(value)
                        );
                      }}
                      placeholder={t(
                        values.surchargeType === "PERCENTAGE"
                          ? "dialog.placeholders.surchargePercentage"
                          : "dialog.placeholders.surchargeAmount"
                      )}
                      error={surchargeError && surchargeInvalid ? t("dialog.surchargeInvalid") : undefined}
                      suffix={<span className="text-xs">{values.surchargeType === "PERCENTAGE" ? "%" : "₫"}</span>}
                      inputClassName="tabular-nums"
                    />
                  )}

                  <AdminTextField
                    label={t("field.extraFabric")}
                    inputMode="decimal"
                    value={values.extraFabric === null ? "" : String(values.extraFabric)}
                    onValueChange={(value) => set("extraFabric", parseNumberInput(value))}
                    placeholder={t("dialog.placeholders.extraFabric")}
                    suffix={<span className="text-xs">m</span>}
                    inputClassName="tabular-nums"
                  />
                </div>
              )}

              {/* Hàng 3: ghi chú + hướng dẫn tự đo chia đôi 1 hàng */}
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminTextArea
                  label={`${t("field.description")} ${tLang(contentLang)}`}
                  rows={4}
                  value={values[fields.description]}
                  onValueChange={(value) => set(fields.description, value)}
                  placeholder={t(`dialog.placeholders.${contentLang}.description`)}
                />
                <AdminTextArea
                  label={`${t("field.measurementGuide")} ${tLang(contentLang)}`}
                  hint={t("dialog.guideHint")}
                  rows={4}
                  value={values[fields.guide]}
                  onValueChange={(value) => set(fields.guide, value)}
                  placeholder={t(`dialog.placeholders.${contentLang}.guide`)}
                />
              </div>
            </div>
          </Card>

          {/* Bảng size (ma trận chỉ xem; thao tác sửa lưới đặt ở cột phải) */}
          <Card title={t("detail.sections.grid")}>
            <SizeChartTable chart={chart} />
          </Card>
        </div>

        {/* Cột phải: Xem trước trực tiếp tích hợp ảnh minh họa + Công tắc áp dụng + Mục mở dialog lưới số đo */}
        <AdminRightRailSlot>
          <aside className="w-full space-y-5">
            <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
              <GuideImagePreview
                value={values.guideImage}
                groupLabel={groupLabel}
                disabled={busy}
                onChange={(url) => set("guideImage", url)}
              />

              <div className="space-y-3 px-4 pb-3 pt-3">
                {/* Tiêu đề & trạng thái */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-[#09090B]">{displayName}</p>
                    <p className="mt-0.5 text-xs text-[#71717A] tabular-nums">
                      {t("detail.preview.coverage", {
                        products: chart.productCount,
                        categories: chart.categoryNames.length,
                      })}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <AdminStatusText tone={values.isActive ? "success" : "neutral"}>
                      {values.isActive ? t("status.active") : t("status.inactive")}
                    </AdminStatusText>
                  </div>
                </div>

                {/* Dải size xem trước */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#71717A]">{t("column.sizes")}</p>
                  {hasRows ? (
                    <div className="flex flex-wrap gap-1.5">
                      {previewSizes.map((label) => (
                        <span
                          key={label}
                          className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-2xs font-medium text-[#09090B]"
                        >
                          {label}
                        </span>
                      ))}
                      {extraSizeCount > 0 && (
                        <span className="rounded-md border border-dashed border-[#D4D4D8] px-2 py-0.5 font-mono text-2xs text-[#71717A]">
                          +{extraSizeCount}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#A1A1AA]">{t("noRows")}</p>
                  )}
                </div>

                {/* Tóm tắt Bigsize (chỉ hiện với nhóm có may đo khi có cấu hình) */}
                {supportsTailoring && (surchargeText || values.extraFabric !== null || bigsizeColumns.length > 0) && (
                  <div className="space-y-1.5 border-t border-dashed border-[#E4E4E7] pt-3">
                    <p className="text-xs font-medium text-[#71717A]">{t("detail.sections.bigsize")}</p>
                    <div className="flex flex-wrap gap-1.5 text-2xs text-[#3F3F46]">
                      {surchargeText && (
                        <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono">
                          +{surchargeText}
                        </span>
                      )}
                      {values.extraFabric !== null && (
                        <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono">
                          +{values.extraFabric} m
                        </span>
                      )}
                      {bigsizeColumns.map((column) => (
                        <span key={column.key} className="rounded-md border border-[#E4E4E7] px-2 py-0.5">
                          {tSizing(`measurement.${column.key}`)} ≥{" "}
                          <span className="font-mono tabular-nums">{column.bigsizeFrom}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Các loại sản phẩm đang gắn */}
                {chart.categoryNames.length > 0 && (
                  <div className="space-y-1.5 border-t border-dashed border-[#E4E4E7] pt-3">
                    <p className="text-xs font-medium text-[#71717A]">{t("detail.preview.linkedCategories")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {chart.categoryNames.map((categoryName) => (
                        <span
                          key={categoryName}
                          className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]"
                        >
                          {categoryName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Công tắc áp dụng cho cửa hàng (lưu cùng form) */}
                <div className="flex items-start justify-between gap-3 border-t border-dashed border-[#E4E4E7] pt-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#09090B]">{t("field.isActive")}</span>
                    <span className="mt-0.5 block text-xs text-[#71717A]">
                      {hasRows ? t("field.isActiveHint") : t("field.isActiveEmpty")}
                    </span>
                  </span>
                  <AdminSwitch
                    checked={values.isActive}
                    disabled={!hasRows || busy}
                    onChange={(checked) => set("isActive", checked)}
                    label={t("field.isActive")}
                  />
                </div>

                {/* Mục mở dialog chỉnh sửa lưới số đo */}
                <div className="border-t border-dashed border-[#E4E4E7] pt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setOpen("grid")}
                    className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#71717A]">
                      <TableProperties size={15} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-[#09090B]">
                        {hasRows ? t("detail.editGrid") : t("detail.enterGrid")}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-[#71717A]">{gridSummary}</span>
                    </span>
                    <ChevronRight
                      size={16}
                      aria-hidden
                      className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                    />
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => {
          setValues(baseline);
          setNameError(false);
          setSurchargeError(false);
        }}
      />

      {open === "grid" && (
        <SizeChartGridDialog
          chart={chart}
          title={displayName}
          onDirtyChange={setGridDirty}
          onOpenChange={(value) => {
            if (!value) {
              setGridDirty(false);
              setOpen(null);
            }
          }}
        />
      )}

      {addGroupOpen && (
        <QuickCreateGroupDialog
          open
          defaultGroup={values.group}
          onOpenChange={setAddGroupOpen}
          onCreated={(createdGroup) => {
            if (groupUsesSizeChart(createdGroup)) {
              handleGroupChange(createdGroup);
            }
            router.refresh();
          }}
        />
      )}

      {open === "duplicate" && (
        <AdminDialog
          open
          onOpenChange={(value) => !busy && !value && setOpen(null)}
          icon={Copy}
          title={t("detail.duplicateDialog.title")}
          description={t("detail.duplicateDialog.description", { name: displayName })}
          size="sm"
          footer={
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDuplicate()}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {isBusy ? t("processing") : t("detail.duplicateDialog.confirm")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#52525B]">{t("detail.duplicateDialog.body")}</p>
        </AdminDialog>
      )}

      {open === "delete" && (
        <AdminDialog
          open
          onOpenChange={(value) => !busy && !value && setOpen(null)}
          icon={Trash2}
          tone="danger"
          title={t("detail.deleteDialog.title")}
          description={t("detail.deleteDialog.description", { name: displayName })}
          size="sm"
          footer={
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
                {isBusy ? t("processing") : t("detail.deleteDialog.confirm")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#52525B]">{t("detail.deleteDialog.body")}</p>
        </AdminDialog>
      )}
    </form>
  );
}
