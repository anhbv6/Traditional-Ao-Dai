"use client";

import { useState } from "react";
import { SlidersHorizontal, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminSwitch,
  AdminTextField,
} from "@/features/admin/core/ui";
import { type CollectionStatus } from "../../types/collections.types";
import { HOMEPAGE_COLLECTION_LIMIT } from "../../utils/collectionLifecycle";

export interface CollectionAdvancedDraft {
  showOnHomepage: boolean;
  homepageOrder: number;
  showInLookbook: boolean;
  autoPushOosToBottom: boolean;
}

function SwitchRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium text-[#09090B]", disabled && "text-[#71717A]")}>{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{hint}</p>}
      </div>
      <AdminSwitch checked={checked} disabled={disabled} onChange={onChange} label={label} className="mt-0.5" />
    </div>
  );
}

/**
 * Dialog tùy chọn nâng cao của bộ sưu tập — dùng công tắc `AdminSwitch` cho hiển thị trang chủ,
 * lưu trữ lookbook và sắp xếp sản phẩm hết hàng; lưu trực tiếp độc lập như dialog SEO.
 */
export function CollectionAdvancedDialog({
  open,
  onOpenChange,
  initialValue,
  status,
  homepageUsedByOthers,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: CollectionAdvancedDraft;
  status: CollectionStatus;
  homepageUsedByOthers: number;
  saving: boolean;
  onSave: (next: CollectionAdvancedDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.collections");
  const [draft, setDraft] = useState<CollectionAdvancedDraft>(() => ({ ...initialValue }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty =
    draft.showOnHomepage !== initialValue.showOnHomepage ||
    draft.homepageOrder !== initialValue.homepageOrder ||
    draft.showInLookbook !== initialValue.showInLookbook ||
    draft.autoPushOosToBottom !== initialValue.autoPushOosToBottom;

  const isArchived = status === "ARCHIVED";
  const homepageFull = !initialValue.showOnHomepage && homepageUsedByOthers >= HOMEPAGE_COLLECTION_LIMIT;
  const orderInvalid =
    !Number.isInteger(draft.homepageOrder) || draft.homepageOrder < 0 || draft.homepageOrder > 99;

  const handleOpenChange = (next: boolean) => {
    if (next || saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    if (orderInvalid) return;
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={SlidersHorizontal}
        title={t("advancedDialog.title")}
        description={t("advancedDialog.description")}
        size="md"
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
              disabled={!dirty || saving || orderInvalid}
              onClick={handleSave}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        <div className="divide-y divide-dashed divide-[#E4E4E7]">
          <div className="pb-4">
            <SwitchRow
              label={t("field.showOnHomepage")}
              hint={
                isArchived
                  ? t("field.homepageArchived")
                  : t("homepageUsage", {
                      used: homepageUsedByOthers + (draft.showOnHomepage ? 1 : 0),
                      limit: HOMEPAGE_COLLECTION_LIMIT,
                    })
              }
              checked={draft.showOnHomepage}
              disabled={isArchived || (homepageFull && !draft.showOnHomepage)}
              onChange={(showOnHomepage) => setDraft((prev) => ({ ...prev, showOnHomepage }))}
            />
            {draft.showOnHomepage && !isArchived && (
              <div className="mt-3 pl-0.5">
                <AdminTextField
                  type="number"
                  label={t("field.homepageOrder")}
                  hint={t("field.homepageOrderHint")}
                  size="sm"
                  min={0}
                  max={99}
                  value={Number.isNaN(draft.homepageOrder) ? "" : String(draft.homepageOrder)}
                  onValueChange={(raw) =>
                    setDraft((prev) => ({
                      ...prev,
                      homepageOrder: raw === "" ? 0 : Number.parseInt(raw, 10),
                    }))
                  }
                  error={orderInvalid ? t("advancedDialog.orderInvalid") : undefined}
                  fieldClassName="w-28"
                />
              </div>
            )}
          </div>

          <div className="py-4">
            <SwitchRow
              label={t("field.showInLookbook")}
              hint={t("field.lookbookHint")}
              checked={draft.showInLookbook}
              onChange={(showInLookbook) => setDraft((prev) => ({ ...prev, showInLookbook }))}
            />
          </div>

          <div className="pt-4">
            <SwitchRow
              label={t("field.autoPushOos")}
              hint={t("field.autoPushOosHint")}
              checked={draft.autoPushOosToBottom}
              onChange={(autoPushOosToBottom) => setDraft((prev) => ({ ...prev, autoPushOosToBottom }))}
            />
          </div>
        </div>
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => setDraft({ ...initialValue })}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
