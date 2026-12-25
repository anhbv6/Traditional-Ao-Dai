"use client";

import { useState, type FormEvent } from "react";
import { Pipette } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminCheckboxField,
  AdminDialog,
  AdminImageSlot,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createAttributeAction, updateAttributeAction } from "../../actions/attributes.actions";
import { type AttributeFormValues } from "../../schemas/attributes.schemas";
import { type AdminAttributeData, type AdminAttributeGroup, type AdminAttributeValue } from "../../types/attributes.types";
import {
  COLOR_FAMILIES,
  COLOR_FAMILY_HEX,
  COLOR_PRESETS_BY_FAMILY,
  type ColorFamily,
  type ColorPreset,
  localizedGroup,
  suggestColorFamily,
} from "../../utils/attributeMeta";
import { AttributeGroupEditorDialog } from "./AttributeGroupEditorDialog";

export type AttributeEditorTarget =
  | { type: "group"; group: AdminAttributeGroup | null }
  | { type: "value"; group: AdminAttributeGroup; value: AdminAttributeValue | null };

export interface AttributeEditorDialogProps {
  target: AttributeEditorTarget;
  onOpenChange: (open: boolean) => void;
  onSaved: (data: AdminAttributeData, targetGroupId?: string) => void;
}

const VALUE_LANG_FIELDS = {
  vi: { name: "name", description: "description" },
  en: { name: "nameEn", description: "descriptionEn" },
} as const satisfies Record<AdminContentLang, Record<string, keyof AttributeFormValues>>;

function initialValueForm(group: AdminAttributeGroup, value: AdminAttributeValue | null): AttributeFormValues {
  return {
    groupId: group.id,
    code: "",
    name: value?.name ?? "",
    nameEn: value?.nameEn ?? "",
    description: value?.description ?? "",
    descriptionEn: value?.descriptionEn ?? "",
    hex: value?.hex ?? (group.code === "COLOR" ? "#C0262D" : ""),
    family: value?.family ?? "",
    imageUrl: value?.imageUrl ?? "",
    isActive: value?.isActive ?? true,
  };
}

