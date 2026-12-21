"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Pipette, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminImageSlot,
  AdminMultiSelect,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  COLOR_FAMILIES,
  COLOR_FAMILY_HEX,
  COLOR_PRESETS_BY_FAMILY,
  type ColorFamily,
  type ColorPreset,
  suggestColorFamily,
} from "@/features/admin/modules/attributes";
import { createMaterialColorAction } from "../../actions/materials.actions";
import { type MaterialColorImage, type MaterialColorOption } from "../../types/materials.types";

interface MaterialColorsFieldProps {
  colorIds: string[];
  colorImages?: MaterialColorImage[];
  availableColors: MaterialColorOption[];
  onChange: (colorIds: string[]) => void;
  onColorImagesChange?: (colorImages: MaterialColorImage[]) => void;
  onColorCreated?: (newColor: MaterialColorOption) => void;
}

/**
 * Trường cấu hình bảng màu của chất liệu vải:
 * - Chọn nhiều màu từ danh mục hệ thống bằng AdminMultiSelect có swatch trực quan
 * - Hiển thị danh sách chip màu đã chọn (cho phép xóa nhanh)
 * - Nút "+ Tạo màu mới" mở Dialog tạo giá trị màu mới tương đồng 100% với phân hệ Thuộc tính (Attributes)
 *   (AdminLangSwitch VI/EN, mã code tự sinh, bộ chọn màu Pipette, dải 12 chấm họ màu & gợi ý sắc thái màu).
 */
