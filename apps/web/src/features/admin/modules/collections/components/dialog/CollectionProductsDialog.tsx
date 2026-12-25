"use client";

import { useState } from "react";
import { PackagePlus, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
} from "@/features/admin/core/ui";
import { type AdminCollectionProduct, type CollectionPickerProduct } from "../../types/collections.types";
import { CollectionProductsField } from "../editor/CollectionProductsField";

/**
 * Dialog quản lý sản phẩm trong bộ sưu tập — thêm sản phẩm, sắp xếp thứ tự hiển thị và đánh dấu nổi bật.
 * Lưu trực tiếp độc lập để tiến trình (điều kiện mở bán) cập nhật ngay lập tức.
 */
export function CollectionProductsDialog({
  open,
  onOpenChange,
  collectionId,
  initialProducts,
  productsById,
  allProducts,
  autoPushOosToBottom,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionId: string;
  initialProducts: AdminCollectionProduct[];
  productsById: Map<string, CollectionPickerProduct>;
  allProducts: CollectionPickerProduct[];
  autoPushOosToBottom: boolean;
  saving: boolean;
  onSave: (next: AdminCollectionProduct[]) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.collections");
  const [draft, setDraft] = useState<AdminCollectionProduct[]>(() => initialProducts.map((item) => ({ ...item })));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initialProducts);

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
        icon={PackagePlus}
        title={t("productsDialog.title")}
        description={t("editor.sections.productsHint")}
        size="2xl"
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
              onClick={handleSave}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        <CollectionProductsField
          collectionId={collectionId}
          value={draft}
          onChange={setDraft}
          productsById={productsById}
          allProducts={allProducts}
          autoPushOosToBottom={autoPushOosToBottom}
        />
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => setDraft(initialProducts.map((item) => ({ ...item })))}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