/** Form tạo / sửa giá trị thuộc tính con (màu, size, đặc tính) — toàn bộ mã do server tự sinh */
function ValueEditorForm({
  group,
  value,
  onOpenChange,
  onSaved,
}: {
  group: AdminAttributeGroup;
  value: AdminAttributeValue | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (data: AdminAttributeData) => void;
}) {
  const t = useTranslations("AdminPage.attributes");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale();
  const notify = useNotify();

  const [values, setValues] = useState(() => initialValueForm(group, value));
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [showErrors, setShowErrors] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isNew = value === null;
  const isColor = group.code === "COLOR";
  const isSize = group.code === "SIZE";
  const fields = VALUE_LANG_FIELDS[lang];
  const suggested = isColor ? suggestColorFamily(values.hex) : null;
  const effectiveFamily: ColorFamily | "" = values.family || (suggested ?? "");

  const isValidHex = /^#[0-9A-F]{6}$/i.test(values.hex);
  const currentPresets: ColorPreset[] = effectiveFamily ? COLOR_PRESETS_BY_FAMILY[effectiveFamily] ?? [] : [];

  const set = <K extends keyof AttributeFormValues>(key: K, next: AttributeFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: next }));

  /** Khi đổi mã HEX (gõ tay hoặc qua color picker native) */
  const handleHexChange = (nextHex: string) => {
    const formatted = nextHex.startsWith("#") ? nextHex : `#${nextHex}`;
    const upper = formatted.toUpperCase();
    const autoFamily = suggestColorFamily(upper);
    setValues((prev) => ({
      ...prev,
      hex: upper,
      family: autoFamily || prev.family,
    }));
  };

  /** Khi bấm chọn một họ màu trong 12 chấm màu */
  const handleSelectFamily = (family: ColorFamily) => {
    const presets = COLOR_PRESETS_BY_FAMILY[family];
    const first = presets?.[0];
    setValues((prev) => {
      const shouldAutoFillName = !prev.name.trim();
      return {
        ...prev,
        family,
        hex: first ? first.hex : prev.hex,
        name: shouldAutoFillName && first ? first.name : prev.name,
        nameEn: shouldAutoFillName && first ? first.nameEn : prev.nameEn,
      };
    });
  };

  /** Khi bấm vào một sắc thái màu gợi ý */
  const handleSelectPreset = (preset: ColorPreset) => {
    setValues((prev) => {
      const shouldAutoFillName = !prev.name.trim();
      return {
        ...prev,
        hex: preset.hex,
        name: shouldAutoFillName ? preset.name : prev.name,
        nameEn: shouldAutoFillName ? preset.nameEn : prev.nameEn,
      };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!values.name.trim()) {
      if (!isSize) setLang("vi");
      return;
    }
    setIsSaving(true);
    try {
      const payload = isSize
        ? {
            ...values,
            name: values.name.trim().toUpperCase(),
            nameEn: "",
            description: "",
            descriptionEn: "",
            code: "",
            family: "" as const,
          }
        : { ...values, code: "", family: effectiveFamily };

      const res = isNew
        ? await createAttributeAction(payload)
        : await updateAttributeAction({ ...payload, attributeId: value.id });
      if (!res.success) {
        notify.error(res.error, isNew ? "ATTRIBUTE_CREATE_FAILED" : "ATTRIBUTE_UPDATE_FAILED");
        return;
      }
      notify.success(isNew ? t("dialog.created") : t("dialog.updated"));
      onSaved(res.data);
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  const { name: groupLabel, description: groupDescription } = localizedGroup(group, locale);
  const dialogSize = isSize ? "md" : isColor ? "xl" : "lg";

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      title={
        isNew
          ? t("dialog.createTitle", { group: groupLabel.toLowerCase() })
          : t("dialog.editTitle", { name: value.name })
      }
      description={groupDescription || undefined}
      size={dialogSize}
      onSubmit={handleSubmit}
      bodyClassName="space-y-4"
      footer={
        <>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={isSaving} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {isSaving ? t("processing") : isNew ? t("dialog.create") : t("dialog.save")}
          </button>
        </>
      }
    >
      {isSize ? (
        /* Nhóm Kích thước: chỉ nhập ký hiệu size (XS, S, M, L, XL, 38...) — mã tự đồng bộ ở server */
        <AdminTextField
          autoFocus
          clearable
          required
          label={t("field.sizeLabel")}
          value={values.name}
          onValueChange={(next) => set("name", next.toUpperCase())}
          placeholder={t("placeholders.sizeLabel")}
          error={showErrors && !values.name.trim() ? t("dialog.sizeRequired") : undefined}
          inputClassName="font-mono uppercase"
        />
      ) : (
        <div key={lang} role="tabpanel" className="space-y-3.5">
          <AdminTextField
            autoFocus
            clearable
            required={lang === "vi"}
            label={`${t("field.name")} ${tLang(lang)}`}
            value={values[fields.name]}
            onValueChange={(next) => set(fields.name, next)}
            placeholder={t(`placeholders.${lang}.name`, { group: groupLabel.toLowerCase() })}
            error={lang === "vi" && showErrors && !values.name.trim() ? t("dialog.nameRequired") : undefined}
            languageSelector={{
              value: lang,
              languages: ADMIN_CONTENT_LANGS,
              label: t("dialog.langLabel"),
              onChange: setLang,
              missing: !values.nameEn ? { languages: ["en"], label: t("dialog.langLabel") } : undefined,
            }}
          />

          <AdminTextField
            label={`${t("field.description")} ${tLang(lang)}`}
            value={values[fields.description]}
            onValueChange={(next) => set(fields.description, next)}
            placeholder={t(`placeholders.${lang}.description`)}
          />

          {/* Ảnh tượng trưng tùy chọn — chỉ hiển thị cho đặc tính thiết kế */}
          {!isColor && (
            <div className="flex items-center gap-3.5 rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA]/60 p-3">
              <AdminImageSlot
                value={values.imageUrl}
                onChange={(url) => set("imageUrl", url)}
                folder="attributes"
                aspectClass="aspect-square"
                dashedPlaceholder
                placeholderText={t("field.imageUpload")}
                className="w-20 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#09090B]">
                  {t("field.image")}{" "}
                  <span className="font-normal text-[#71717A]">({t("field.optional")})</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("hints.image")}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Khối chọn màu gọn: Picker + HEX + 12 chấm họ màu nằm trên 1 hàng */}
      {isColor && (
        <div className="space-y-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3">
          {/* Hàng 1: Tiêu đề + Họ màu nhận diện */}
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#09090B]">{t("field.colorSection")}</span>
            {effectiveFamily ? (
              <span className="text-2xs text-[#71717A]">
                {t("field.family")}:{" "}
                <strong className="font-medium text-[#09090B]">{t(`family.${effectiveFamily}`)}</strong>
              </span>
            ) : null}
          </div>

          {/* Hàng 2: Color Picker + Input HEX + Dải 12 chấm họ màu trên cùng 1 hàng */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <AdminTooltip content={t("field.pickColor")}>
              <label
                htmlFor="attribute-color-picker"
                className="group/picker relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-black/10 shadow-2xs transition-transform hover:scale-105"
                style={{ background: isValidHex ? values.hex : "#C0262D" }}
              >
                <input
                  id="attribute-color-picker"
                  type="color"
                  value={isValidHex ? values.hex : "#C0262D"}
                  onChange={(e) => handleHexChange(e.target.value.toUpperCase())}
                  className="sr-only"
                />
                <div className="grid size-4.5 place-items-center rounded-full bg-black/30 text-white backdrop-blur-xs">
                  <Pipette size={10} aria-hidden />
                </div>
              </label>
            </AdminTooltip>

            <div className="relative shrink-0">
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-xs text-[#71717A]">
                #
              </span>
              <input
                type="text"
                value={values.hex.replace(/^#/, "")}
                onChange={(e) =>
                  handleHexChange(`#${e.target.value.replace(/[^0-9A-Fa-f]/g, "").slice(0, 6)}`.toUpperCase())
                }
                placeholder="C0262D"
                maxLength={6}
                aria-label={t("field.hex")}
                className="h-8 w-[84px] rounded-lg border border-[#E4E4E7] bg-white pl-5.5 pr-2 font-mono text-xs font-semibold uppercase text-[#09090B] outline-none transition-colors focus:border-[#18181B]"
              />
            </div>

            <div
              className="ml-auto flex items-center gap-1"
              role="radiogroup"
              aria-label={t("field.family")}
            >
              {COLOR_FAMILIES.map((family) => {
                const isSelected = effectiveFamily === family;
                return (
                  <AdminTooltip key={family} content={t(`family.${family}`)}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={t(`family.${family}`)}
                      onClick={() => handleSelectFamily(family)}
                      className={cn(
                        "relative grid size-5 shrink-0 cursor-pointer place-items-center rounded-full transition-transform hover:scale-110",
                        isSelected
                          ? "scale-105 ring-2 ring-[#18181B] ring-offset-1"
                          : "opacity-80 hover:opacity-100"
                      )}
                    >
                      <span
                        className="size-3.5 rounded-full border border-black/15 shadow-2xs"
                        style={{ background: COLOR_FAMILY_HEX[family] }}
                      />
                    </button>
                  </AdminTooltip>
                );
              })}
            </div>
          </div>

          {/* Hàng 3: Sắc thái gợi ý theo họ màu đang chọn */}
          <div className="border-t border-[#E4E4E7] pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-2xs text-[#71717A]">
              <span>{t("field.colorPresets")}:</span>
              <span className="truncate text-[#A1A1AA]">{t("hints.clickPreset")}</span>
            </div>
            {currentPresets.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {currentPresets.slice(0, 8).map((preset) => {
                  const isActive = values.hex.toUpperCase() === preset.hex.toUpperCase();
                  const presetName = lang === "en" ? preset.nameEn : preset.name;
                  return (
                    <AdminTooltip key={preset.hex} content={`${presetName} (${preset.hex})`}>
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={cn(
                          "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                          isActive
                            ? "border-[#18181B] bg-[#18181B] font-medium text-white shadow-2xs"
                            : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#A1A1AA] hover:bg-[#FAFAFA]"
                        )}
                      >
                        <span
                          className="size-2 shrink-0 rounded-full border border-black/10"
                          style={{ background: preset.hex }}
                        />
                        <span>{presetName}</span>
                      </button>
                    </AdminTooltip>
                  );
                })}
              </div>
            ) : (
              <div className="py-2 text-center text-2xs text-[#A1A1AA]">{t("hints.pickColorHint")}</div>
            )}
          </div>
        </div>
      )}

      {/* Trạng thái hiển thị */}
      <AdminCheckboxField
        checked={values.isActive}
        onChange={(checked) => set("isActive", checked)}
        label={t("field.isActive")}
        hint={t("hints.isActive")}
        className="pt-1"
      />
    </AdminDialog>
  );
}

/**
 * Dialog duy nhất tích hợp toàn bộ thao tác Tạo mới & Chỉnh sửa:
 * - Nhóm thuộc tính cha (group = null: tạo nhóm mới, group != null: sửa nhóm)
 * - Giá trị thuộc tính con (value = null: tạo giá trị mới, value != null: sửa giá trị)
 */
export function AttributeEditorDialog({ target, onOpenChange, onSaved }: AttributeEditorDialogProps) {
  if (target.type === "group") {
    return (
      <AttributeGroupEditorDialog
        key={target.group?.id ?? "new-group"}
        group={target.group}
        onOpenChange={onOpenChange}
        onSaved={onSaved}
      />
    );
  }

  return (
    <ValueEditorForm
      key={target.value?.id ?? `new-${target.group.id}`}
      group={target.group}
      value={target.value}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
    />
  );
}
