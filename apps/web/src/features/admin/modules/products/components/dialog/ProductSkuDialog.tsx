"use client";

import { useMemo, useState } from "react";
import { Boxes, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type AdminAttributeGroup } from "@/features/admin/modules/attributes";
import { type AdminProductAttributeOption } from "../../types/products.types";
import { type ProductFormState } from "../../utils/productEditorForm";
import { type SizeAxis } from "../../utils/saleModes";
import { ProductSkuField } from "../editor/ProductSkuField";

export type ProductSkuDraft = Pick<
  ProductFormState,
  "basePrice" | "variants" | "colorImages" | "primaryColorId" | "images"
>;

/** Chuẩn hóa thứ tự thuộc tính để so sánh `dirty` chính xác tuyệt đối, không bao giờ lệch thứ tự key JSON */
function cloneSkuDraft(source: ProductSkuDraft): ProductSkuDraft {
  return {
    basePrice: source.basePrice,
    primaryColorId: source.primaryColorId,
    images: [...source.images],
    colorImages: source.colorImages.map((c) => ({ colorId: c.colorId, images: [...c.images] })),
    variants: source.variants.map((v) => ({ ...v })),
  };
}

/** Dialog quản lý Giá bán niêm yết, màu sắc, ảnh theo màu và bảng biến thể SKU tồn kho */
export function ProductSkuDialog({
  open,
  onOpenChange,
  initialValue,
  productCode,
  axis,
  colors,
  colorGroup,
  onColorCreated,
  stockUnit,
  lang,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: ProductSkuDraft;
  productCode: string;
  axis: SizeAxis;
  colors: AdminProductAttributeOption[];
  colorGroup: AdminAttributeGroup | null;
  onColorCreated?: (color: AdminProductAttributeOption) => void;
  stockUnit: "piece" | "meter" | null;
  lang: AdminContentLang;
  saving: boolean;
  onSave: (next: ProductSkuDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.products");
  const baseline = useMemo(() => cloneSkuDraft(initialValue), [initialValue]);
  const [draft, setDraft] = useState<ProductSkuDraft>(() => cloneSkuDraft(initialValue));
  const [pickedColorIds, setPickedColorIds] = useState<string[]>(() =>
    Array.from(new Set(initialValue.variants.flatMap((v) => (v.colorId ? [v.colorId] : []))))
  );
  const [resetVersion, setResetVersion] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const variantColorIds = Array.from(new Set(draft.variants.flatMap((v) => (v.colorId ? [v.colorId] : []))));
  const activeColors = Array.from(new Set([...pickedColorIds, ...variantColorIds]));
  const effectivePrimaryColorId = draft.primaryColorId ?? activeColors[0] ?? null;

  const handleOpenChange = (next: boolean) => {
    if (next || saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={Boxes}
        title={t("sections.pricing")}
        description={t("hints.pricingDesc")}
        size="5xl"
        footer={
          <>
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        <ProductSkuField
          key={`${resetVersion}-${axis.kind}-${axis.kind === "sized" ? axis.sizes.join(",") : ""}`}
          rows={draft.variants}
          onChange={(variants) => setDraft((prev) => ({ ...prev, variants }))}
          productCode={productCode}
          axis={axis}
          colors={colors}
          colorGroup={colorGroup}
          onColorCreated={onColorCreated}
          basePrice={draft.basePrice}
          onBasePriceChange={(basePrice) => setDraft((prev) => ({ ...prev, basePrice }))}
          stockUnit={stockUnit}
          lang={lang}
          pickedColorIds={pickedColorIds}
          onPickedColorIdsChange={setPickedColorIds}
          colorImages={draft.colorImages}
          onColorImagesChange={(colorImages) => setDraft((prev) => ({ ...prev, colorImages }))}
          primaryColorId={effectivePrimaryColorId}
          onPrimaryColorChange={(primaryColorId) => setDraft((prev) => ({ ...prev, primaryColorId }))}
          primaryImages={draft.images}
          onPrimaryImagesChange={(images) => setDraft((prev) => ({ ...prev, images }))}
        />
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => {
          setDraft(cloneSkuDraft(initialValue));
          setPickedColorIds(
            Array.from(new Set(initialValue.variants.flatMap((v) => (v.colorId ? [v.colorId] : []))))
          );
          setResetVersion((v) => v + 1);
        }}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
