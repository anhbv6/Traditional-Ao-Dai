"use client";

import { useRef, useState, useTransition, type ChangeEvent, type ReactNode } from "react";
import { Activity, ChevronRight, Loader2, Palette, Ruler, ShieldCheck, SlidersHorizontal, Trash2, Undo2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { MATERIAL_STATUSES, materialReadinessIssues } from "@repo/shared/materials";
import { compressClientImage, uploadImageApi } from "@/features/upload";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminFilterSelect,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  ADMIN_CONTENT_LANGS,
  AdminDetailHeader,
  AdminDialog,
  AdminInfoTip,
  AdminLangSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { deleteMaterialAction, updateMaterialAction } from "../../actions/materials.actions";
import { type MaterialFormValues } from "../../schemas/materials.schemas";
import { type AdminMaterialDetail } from "../../types/materials.types";
import {
  CARE_CODES,
  CARE_ICONS,
  MATERIAL_METRICS,
  MAX_CLOSEUP_IMAGES,
  SEASONS,
  SEASON_ICONS,
  compositionTotal,
  topsFromRolls,
} from "../../utils/materialMeta";
import { CareLabel } from "../shared/CareLabel";
import { CompositionBar } from "../shared/CompositionBar";
import { MaterialStatusBadge } from "../shared/MaterialStatusBadge";
import { MetricScale } from "../shared/MetricBars";
import { MaterialColorsField } from "./MaterialColorsField";
import { MaterialCompositionField } from "./MaterialCompositionField";
import { MaterialVideoField } from "./MaterialVideoField";
import { MaterialPreviewGallery } from "./MaterialPreviewGallery";
import { MaterialProcessField } from "./MaterialProcessField";

type ContentLang = AdminContentLang;
type MaterialOption = "colors" | "yield" | "care" | "metrics" | "advanced" | "video";

function getOptionPatch(option: MaterialOption, values: MaterialFormValues): Partial<MaterialFormValues> {
  switch (option) {
    case "colors": return { colorIds: values.colorIds, colorImages: values.colorImages };
    case "yield": return { widthCm: values.widthCm, metersPerTop: values.metersPerTop, metersPerPants: values.metersPerPants };
    case "care": return { careCodes: values.careCodes, careNote: values.careNote, careNoteEn: values.careNoteEn };
    case "metrics": return { metrics: values.metrics, seasons: values.seasons };
    case "advanced": return { status: values.status };
    case "video": return { videoUrl: values.videoUrl };
  }
}

/** Trường văn bản theo ngôn ngữ — cột gốc tiếng Việt, cột `En` cho tiếng Anh */
const LANG_FIELDS = {
  vi: { name: "name", origin: "origin", description: "description", careNote: "careNote" },
  en: { name: "nameEn", origin: "originEn", description: "descriptionEn", careNote: "careNoteEn" },
} as const satisfies Record<ContentLang, Record<string, keyof MaterialFormValues>>;

function toFormValues(material: AdminMaterialDetail): MaterialFormValues {
  return {
    code: material.code,
    name: material.name,
    nameEn: material.nameEn ?? "",
    origin: material.origin ?? "",
    originEn: material.originEn ?? "",
    description: material.description ?? "",
    descriptionEn: material.descriptionEn ?? "",
    colorIds: material.colorIds ?? [],
    colorImages: material.colorImages ?? [],
    composition: material.composition,
    processSteps: material.processSteps,
    closeupImages: material.closeupImages,
    videoUrl: material.videoUrl ?? "",
    metrics: material.metrics,
    seasons: material.seasons,
    careCodes: material.careCodes,
    careNote: material.careNote ?? "",
    careNoteEn: material.careNoteEn ?? "",
    widthCm: material.widthCm,
    metersPerTop: material.metersPerTop,
    metersPerPants: material.metersPerPants,
    status: material.status,
  };
}

function Card({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      <header className="px-4 py-4 sm:px-5">
        <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Ô số có đơn vị ở cuối (m, cm) */
function UnitInput({
  label,
  value,
  onChange,
  unit,
  step,
  placeholder,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  unit: string;
  step: number;
  placeholder: string;
}) {
  return (
    <AdminTextField
      type="number"
      label={label}
      min={0}
      step={step}
      value={value === null ? "" : String(value)}
      onValueChange={(next) => onChange(next === "" ? null : Number(next))}
      placeholder={placeholder}
      suffix={<span className="text-xs text-[#A1A1AA]">{unit}</span>}
      inputClassName="font-mono tabular-nums"
    />
  );
}

/**
 * Màn chi tiết chất liệu vải: thông tin vải (nhận diện, thành phần sợi, ảnh cận/video, định mức vải) →
 * thanh đo vật lý & mùa → quy trình → bảo quản (nhãn may xem trước). Cột phải: mẫu vải, trạng thái và kho vải theo chất liệu.
 */
export function MaterialEditor({ initialMaterial }: { initialMaterial: AdminMaterialDetail }) {
  const t = useTranslations("AdminPage.materials");
  const tLang = useTranslations("AdminPage.langSuffix");
  const format = useFormatter();
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();
  const [material, setMaterial] = useState(initialMaterial);
  const [availableColors, setAvailableColors] = useState(initialMaterial.availableColors ?? []);
  const [values, setValues] = useState(() => toFormValues(initialMaterial));
  const [baseline, setBaseline] = useState(values);
  const [lang, setLang] = useState<ContentLang>(locale === "en" ? "en" : "vi");
  const [isSaving, setIsSaving] = useState(false);
  const [isNavigating, startTransition] = useTransition();
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [activeOption, setActiveOption] = useState<MaterialOption | null>(null);
  const [optionValues, setOptionValues] = useState(values);
  const [confirmOptionSave, setConfirmOptionSave] = useState(false);
  const [confirmOptionDiscard, setConfirmOptionDiscard] = useState<"reset" | "close" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  const fields = LANG_FIELDS[lang];
  const isDirty = JSON.stringify(values) !== JSON.stringify(baseline);
  const compositionOk = values.composition.length === 0 || compositionTotal(values.composition) === 100;
  const totalMeters = material.rolls.reduce((sum, roll) => sum + roll.remainingMeters, 0);
  const tops = topsFromRolls(material.rolls, optionValues.metersPerTop);
  const perSet =
    optionValues.metersPerTop !== null && optionValues.metersPerPants !== null ? optionValues.metersPerTop + optionValues.metersPerPants : null;
  const busy = isSaving || isDeleting || isNavigating || isUploadingImages;
  const optionDirty = activeOption !== null && JSON.stringify(getOptionPatch(activeOption, optionValues)) !== JSON.stringify(getOptionPatch(activeOption, baseline));
  const statusIssues = materialReadinessIssues(baseline, optionValues.status);
  const optionBlocked = activeOption === "advanced" && statusIssues.length > 0;
  const options = [
    { key: "colors", icon: Palette, title: t("options.colors"), summary: t("colors.summary", { count: baseline.colorIds.length }) },
    { key: "yield", icon: Ruler, title: t("options.yield"), summary: `${format.number(totalMeters)} ${t("stock.meters", { rolls: material.rolls.length })}` },
    { key: "care", icon: ShieldCheck, title: t("options.care"), summary: t("options.careSummary", { count: baseline.careCodes.length }) },
    { key: "metrics", icon: Activity, title: t("options.metrics"), summary: t("options.metricsSummary", { count: Object.values(baseline.metrics).filter((value) => value !== null).length }) },
    { key: "advanced", icon: SlidersHorizontal, title: t("options.advanced"), summary: t(`status.${baseline.status}`) },
  ] as const;
  const setOption = <K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) =>
    setOptionValues((previous) => ({ ...previous, [key]: value }));
  const openOption = (option: MaterialOption) => {
    setOptionValues(baseline);
    setActiveOption(option);
  };
  const closeOption = () => {
    if (busy) return;
    if (optionDirty) setConfirmOptionDiscard("close");
    else setActiveOption(null);
  };

  const set = <K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleAddImages = () => {
    if (!busy && values.closeupImages.length < MAX_CLOSEUP_IMAGES) imageInputRef.current?.click();
  };

  const handleImageFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const room = Math.max(0, MAX_CLOSEUP_IMAGES - values.closeupImages.length);
    const files = Array.from(event.target.files ?? []).slice(0, room);
    event.target.value = "";
    if (busy || files.length === 0) return;

    setIsUploadingImages(true);
    const urls: string[] = [];
    try {
      for (const file of files) {
        const prepared = await compressClientImage(file);
        if (!prepared.success) {
          notify.error(prepared.error, "IMAGE_UPLOAD_FAILED");
          continue;
        }
        const res = await uploadImageApi(prepared.file, "general");
        urls.push(res.data.url);
      }
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      if (urls.length > 0) {
        setValues((previous) => ({ ...previous, closeupImages: [...previous.closeupImages, ...urls].slice(0, MAX_CLOSEUP_IMAGES) }));
      }
      setIsUploadingImages(false);
    }
  };
  const toggleIn = <T extends string>(list: T[], item: T, order: readonly T[]) =>
    (list.includes(item) ? list.filter((value) => value !== item) : [...list, item]).sort(
      (a, b) => order.indexOf(a) - order.indexOf(b)
    );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (!values.name.trim()) {
      setLang("vi");
      notify.error("MATERIAL_NAME_REQUIRED", "MATERIAL_UPDATE_FAILED");
      return;
    }
    if (!busy && isDirty) setConfirmSave(true);
  };

  const handleSave = async () => {
    if (busy) return;
    setIsSaving(true);
    try {
      const res = await updateMaterialAction({ ...values, materialId: material.id, section: "main" });
      if (!res.success) {
        notify.error(res.error, "MATERIAL_UPDATE_FAILED");
        return;
      }
      notify.success(t("editor.saved"));
      const next = toFormValues(res.data);
      setMaterial(res.data);
      setValues(next);
      setBaseline(next);
      setConfirmSave(false);
      startTransition(() => router.push("/admin/catalog/materials"));
    } catch (error) {
      notify.error(error, "MATERIAL_UPDATE_FAILED");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveOption = async () => {
    if (busy || activeOption === null || !optionDirty || optionBlocked) return;
    setIsSaving(true);
    try {
      const res = await updateMaterialAction({ ...baseline, ...getOptionPatch(activeOption, optionValues), materialId: material.id, section: activeOption });
      if (!res.success) {
        notify.error(res.error, "MATERIAL_UPDATE_FAILED");
        return;
      }
      const next = toFormValues(res.data);
      setMaterial(res.data);
      setBaseline(next);
      setValues((previous) => ({ ...previous, ...getOptionPatch(activeOption, next) }));
      setConfirmOptionSave(false);
      setActiveOption(null);
      notify.success(t("editor.saved"));
    } catch (error) {
      notify.error(error, "MATERIAL_UPDATE_FAILED");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setIsDeleting(true);
    try {
      const res = await deleteMaterialAction({ materialId: material.id });
      if (!res.success) {
        notify.error(res.error, "MATERIAL_DELETE_FAILED");
        return;
      }
      notify.success(t("delete.success"));
      setConfirmDelete(false);
      setBaseline(values);
      startTransition(() => router.push("/admin/catalog/materials"));
    } catch (error) {
      notify.error(error, "MATERIAL_DELETE_FAILED");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <AdminDetailHeader
        isDirty={isDirty || optionDirty}
        backHref="/admin/catalog/materials"
        backLabel={t("editor.back")}
        title={values.name || material.name}
        badge={<MaterialStatusBadge status={baseline.status} />}
        actions={
          <>
            {isDirty && (
              <button type="button" disabled={busy} onClick={() => setConfirmDiscard(true)} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            {material.canDelete && (
              <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <Trash2 size={15} aria-hidden /> {t("delete.open")}
              </button>
            )}
            <button type="submit" disabled={!isDirty || busy} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? t("processing") : t("editor.save")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">

          <Card title={t("sections.identity")} description={t("sections.identityDescription")}>
              <div className="space-y-3">
                <AdminTextField
                  key={`name-${lang}`}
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <AdminTextArea
                    key={`origin-${lang}`}
                    label={`${t("field.origin")} ${tLang(lang)}`}
                    value={values[fields.origin]}
                    onValueChange={(value) => set(fields.origin, value)}
                    placeholder={t(`placeholders.${lang}.origin`)}
                    rows={4}
                    maxLength={120}
                  />
                  <AdminTextArea
                    key={`description-${lang}`}
                    label={`${t("field.description")} ${tLang(lang)}`}
                    value={values[fields.description]}
                    onValueChange={(value) => set(fields.description, value)}
                    placeholder={t(`placeholders.${lang}.description`)}
                    rows={4}
                    maxLength={1000}
                  />
                </div>
              </div>
          </Card>

          <Card title={t("field.composition")} description={t("hints.composition")}>
            <MaterialCompositionField
              items={values.composition}
              onChange={(items) => set("composition", items)}
            />
          </Card>

          <Card title={t("sections.process")} description={t("hints.process")}>
            <MaterialProcessField
              steps={values.processSteps}
              onChange={(steps) => set("processSteps", steps)}
              lang={lang}
              inputClassName={ADMIN_INPUT_CLASS}
            />
          </Card>

        </div>

        <AdminRightRailSlot>
          <aside className="w-full space-y-5">
            <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
              <MaterialPreviewGallery
                images={values.closeupImages}
                code={values.code}
                onAddImages={handleAddImages}
                onRemoveImage={(index) => setValues((previous) => ({ ...previous, closeupImages: previous.closeupImages.filter((_, imageIndex) => imageIndex !== index) }))}
                onOpenVideo={() => openOption("video")}
                isUploading={isUploadingImages}
                disabled={busy}
              />
              <div className="space-y-2.5 px-4 pb-3 pt-2">
                <div>
                  <p className="truncate text-body font-semibold text-[#09090B]">{values[fields.name] || values.name}</p>
                  <p className="truncate text-xs text-[#71717A]">{values[fields.origin] || t("card.noOrigin")}</p>
                </div>
                <CompositionBar items={values.composition} />
                {!compositionOk && <p className="text-xs text-amber-700">{t("composition.notFull")}</p>}

                <div className="border-t border-dashed border-[#E4E4E7] pt-3">
                  <h2 className="mb-2 text-sm font-semibold text-[#09090B]">{t("options.title")}</h2>
                  <div className="divide-y divide-dashed divide-[#E4E4E7]">
                    {options.map(({ key, icon: Icon, title, summary }) => (
                      <button key={key} type="button" disabled={busy} onClick={() => openOption(key)} className="group flex w-full cursor-pointer items-center gap-3 rounded-md py-2 text-left hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-50">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] text-[#71717A]"><Icon size={15} aria-hidden /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-[#09090B]">{title}</span>
                          <span className="block truncate text-xs text-[#71717A]">{summary}</span>
                        </span>
                        <ChevronRight size={16} className="shrink-0 text-[#A1A1AA]" aria-hidden />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={handleImageFiles} />

      <AdminConfirmDiscardDialog open={confirmDiscard} onOpenChange={setConfirmDiscard} onConfirm={() => setValues(baseline)} />
      {activeOption && (
        <AdminDialog open onOpenChange={(open) => !open && closeOption()} title={activeOption === "video" ? t("field.videoUrl") : options.find(({ key }) => key === activeOption)?.title} size="lg"
          footer={
            <>
              {optionDirty && <button type="button" disabled={busy} onClick={() => setConfirmOptionDiscard("reset")} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}><Undo2 size={15} aria-hidden /> {t("editor.discard")}</button>}
              <button type="button" disabled={!optionDirty || busy || optionBlocked} onClick={() => setConfirmOptionSave(true)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>{t("editor.save")}</button>
            </>
          }
        >
          <div className="space-y-5">
            {activeOption === "video" && <MaterialVideoField videoUrl={optionValues.videoUrl} onVideoUrlChange={(url) => setOption("videoUrl", url)} />}
            {activeOption === "colors" && (
              <div className="space-y-3">
                <div className="mb-2 flex items-center gap-1.5">
                  <h3 className="text-sm font-semibold text-[#09090B]">
                    {t("field.colors")}
                  </h3>
                  <AdminInfoTip content={t("hints.colors")} />
                </div>
                <MaterialColorsField
                  colorIds={optionValues.colorIds}
                  colorImages={optionValues.colorImages}
                  availableColors={availableColors}
                  onChange={(colorIds) => setOption("colorIds", colorIds)}
                  onColorImagesChange={(colorImages) => setOption("colorImages", colorImages)}
                  onColorCreated={(newColor) =>
                    setAvailableColors((prev) => [...prev, newColor])
                  }
                />
              </div>

            )}
            {activeOption === "yield" && (
              <>
              {/* 3. Định mức vải cắt may */}
              <div className="space-y-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#09090B]">
                    {t("sections.yield")}
                    <AdminInfoTip content={t("hints.yield")} />
                  </h3>
                  {perSet !== null && (
                    <span className="font-mono text-xs font-medium text-[#52525B]">
                      {t("yield.perSet", { meters: format.number(Math.round(perSet * 100) / 100) })}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  <UnitInput
                    label={t("field.widthCm")}
                    value={optionValues.widthCm}
                    onChange={(value) => setOption("widthCm", value === null ? null : Math.round(value))}
                    unit="cm"
                    step={1}
                    placeholder={t("placeholders.widthCm")}
                  />
                  <UnitInput
                    label={t("field.metersPerTop")}
                    value={optionValues.metersPerTop}
                    onChange={(value) => setOption("metersPerTop", value)}
                    unit="m"
                    step={0.1}
                    placeholder={t("placeholders.meters")}
                  />
                  <UnitInput
                    label={t("field.metersPerPants")}
                    value={optionValues.metersPerPants}
                    onChange={(value) => setOption("metersPerPants", value)}
                    unit="m"
                    step={0.1}
                    placeholder={t("placeholders.meters")}
                  />
                </div>
              </div>

            <section className="border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="mb-3 text-lg font-semibold text-[#09090B]">{t("stock.title")}</h2>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#FAFAFA] px-3 py-2.5">
                  <p className="font-mono text-xl font-semibold tabular-nums text-[#09090B]">{format.number(totalMeters)}</p>
                  <p className="text-xs text-[#71717A]">{t("stock.meters", { rolls: material.rolls.length })}</p>
                </div>
                <div className="rounded-lg bg-[#FAFAFA] px-3 py-2.5">
                  <p className="font-mono text-xl font-semibold tabular-nums text-[#09090B]">{tops ?? "—"}</p>
                  <p className="text-xs text-[#71717A]">{t("stock.tops")}</p>
                </div>
              </div>
              {tops === null && <p className="mt-2 text-2xs text-[#A1A1AA]">{t("stock.needYield")}</p>}
              {material.rolls.length > 0 ? (
                <ul className="mt-3 divide-y divide-dashed divide-[#E4E4E7] border-t border-dashed border-[#E4E4E7]">
                  {material.rolls.map((roll) => (
                    <li key={roll.id} className="flex items-center gap-2 py-2 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[#09090B]">{roll.name}</span>
                        <span className="block font-mono text-2xs text-[#71717A]">{roll.code}</span>
                      </span>
                      <span
                        className={cn(
                          "font-mono text-sm tabular-nums",
                          roll.isLow ? "font-semibold text-rose-600" : "text-[#09090B]"
                        )}
                      >
                        {format.number(roll.remainingMeters)} m
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-[#71717A]">{t("stock.empty")}</p>
              )}
            </section>
              </>
            )}
            {activeOption === "metrics" && (
              <>
            <div className="space-y-4">
              {MATERIAL_METRICS.map((key) => (
                <div key={key} className="grid items-center gap-2 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
                  <span className="text-sm font-medium text-[#3F3F46]">{t(`metrics.${key}.label`)}</span>
                  <div className="min-w-0">
                    <MetricScale
                      value={optionValues.metrics[key]}
                      onChange={(value) => setOption("metrics", { ...optionValues.metrics, [key]: value })}
                      label={t(`metrics.${key}.label`)}
                    />
                    <div className="mt-1 flex justify-between text-2xs text-[#A1A1AA]">
                      <span>{t(`metrics.${key}.low`)}</span>
                      <span>{t(`metrics.${key}.high`)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid items-center gap-2 border-t border-dashed border-[#E4E4E7] pt-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
              <span className="text-sm font-medium text-[#3F3F46]">{t("field.seasons")}</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SEASONS.map((season) => {
                  const Icon = SEASON_ICONS[season];
                  const on = optionValues.seasons.includes(season);
                  return (
                    <button
                      key={season}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setOption("seasons", toggleIn(optionValues.seasons, season, SEASONS))}
                      className={cn(
                        "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors",
                        on
                          ? "border-[#18181B] bg-[#18181B] text-white"
                          : "border-[#E4E4E7] text-[#52525B] hover:border-[#A1A1AA]"
                      )}
                    >
                      <Icon size={15} aria-hidden /> {t(`season.${season}`)}
                    </button>
                  );
                })}
              </div>
            </div>
              </>
            )}
            {activeOption === "care" && (
            <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_220px]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CARE_CODES.map((code) => {
                    const Icon = CARE_ICONS[code];
                    const on = optionValues.careCodes.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setOption("careCodes", toggleIn(optionValues.careCodes, code, CARE_CODES))}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors",
                          on
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-[#E4E4E7] text-[#3F3F46] hover:border-[#A1A1AA]"
                        )}
                      >
                        <Icon size={15} className="shrink-0" aria-hidden />
                        <span className="leading-tight">{t(`careCode.${code}`)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <AdminLangSwitch value={lang} onChange={setLang} label={t("editor.langLabel")} />
                </div>
                <AdminTextArea
                  key={`care-${lang}`}
                  label={`${t("field.careNote")} ${tLang(lang)}`}
                  value={optionValues[fields.careNote]}
                  onValueChange={(value) => setOption(fields.careNote, value)}
                  rows={2}
                  placeholder={t(`placeholders.${lang}.careNote`)}
                />
              </div>
              <div className="max-w-xs">
                <p className="mb-2 text-xs text-[#71717A]">{t("care.labelPreview")}</p>
                <CareLabel codes={optionValues.careCodes} note={optionValues[fields.careNote]} />
              </div>
            </div>
            )}
            {activeOption === "advanced" && (
              <div className="space-y-4">
                <AdminFilterSelect
                  label={t("filterStatus")}
                  value={optionValues.status}
                  onChange={(status) => setOption("status", status)}
                  options={MATERIAL_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
                />
                <p className="text-sm text-[#52525B]">{t(`lifecycle.${optionValues.status}`)}</p>
                {statusIssues.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    <p className="font-medium">{t("lifecycle.missing")}</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                      {statusIssues.map((issue) => <li key={issue}>{t(`lifecycle.requirements.${issue}`)}</li>)}
                    </ul>
                    <p className="mt-2 text-xs">{t("lifecycle.saveFirst")}</p>
                  </div>
                )}
                </div>
            )}
          </div>
        </AdminDialog>
      )}
      <AdminConfirmDiscardDialog open={confirmOptionDiscard !== null} onOpenChange={(open) => !open && setConfirmOptionDiscard(null)}
        onConfirm={() => {
          if (confirmOptionDiscard === "close") setActiveOption(null);
          else setOptionValues(baseline);
        }}
      />
      {(confirmSave || confirmOptionSave) && (
        <AdminDialog open onOpenChange={(open) => {
          if (!busy && !open) {
            setConfirmSave(false);
            setConfirmOptionSave(false);
          }
        }}
          title={t("editor.confirmSaveTitle")} description={t(confirmOptionSave ? "options.confirmSave" : "editor.confirmSaveDescription")} size="sm"
          footer={
            <>
              <button type="button" disabled={busy} onClick={() => { setConfirmSave(false); setConfirmOptionSave(false); }} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>{t("cancel")}</button>
              <button type="button" disabled={busy} onClick={confirmOptionSave ? handleSaveOption : handleSave} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>{t("editor.save")}</button>
            </>
          }
        >
          {isSaving && <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-white/85"><Loader2 className="size-7 animate-spin text-[#18181B]" aria-hidden /><span className="sr-only">{t("editor.saving")}</span></div>}
        </AdminDialog>
      )}
      {isNavigating && <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-white/80"><Loader2 className="size-7 animate-spin text-[#18181B]" aria-hidden /><span className="sr-only">{t("processing")}</span></div>}

      {confirmDelete && (
        <AdminDialog
          open
          onOpenChange={(open) => !busy && setConfirmDelete(open)}
          icon={Trash2}
          tone="danger"
          title={t("delete.title")}
          description={t("delete.description", { name: material.name })}
          footer={
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
                {isDeleting ? t("processing") : t("delete.confirm")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#52525B]">{t("delete.body")}</p>
        </AdminDialog>
      )}
    </form>
  );
}
