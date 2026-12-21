"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUPS, PRODUCT_GROUP_TRAITS, type ProductGroup } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminImageSlot,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  AdminUnsavedChangesDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { groupUsesSizeChart } from "@/features/admin/modules/categories";
import { createSizeChartAction, updateSizeChartInfoAction } from "../../actions/sizeCharts.actions";
import { type AdminSizeChartDetail, type SurchargeType } from "../../types/sizeCharts.types";
import { parseNumberInput } from "../../utils/sizeChartData";
import { prepareGuideImage } from "../../utils/prepareGuideImage";
import { QuickCreateGroupDialog } from "./QuickCreateGroupDialog";

// Phụ kiện, vải bán theo mét không có size nên không có bảng size
const SIZED_GROUPS = PRODUCT_GROUPS.filter(groupUsesSizeChart);

type SurchargeOption = "NONE" | SurchargeType;

interface InfoValues {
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

/** Trường đổi theo ngôn ngữ nội dung — cột gốc tiếng Việt, cột `En` cho tiếng Anh */
const LANG_FIELDS = {
  vi: { name: "name", description: "description", guide: "measurementGuide" },
  en: { name: "nameEn", description: "descriptionEn", guide: "measurementGuideEn" },
} as const satisfies Record<AdminContentLang, Record<string, keyof InfoValues>>;

function initialValues(chart: AdminSizeChartDetail | null): InfoValues {
  return {
    name: chart?.name ?? "",
    nameEn: chart?.nameEn ?? "",
    description: chart?.description ?? "",
    descriptionEn: chart?.descriptionEn ?? "",
    measurementGuide: chart?.measurementGuide ?? "",
    measurementGuideEn: chart?.measurementGuideEn ?? "",
    guideImage: chart?.guideImage ?? "",
    group: chart?.group ?? "AO_DAI",
    surchargeType: chart?.surchargeType ?? null,
    surchargeValue: chart?.surchargeValue ?? null,
    extraFabric: chart?.extraFabric ?? null,
    isActive: chart?.isActive ?? false,
  };
}

interface SizeChartInfoDialogProps {
  /** Bảng đang sửa; `null` = tạo mới (tạo xong chuyển sang màn chi tiết để nhập số đo) */
  chart: AdminSizeChartDetail | null;
  onOpenChange: (open: boolean) => void;
  /** Báo trạng thái thay đổi chưa lưu lên màn cha (VD AdminDetailHeader) */
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * Dialog thêm / sửa THÔNG TIN bảng size mẫu:
 * - Đẩy switch ngôn ngữ [VI | EN] lên cạnh nút đóng X ở header.
 * - Mô tả ngắn gọn tránh chèn đè lên tiêu đề / nút đóng.
 * - Khung ảnh minh họa tỉ lệ chuẩn 3:4, tự động cắt ảnh vừa khít khung mẫu khi tải lên.
 */
export function SizeChartInfoDialog({ chart, onOpenChange, onDirtyChange }: SizeChartInfoDialogProps) {
  const t = useTranslations("AdminPage.sizeCharts");
  const tLang = useTranslations("AdminPage.langSuffix");
  const tSizing = useTranslations("AdminPage.sizing");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();
  const baseline = useMemo(() => initialValues(chart), [chart]);
  const [values, setValues] = useState(baseline);
  const [contentLang, setContentLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [nameError, setNameError] = useState(false);
  const [surchargeError, setSurchargeError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [addGroupOpen, setAddGroupOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<"close" | "reset" | null>(null);

  const isNew = chart === null;
  const isDirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(baseline), [values, baseline]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const requestClose = () => {
    if (isSaving) return;
    if (isDirty) {
      setConfirmDiscard("close");
      return;
    }
    onOpenChange(false);
  };
  // Bảng đang gắn cho loại sản phẩm thì không đổi nhóm hàng (server cũng chặn)
  const groupLocked = !isNew && chart.categoryNames.length > 0;
  const hasRows = !isNew && chart.rows.length > 0;
  // Chỉ nhóm có may đo (Áo dài, Quần) mới có phụ phí bigsize & vải cộng thêm; Giày guốc chỉ quy đổi cỡ chân
  const supportsTailoring = PRODUCT_GROUP_TRAITS[values.group].customMeasurement !== null;
  const fields = LANG_FIELDS[contentLang];
  const surchargeOption: SurchargeOption = values.surchargeType ?? "NONE";
  const surchargeInvalid =
    supportsTailoring &&
    values.surchargeType !== null &&
    (!values.surchargeValue ||
      values.surchargeValue <= 0 ||
      (values.surchargeType === "PERCENTAGE" && values.surchargeValue > 100));

  const set = <K extends keyof InfoValues>(key: K, value: InfoValues[K]) =>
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
    event.preventDefault();
    const missingName = !values.name.trim();
    if (missingName || surchargeInvalid) {
      if (missingName) {
        // Tên tiếng Việt bắt buộc — chuyển về tab VI để thấy ô lỗi
        setContentLang("vi");
        setNameError(true);
      }
      if (surchargeInvalid) setSurchargeError(true);
      return;
    }
    setIsSaving(true);
    try {
      const { isActive, ...info } = values;
      if (isNew) {
        const res = await createSizeChartAction(info);
        if (!res.success) {
          notify.error(res.error, "SIZE_CHART_CREATE_FAILED");
          return;
        }
        notify.success(t("create.success"));
        router.push(`/admin/catalog/size-charts/${res.data.id}`);
        return;
      }
      const res = await updateSizeChartInfoAction({ ...info, isActive, sizeChartId: chart.id });
      if (!res.success) {
        notify.error(res.error, "SIZE_CHART_UPDATE_FAILED");
        return;
      }
      notify.success(t("dialog.saved"));
      onOpenChange(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  const chartDisplayName = chart ? (locale === "vi" ? chart.name || chart.nameEn : chart.nameEn || chart.name) : "";

  return (
    <>
      {!onDirtyChange && <AdminUnsavedChangesDialog isDirty={isDirty} />}
      <AdminDialog
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) requestClose();
        }}
        title={isNew ? t("create.title") : t("dialog.editTitle", { name: chartDisplayName })}
        description={isNew ? t("create.description") : t("dialog.description")}
        size="2xl"
        onSubmit={handleSubmit}
        bodyClassName="space-y-5"
        footer={
          <>
            {!isNew && isDirty && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmDiscard("reset")}
                className={`${ADMIN_DIALOG_SECONDARY_BUTTON_CLASS} mr-auto`}
              >
                <Undo2 size={15} aria-hidden /> {t("dialog.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={isSaving}
              onClick={requestClose}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving || (!isNew && !isDirty)}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {isSaving ? t("processing") : isNew ? t("create.submit") : t("dialog.save")}
            </button>
          </>
        }
      >
        {/* Các trường nhập liệu: gọn gàng theo 4 hàng logic, đồng bộ với màn chi tiết */}
        <div key={`general-${contentLang}`} role="tabpanel" className="space-y-4">
          {/* Hàng 1: tên bảng + nhóm hàng */}
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              autoFocus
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
                missing: !values.nameEn ? { languages: ["en"], label: t("dialog.untranslated") } : undefined,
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
            <div className={values.surchargeType !== null ? "grid gap-4 sm:grid-cols-3" : "grid gap-4 sm:grid-cols-2"}>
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
                      // Số tiền chỉ giữ chữ số (bỏ dấu chấm phân cách nghìn); phần trăm nhận số thập phân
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
              rows={3}
              value={values[fields.description]}
              onValueChange={(value) => set(fields.description, value)}
              placeholder={t(`dialog.placeholders.${contentLang}.description`)}
            />
            <AdminTextArea
              label={`${t("field.measurementGuide")} ${tLang(contentLang)}`}
              hint={t("dialog.guideHint")}
              rows={3}
              value={values[fields.guide]}
              onValueChange={(value) => set(fields.guide, value)}
              placeholder={t(`dialog.placeholders.${contentLang}.guide`)}
            />
          </div>

          {/* Hàng 4: hình minh họa vị trí đo đứng riêng ở dưới */}
          <AdminField label={t("field.guideImage")}>
            <AdminImageSlot
              value={values.guideImage}
              onChange={(url) => set("guideImage", url)}
              aspectClass="aspect-[3/4]"
              folder="size-charts"
              prepareFile={prepareGuideImage}
              dashedPlaceholder
              className="w-36"
            />
          </AdminField>
        </div>

        {/* Bảng mới chưa có hàng size nên chưa áp dụng được — chỉ bật / tắt khi sửa */}
        {!isNew && (
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#09090B]">{t("field.isActive")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">
                {hasRows ? t("field.isActiveHint") : t("field.isActiveEmpty")}
              </span>
            </span>
            <AdminSwitch
              checked={values.isActive}
              disabled={!hasRows}
              onChange={(checked) => set("isActive", checked)}
              label={t("field.isActive")}
            />
          </div>
        )}
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard !== null}
        onOpenChange={(nextOpen) => !nextOpen && setConfirmDiscard(null)}
        onConfirm={() => {
          if (confirmDiscard === "reset") {
            setValues(baseline);
            setNameError(false);
            setSurchargeError(false);
          } else {
            onOpenChange(false);
          }
        }}
      />

      <QuickCreateGroupDialog
        open={addGroupOpen}
        defaultGroup={values.group}
        onOpenChange={setAddGroupOpen}
        onCreated={(createdGroup) => {
          if (groupUsesSizeChart(createdGroup)) {
            handleGroupChange(createdGroup);
          }
          router.refresh();
        }}
      />
    </>
  );
}
