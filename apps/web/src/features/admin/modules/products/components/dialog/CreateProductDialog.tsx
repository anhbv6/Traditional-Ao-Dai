"use client";

import { useState, type FormEvent } from "react";
import { Check, Shirt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminInfoTip,
  AdminTextField,
  AdminTooltip,
  AdminUnsavedChangesDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createProductAction } from "../../actions/products.actions";
import { type AdminProductCategory } from "../../types/products.types";
import { SALE_MODES, SALE_MODE_ICONS, allowedSaleModes, type SaleMode } from "../../utils/saleModes";

/**
 * Dialog tạo nhanh sản phẩm (đồng bộ hoàn toàn với ProductSaleModeDialog & CreateCollectionDialog):
 * - Tên sản phẩm tích hợp bộ chuyển ngôn ngữ VI / EN ngay trong ô nhập.
 * - Nhóm hàng (cha) → Loại sản phẩm (con) nằm gọn 1 hàng 50 / 50 kèm tooltip quy chuẩn kế thừa.
 * - Hình thức bán dùng đúng bộ 3 thẻ Editorial có vạch nhấn đỉnh + tooltip ⓘ đặt sát chữ.
 */
export function CreateProductDialog({
  categories,
  onOpenChange,
}: {
  categories: AdminProductCategory[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.products");
  const tLang = useTranslations("AdminPage.langSuffix");
  const tSizing = useTranslations("AdminPage.sizing");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();

  const [contentLang, setContentLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameError, setNameError] = useState(false);

  const roots = categories.filter((c) => c.parentId === null);
  const [rootId, setRootId] = useState(roots[0]?.id ?? "");

  const childrenOfRoot = categories.filter((c) => c.parentId === rootId);
  const [categoryId, setCategoryId] = useState(childrenOfRoot[0]?.id ?? rootId);
  const [mode, setMode] = useState<SaleMode>("SINGLE");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);

  const isDirty = name.trim().length > 0 || nameEn.trim().length > 0;

  const handleRequestClose = () => {
    if (isSubmitting) return;
    if (isDirty) setShowConfirmLeave(true);
    else onOpenChange(false);
  };

  const handleRootChange = (nextRootId: string) => {
    setRootId(nextRootId);
    const nextChildren = categories.filter((c) => c.parentId === nextRootId);
    setCategoryId(nextChildren[0]?.id ?? nextRootId);
  };

  const activeRoot = roots.find((r) => r.id === rootId) ?? roots[0] ?? null;
  const childOptions = childrenOfRoot.length > 0 ? childrenOfRoot : activeRoot ? [activeRoot] : [];
  const category = categories.find((c) => c.id === categoryId) ?? activeRoot ?? categories[0] ?? null;
  const allowed = category ? allowedSaleModes(category.group) : (["SINGLE"] as SaleMode[]);
  const saleMode: SaleMode = allowed.includes(mode) ? mode : "SINGLE";

  const modeHintText = (target: SaleMode) =>
    target === "SINGLE"
      ? t("hints.saleModeSingle")
      : target === "SET"
        ? t("hints.saleModeSet")
        : t("hints.saleModeCustom");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setContentLang("vi");
      setNameError(true);
      return;
    }
    if (!category) return;
    setIsSubmitting(true);
    try {
      const res = await createProductAction({ name, nameEn, categoryId: category.id, saleMode });
      if (!res.success) {
        notify.error(res.error, "PRODUCT_CREATE_FAILED");
        return;
      }
      notify.success(t("create.success"));
      router.push(`/admin/products/${res.data.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <AdminUnsavedChangesDialog
        isDirty={isDirty}
        forceOpen={showConfirmLeave}
        onOpenChange={setShowConfirmLeave}
        onConfirm={() => {
          setShowConfirmLeave(false);
          onOpenChange(false);
        }}
      />

      <AdminDialog
        open
        onOpenChange={(open) => {
          if (!open) handleRequestClose();
        }}
        icon={Shirt}
        title={t("create.title")}
        description={t("create.description")}
        size="xl"
        onSubmit={handleSubmit}
        bodyClassName="space-y-5"
        footer={
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRequestClose}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !category}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {isSubmitting ? t("saving") : t("create.submit")}
            </button>
          </>
        }
      >
        <AdminTextField
          key={`name-${contentLang}`}
          autoFocus
          clearable
          required={contentLang === "vi"}
          label={`${t("field.name")} ${tLang(contentLang)}`}
          value={contentLang === "vi" ? name : nameEn}
          onValueChange={(value) => {
            if (contentLang === "vi") {
              setName(value);
              setNameError(false);
            } else {
              setNameEn(value);
            }
          }}
          placeholder={t(`placeholders.${contentLang}.name`)}
          error={contentLang === "vi" && nameError ? t("create.nameRequired") : undefined}
          languageSelector={{
            value: contentLang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("editor.langLabel"),
            onChange: setContentLang,
            missing: !nameEn.trim() ? { languages: ["en"], label: t("editor.langLabel") } : undefined,
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField required label={t("field.categoryParent")}>
            <AdminFilterSelect
              value={rootId}
              options={roots.map((r) => ({ value: r.id, label: r.name }))}
              onChange={handleRootChange}
              className="h-10 w-full"
            />
          </AdminField>

          <AdminField
            required
            label={t("field.category")}
            hint={category ? `${tSizing(`group.${category.group}`)} · ${t("create.inheritHint")}` : undefined}
          >
            <AdminFilterSelect
              value={categoryId}
              options={childOptions.map((c) => ({ value: c.id, label: c.name }))}
              onChange={setCategoryId}
              className="h-10 w-full"
            />
          </AdminField>
        </div>

        {/* Hình thức bán — đồng bộ 3 thẻ Editorial với dialog Hình thức bán ở màn chi tiết */}
        <div className="space-y-2 border-t border-dashed border-[#E4E4E7] pt-4">
          <span className="block text-sm font-medium text-[#3F3F46]">{t("field.saleMode")}</span>

          <div
            role="radiogroup"
            aria-label={t("field.saleMode")}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {SALE_MODES.map((value, index) => {
              const Icon = SALE_MODE_ICONS[value];
              const enabled = allowed.includes(value);
              const selected = saleMode === value;

              const card = (
                <div
                  onClick={() => {
                    if (enabled) setMode(value);
                  }}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border px-3.5 py-3 transition-all duration-200",
                    selected
                      ? "border-[#18181B] bg-white shadow-[0_8px_20px_-14px_rgba(9,9,11,0.35)]"
                      : enabled
                        ? "cursor-pointer border-[#E4E4E7] bg-[#FAFAFA]/75 hover:border-[#D4D4D8] hover:bg-white"
                        : "cursor-not-allowed border-[#E4E4E7] bg-[#FAFAFA]/50 opacity-45"
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-0 top-0 h-[2.5px] transition-opacity duration-200",
                      selected ? "bg-[#18181B] opacity-100" : "opacity-0"
                    )}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#71717A]">
                      <Icon
                        size={15}
                        aria-hidden
                        className={cn("transition-colors", selected ? "text-[#09090B]" : "group-hover:text-[#3F3F46]")}
                      />
                      <span className="font-mono text-2xs tabular-nums text-[#A1A1AA]">0{index + 1}</span>
                    </div>

                    {selected && (
                      <span
                        aria-hidden
                        className="grid size-4.5 place-items-center rounded-full bg-[#18181B] text-white"
                      >
                        <Check size={11} strokeWidth={2.75} />
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-1">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!enabled}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (enabled) setMode(value);
                      }}
                      className={cn(
                        "cursor-pointer text-left text-sm font-semibold tracking-tight outline-none disabled:cursor-not-allowed",
                        selected ? "text-[#09090B]" : "text-[#3F3F46] group-hover:text-[#09090B]"
                      )}
                    >
                      {t(`mode.${value}.label`)}
                    </button>
                    <span onClick={(event) => event.stopPropagation()} className="inline-flex">
                      <AdminInfoTip content={modeHintText(value)} />
                    </span>
                  </div>
                </div>
              );

              if (!enabled) {
                return (
                  <AdminTooltip key={value} content={t("mode.notAllowed")}>
                    <div className="min-w-0" tabIndex={0}>
                      {card}
                    </div>
                  </AdminTooltip>
                );
              }

              return (
                <div key={value} className="min-w-0">
                  {card}
                </div>
              );
            })}
          </div>
        </div>
      </AdminDialog>
    </>
  );
}