export function MaterialColorsField({
  colorIds,
  colorImages = [],
  availableColors,
  onChange,
  onColorImagesChange,
  onColorCreated,
}: MaterialColorsFieldProps) {
  const t = useTranslations("AdminPage.materials");
  const tAttr = useTranslations("AdminPage.attributes");
  const tLang = useTranslations("AdminPage.langSuffix");
  const notify = useNotify();
  const [isPending, startTransition] = useTransition();

  // State Dialog tạo màu mới
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [hex, setHex] = useState("#C0262D");
  const [family, setFamily] = useState<ColorFamily | "">("RED");
  const [nameError, setNameError] = useState(false);

  const selectedColors = colorIds
    .map((id) => availableColors.find((c) => c.id === id))
    .filter((c): c is MaterialColorOption => Boolean(c));

  const uploadedCount = selectedColors.filter((color) => {
    const entry = colorImages.find((ci) => ci.colorId === color.id);
    return Boolean(entry?.image || entry?.images?.[0]);
  }).length;

  const multiSelectOptions = availableColors.map((c) => ({
    value: c.id,
    label: c.name,
    colorHex: c.hex,
  }));

  const handleColorsChange = (nextColorIds: string[]) => {
    onChange(nextColorIds);
    if (onColorImagesChange) {
      const allowed = new Set(nextColorIds);
      onColorImagesChange(colorImages.filter((ci) => allowed.has(ci.colorId)));
    }
  };

  const handleRemoveColor = (idToRemove: string) => {
    handleColorsChange(colorIds.filter((id) => id !== idToRemove));
  };

  /** Mỗi màu chỉ có duy nhất 1 ảnh mẫu */
  const handleUpdateColorImage = (colorId: string, newUrl: string) => {
    if (!onColorImagesChange) return;

    if (!newUrl) {
      onColorImagesChange(colorImages.filter((ci) => ci.colorId !== colorId));
      return;
    }

    const exists = colorImages.some((ci) => ci.colorId === colorId);
    if (exists) {
      onColorImagesChange(
        colorImages.map((ci) =>
          ci.colorId === colorId ? { colorId, image: newUrl, images: [newUrl] } : ci
        )
      );
    } else {
      onColorImagesChange([...colorImages, { colorId, image: newUrl, images: [newUrl] }]);
    }
  };

  const suggestedFamily = suggestColorFamily(hex);
  const effectiveFamily: ColorFamily | "" = family || (suggestedFamily ?? "");
  const isValidHex = /^#[0-9A-F]{6}$/i.test(hex);
  const currentPresets: ColorPreset[] = effectiveFamily ? COLOR_PRESETS_BY_FAMILY[effectiveFamily] ?? [] : [];

  /** Khi đổi mã HEX (gõ tay hoặc qua color picker native) */
  const handleHexChange = (nextHex: string) => {
    const formatted = nextHex.startsWith("#") ? nextHex : `#${nextHex}`;
    const upper = formatted.toUpperCase();
    const autoFamily = suggestColorFamily(upper);
    setHex(upper);
    if (autoFamily) setFamily(autoFamily);
  };

  /** Khi bấm chọn một họ màu trong 12 chấm họ màu */
  const handleSelectFamily = (selectedFam: ColorFamily) => {
    const presets = COLOR_PRESETS_BY_FAMILY[selectedFam];
    const first = presets?.[0];
    const shouldAutoFillName = !name.trim();

    setFamily(selectedFam);
    if (first) {
      setHex(first.hex);
      if (shouldAutoFillName) {
        setName(first.name);
        setNameEn(first.nameEn);
      }
    }
  };

  /** Khi bấm vào một sắc thái màu gợi ý */
  const handleSelectPreset = (preset: ColorPreset) => {
    const shouldAutoFillName = !name.trim();
    setHex(preset.hex);
    if (shouldAutoFillName) {
      setName(preset.name);
      setNameEn(preset.nameEn);
    }
  };

  const resetDialogForm = () => {
    setName("");
    setNameEn("");
    setDescription("");
    setDescriptionEn("");
    setHex("#C0262D");
    setFamily("RED");
    setNameError(false);
    setLang("vi");
  };

  const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setLang("vi");
      setNameError(true);
      return;
    }
    if (!isValidHex) {
      notify.error(t("colors.hexInvalid"));
      return;
    }

    setConfirmCreate(true);
  };

  const handleConfirmCreate = () => {
    if (isPending) return;
    startTransition(async () => {
      const res = await createMaterialColorAction({
        name: name.trim(),
        nameEn: nameEn.trim() || undefined,
        description: description.trim() || undefined,
        descriptionEn: descriptionEn.trim() || undefined,
        hex,
        family: effectiveFamily || undefined,
      });

      if (!res.success) {
        notify.error(res.error);
        return;
      }

      notify.success(t("colors.createSuccess"));
      onColorCreated?.(res.data);
      onChange([...colorIds, res.data.id]);

      resetDialogForm();
      setConfirmCreate(false);
      setIsCreateOpen(false);
    });
  };

  return (
    <div className="space-y-3">
      <AdminMultiSelect
        value={colorIds}
        options={multiSelectOptions}
        onChange={handleColorsChange}
        placeholder={t("colors.placeholder")}
        summaryFormatter={(count) => t("colors.summary", { count })}
        footerAction={{
          label: t("colors.createButton"),
          icon: Plus,
          onSelect: () => setIsCreateOpen(true),
        }}
        className="w-full"
      />

      {/* Mỗi màu đã chọn hiển thị 1 thẻ gọn với đúng 1 ô upload ảnh mẫu tương ứng */}
      {selectedColors.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#09090B]">
              {t("colors.photosTitle", { uploaded: uploadedCount, total: selectedColors.length })}
            </span>
            <span className="text-2xs text-[#71717A]">{t("colors.photosHint")}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {selectedColors.map((color) => {
              const entry = colorImages.find((ci) => ci.colorId === color.id);
              const imageUrl = entry?.image || entry?.images?.[0] || "";

              return (
                <div
                  key={color.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#E4E4E7] bg-white p-2.5 shadow-2xs transition-colors hover:border-[#D4D4D8]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="size-3 shrink-0 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: color.hex }}
                        aria-hidden
                      />
                      <span className="truncate text-xs font-semibold text-[#09090B]">
                        {color.name}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveColor(color.id)}
                      className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-rose-600"
                      title={t("colors.removeColor", { name: color.name })}
                      aria-label={t("colors.removeColor", { name: color.name })}
                    >
                      <X size={12} aria-hidden />
                    </button>
                  </div>

                  <AdminImageSlot
                    value={imageUrl}
                    onChange={(url) => handleUpdateColorImage(color.id, url)}
                    aspectClass="aspect-square"
                    folder="general"
                    dashedPlaceholder
                    placeholderText={t("colors.addPhoto")}
                    replaceText={t("colors.changePhoto")}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dialog tạo màu mới tương đồng 100% với module Thuộc tính */}
      {isCreateOpen && (
        <AdminDialog
          open={isCreateOpen}
          onOpenChange={(open) => {
            if (isPending) return;
            setIsCreateOpen(open);
            if (!open) resetDialogForm();
          }}
          title={t("colors.dialogTitle")}
          description={t("colors.dialogDescription")}
          size="xl"
          onSubmit={handleCreateSubmit}
          bodyClassName="space-y-3.5"
          footer={
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setIsCreateOpen(false);
                  resetDialogForm();
                }}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {tAttr("cancel")}
              </button>
              <button
                type="submit"
                disabled={isPending || !name.trim()}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {isPending ? tAttr("processing") : t("colors.submitCreate")}
              </button>
            </>
          }
        >
          {/* Tên màu (server tự cấp mã trung lập CL-0001) */}
          <div key={lang} role="tabpanel">
            <AdminTextField
              autoFocus
              clearable
              required={lang === "vi"}
              label={`${tAttr("field.name")} ${tLang(lang)}`}
              value={lang === "vi" ? name : nameEn}
              onValueChange={(next) => {
                if (lang === "vi") {
                  setName(next);
                  setNameError(false);
                } else {
                  setNameEn(next);
                }
              }}
              placeholder={lang === "vi" ? t("colors.namePlaceholder") : t("colors.nameEnPlaceholder")}
              error={lang === "vi" && nameError ? tAttr("groupDialog.nameRequired") : undefined}
              languageSelector={{
                value: lang,
                languages: ADMIN_CONTENT_LANGS,
                label: tAttr("dialog.langLabel"),
                onChange: setLang,
                missing: !nameEn.trim() ? { languages: ["en"], label: tAttr("dialog.langLabel") } : undefined,
              }}
            />
          </div>

          {/* Mô tả ngắn gọn */}
          <AdminTextField
            label={`${tAttr("field.description")} ${tLang(lang)}`}
            value={lang === "vi" ? description : descriptionEn}
            onValueChange={(next) => {
              if (lang === "vi") setDescription(next);
              else setDescriptionEn(next);
            }}
            placeholder={t(lang === "vi" ? "colors.descriptionPlaceholderVi" : "colors.descriptionPlaceholderEn")}
          />

          {/* Khối chọn màu sắc chuyên nghiệp của Thiên Canh */}
          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 space-y-2.5">
            {/* Hàng 1: Tiêu đề + Họ màu nhận diện */}
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#09090B]">{tAttr("field.colorSection")}</span>
              {effectiveFamily ? (
                <span className="text-2xs text-[#71717A]">
                  {tAttr("field.family")}:{" "}
                  <strong className="font-medium text-[#09090B]">{tAttr(`family.${effectiveFamily}`)}</strong>
                </span>
              ) : null}
            </div>

            {/* Hàng 2: Color Picker + Input HEX + Dải 12 chấm họ màu trên cùng 1 hàng */}
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              {/* Ô bấm pick màu trực tiếp */}
              <AdminTooltip content={tAttr("field.pickColor")}>
                <label
                  htmlFor="material-color-picker"
                  className="group/picker relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-black/10 shadow-2xs transition-transform hover:scale-105"
                  style={{ background: isValidHex ? hex : "#C0262D" }}
                >
                  <input
                    id="material-color-picker"
                    type="color"
                    value={isValidHex ? hex : "#C0262D"}
                    onChange={(e) => handleHexChange(e.target.value.toUpperCase())}
                    className="sr-only"
                  />
                  <div className="grid size-4.5 place-items-center rounded-full bg-black/30 text-white backdrop-blur-xs">
                    <Pipette size={10} aria-hidden />
                  </div>
                </label>
              </AdminTooltip>

              {/* Ô nhập mã HEX gọn gàng */}
              <div className="relative shrink-0">
                <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-xs text-[#71717A]">
                  #
                </span>
                <input
                  type="text"
                  value={hex.replace(/^#/, "")}
                  onChange={(e) =>
                    handleHexChange(`#${e.target.value.replace(/[^0-9A-Fa-f]/g, "").slice(0, 6)}`.toUpperCase())
                  }
                  placeholder="C0262D"
                  maxLength={6}
                  aria-label={tAttr("field.hex")}
                  className="h-8 w-[84px] rounded-lg border border-[#E4E4E7] bg-white pl-5.5 pr-2 font-mono text-xs font-semibold uppercase text-[#09090B] outline-none transition-colors focus:border-[#18181B]"
                />
              </div>

              {/* Dải 12 chấm họ màu tròn trên cùng 1 hàng */}
              <div
                className="ml-auto flex items-center gap-1"
                role="radiogroup"
                aria-label={tAttr("field.family")}
              >
                {COLOR_FAMILIES.map((fam) => {
                  const isSelected = effectiveFamily === fam;
                  return (
                    <AdminTooltip key={fam} content={tAttr(`family.${fam}`)}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={tAttr(`family.${fam}`)}
                        onClick={() => handleSelectFamily(fam)}
                        className={cn(
                          "relative grid size-5 shrink-0 cursor-pointer place-items-center rounded-full transition-transform hover:scale-110",
                          isSelected
                            ? "scale-105 ring-2 ring-[#18181B] ring-offset-1"
                            : "opacity-80 hover:opacity-100"
                        )}
                      >
                        <span
                          className="size-3.5 rounded-full border border-black/15 shadow-2xs"
                          style={{ background: COLOR_FAMILY_HEX[fam] }}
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
                <span>{tAttr("field.colorPresets")}:</span>
                <span className="truncate text-[#A1A1AA]">{tAttr("hints.clickPreset")}</span>
              </div>
              {currentPresets.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {currentPresets.slice(0, 8).map((preset) => {
                    const isActive = hex.toUpperCase() === preset.hex.toUpperCase();
                    const presetName = lang === "en" ? preset.nameEn : preset.name;
                    return (
                      <AdminTooltip key={preset.hex} content={`${presetName} (${preset.hex})`}>
                        <button
                          type="button"
                          onClick={() => handleSelectPreset(preset)}
                          className={cn(
                            "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors",
                            isActive
                              ? "border-[#18181B] bg-[#18181B] text-white shadow-2xs font-medium"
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
                <div className="flex h-12 items-center justify-center text-2xs text-[#A1A1AA]">
                  {tAttr("hints.pickColorHint")}
                </div>
              )}
            </div>
          </div>
        </AdminDialog>
      )}
      {confirmCreate && (
        <AdminDialog
          open
          onOpenChange={(open) => !isPending && setConfirmCreate(open)}
          title={t("colors.confirmCreateTitle")}
          description={t("colors.dialogDescription")}
          size="sm"
          footer={
            <>
              <button type="button" disabled={isPending} onClick={() => setConfirmCreate(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>{t("cancel")}</button>
              <button type="button" disabled={isPending} onClick={handleConfirmCreate} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>{isPending ? t("processing") : t("colors.submitCreate")}</button>
            </>
          }
        >
          <p className="text-sm text-[#52525B]">{name}</p>
        </AdminDialog>
      )}
    </div>
  );
}
