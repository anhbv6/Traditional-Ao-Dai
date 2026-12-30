"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminTextField,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { CreateMaterialDialog } from "@/features/admin/modules/materials";
import {
  type AdminFabricRoll,
  type FabricColorOption,
  type FabricMaterialOption,
  type FabricProductOption,
  type FabricRollInput,
} from "../../types/fabrics.types";
import { buildFabricCode, parseMeters, suggestThreshold } from "../../utils/fabricStock";
import { FabricSwatchPreviewDialog } from "./FabricSwatchPreviewDialog";

interface FabricRollDialogProps {
  /** null = nhập cây vải mới */
  roll: AdminFabricRoll | null;
  materials: FabricMaterialOption[];
  colors?: FabricColorOption[];
  products?: FabricProductOption[];
  existingCodes: string[];
  /** Chất liệu chọn sẵn khi mở từ thẻ chất liệu */
  defaultMaterialId?: string;
  isSubmitting?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: FabricRollInput) => void;
}

/**
 * Nhập cây vải mới / sửa thông tin kho của cây vải.
 * Mã cây vải do server tự sinh nên không hiển thị ô nhập; chọn chất liệu (có thể thêm chất liệu mới ngay cuối select),
 * màu sắc, khổ vải và số mét nhập.
 */
export function FabricRollDialog({
  roll,
  materials,
  colors: _colors,
  existingCodes,
  defaultMaterialId,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
}: FabricRollDialogProps) {
  const t = useTranslations("AdminPage.fabrics");
  const tMat = useTranslations("AdminPage.materials");
  const locale = useLocale();
  const format = useFormatter();
  const [materialId, setMaterialId] = useState(
    roll?.materialId ??
      (materials.some((material) => material.id === defaultMaterialId && material.isActive)
        ? (defaultMaterialId ?? "")
        : "")
  );
  const [colorId, setColorId] = useState(roll?.colorId ?? "");
  const [widthRaw, setWidthRaw] = useState(roll?.widthCm ? String(roll.widthCm) : "");
  const [metersRaw, setMetersRaw] = useState("");
  const [thresholdRaw, setThresholdRaw] = useState(roll ? String(roll.lowStockThreshold) : "");
  const [showErrors, setShowErrors] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [addMaterialOpen, setAddMaterialOpen] = useState(false);

  const material = materials.find((item) => item.id === materialId);
  const localized = (item: { name: string; nameEn: string | null }) =>
    locale === "en" && item.nameEn ? item.nameEn : item.name;

  const selectedColor = _colors?.find((c) => c.id === colorId);
  const availableColors = materialId
    ? (_colors ?? []).filter((c) => material?.colorIds?.includes(c.id))
    : [];
  const inheritedImage =
    material?.colorImages?.find((ci) => ci.colorId === colorId)?.image ??
    material?.colorImages?.find((ci) => ci.colorId === colorId)?.images?.[0] ??
    material?.closeupImages?.[0] ??
    null;

  const code = roll?.code ?? buildFabricCode(existingCodes);
  const parsedWidth = widthRaw.trim() ? Number.parseInt(widthRaw, 10) : null;
  const widthCm = parsedWidth !== null && Number.isFinite(parsedWidth) ? parsedWidth : null;
  const thresholdSuggestion = suggestThreshold(material?.metersPerTop ?? null, material?.metersPerPants ?? null);
  const threshold = roll && thresholdRaw.trim() ? parseMeters(thresholdRaw) : thresholdSuggestion;
  const meters = roll ? roll.receivedMeters : parseMeters(metersRaw);

  const errors = {
    material: !material ? t("rollDialog.errors.material") : null,
    meters: meters === null || meters <= 0 ? t("rollDialog.errors.meters") : null,
    threshold: threshold === null || threshold < 0 ? t("rollDialog.errors.threshold") : null,
  };
  const isValid = Object.values(errors).every((error) => error === null);
  const shown = (key: keyof typeof errors) => (showErrors ? (errors[key] ?? undefined) : undefined);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setShowErrors(true);
    if (!isValid || !material || meters === null || threshold === null) return;

    onSubmit({
      materialId: material.id,
      colorId: colorId || null,
      code,
      widthCm,
      receivedMeters: meters,
      lowStockThreshold: threshold,
    });
  };

  return (
    <>
      <AdminDialog
        open
        onOpenChange={(next) => {
          if (!isSubmitting) onOpenChange(next);
        }}
        title={roll ? t("rollDialog.editTitle") : t("rollDialog.createTitle")}
        description={roll ? t("rollDialog.editDescription") : t("rollDialog.createDescription")}
        size="lg"
        onSubmit={handleSubmit}
        footer={
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button type="submit" disabled={isSubmitting} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {roll ? t("rollDialog.save") : t("rollDialog.create")}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label={t("rollDialog.field.material")} required error={shown("material")}>
            <AdminFilterSelect
              value={materialId}
              onChange={(nextMatId) => {
                setMaterialId(nextMatId);
                const nextMat = materials.find((m) => m.id === nextMatId);
                if (nextMat?.colorIds && nextMat.colorIds.length > 0) {
                  if (!nextMat.colorIds.includes(colorId)) {
                    setColorId(nextMat.colorIds[0]);
                  }
                } else {
                  setColorId("");
                }
              }}
              placeholder={t("rollDialog.placeholder.material")}
              invalid={Boolean(shown("material"))}
              keepOpen={addMaterialOpen}
              maxVisibleOptions={5}
              footerAction={{
                label: t("rollDialog.addMaterial"),
                icon: Plus,
                onSelect: () => setAddMaterialOpen(true),
              }}
              options={materials
                .filter((item) => item.isActive || item.id === roll?.materialId)
                .map((item) => ({ value: item.id, label: localized(item) }))}
              className="h-10 w-full"
            />
          </AdminField>

          <AdminField label={t("rollDialog.field.color")}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <AdminFilterSelect
                  value={colorId}
                  onChange={setColorId}
                  disabled={!materialId}
                  placeholder={
                    !materialId
                      ? t("rollDialog.selectMaterialFirst")
                      : availableColors.length === 0
                        ? t("rollDialog.noColorsForMaterial")
                        : t("rollDialog.placeholder.color")
                  }
                  emptyText={
                    !materialId ? t("rollDialog.selectMaterialFirst") : t("rollDialog.noColorsForMaterial")
                  }
                  options={availableColors.map((c) => ({
                    value: c.id,
                    label: (
                      <span className="flex items-center gap-2">
                        {c.hex && (
                          <span
                            aria-hidden
                            className="size-3 shrink-0 rounded-full border border-black/15 shadow-2xs"
                            style={{ backgroundColor: c.hex }}
                          />
                        )}
                        <span>{localized(c)}</span>
                      </span>
                    ),
                    text: localized(c),
                  }))}
                  className="h-10 w-full"
                />
              </div>
              {inheritedImage ? (
                <AdminTooltip content={t("rollDialog.swatchViewTooltip")}>
                  <button
                    type="button"
                    onClick={() => setPreviewImageUrl(inheritedImage)}
                    className="size-10 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-black/10 bg-[#FAFAFA] shadow-2xs transition-transform hover:scale-105 hover:ring-2 hover:ring-[#18181B]"
                    aria-label={t("rollDialog.swatchViewTooltip")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Preview ảnh mẫu vải kế thừa từ chất liệu */}
                    <img src={inheritedImage} alt="" className="size-full object-cover" />
                  </button>
                </AdminTooltip>
              ) : selectedColor?.hex ? (
                <span
                  className="size-10 shrink-0 rounded-xl border border-black/10 shadow-2xs"
                  style={{ backgroundColor: selectedColor.hex }}
                />
              ) : null}
            </div>
          </AdminField>

          <AdminTextField
            label={tMat("field.widthCm")}
            hint={t("rollDialog.hint.widthCm")}
            value={widthRaw}
            onValueChange={(val) => setWidthRaw(val.replace(/[^0-9]/g, ""))}
            placeholder={tMat("placeholders.widthCm")}
            inputMode="numeric"
            suffix={<span className="pr-1 font-mono text-xs text-[#71717A]">cm</span>}
          />

          {!roll ? (
            <AdminTextField
              required
              label={t("rollDialog.field.meters")}
              hint={widthCm ? t("rollDialog.hint.meters", { width: widthCm }) : undefined}
              value={metersRaw}
              onValueChange={(val) => setMetersRaw(val.replace(/[^0-9.,]/g, ""))}
              placeholder={t("rollDialog.placeholder.meters")}
              error={shown("meters")}
              inputMode="decimal"
              suffix={<span className="pr-1 font-mono text-xs text-[#71717A]">m</span>}
            />
          ) : (
            <AdminTextField
              label={t("rollDialog.field.threshold")}
              hint={t("rollDialog.hint.threshold", { meters: format.number(thresholdSuggestion) })}
              value={thresholdRaw}
              onValueChange={(val) => setThresholdRaw(val.replace(/[^0-9.,]/g, ""))}
              placeholder={String(thresholdSuggestion)}
              error={shown("threshold")}
              inputMode="decimal"
              suffix={<span className="pr-1 font-mono text-xs text-[#71717A]">m</span>}
            />
          )}
        </div>

        {previewImageUrl && (
          <FabricSwatchPreviewDialog
            imageUrl={previewImageUrl}
            onClose={() => setPreviewImageUrl(null)}
          />
        )}
      </AdminDialog>

      {addMaterialOpen && <CreateMaterialDialog onOpenChange={setAddMaterialOpen} />}
    </>
  );
}
