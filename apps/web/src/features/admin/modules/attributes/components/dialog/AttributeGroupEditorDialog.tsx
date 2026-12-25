"use client";

import { createElement, useState, type FormEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUP_NAMES, PRODUCT_GROUPS, type ProductGroup } from "@repo/shared/sizing";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminCheckboxField,
  AdminDialog,
  AdminField,
  AdminMultiSelect,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  useAdminDialogDepth,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createAttributeGroupAction, updateAttributeGroupAction } from "../../actions/attributes.actions";
import { type AttributeGroupFormValues } from "../../schemas/attributes.schemas";
import { type AdminAttributeData, type AdminAttributeGroup } from "../../types/attributes.types";
import {
  GROUP_ICON_KEYS,
  GROUP_ICON_MAP,
  isGroupIconKey,
  isVariantGroup,
  resolveGroupIcon,
  type AttributeGroupIconKey,
} from "../../utils/attributeMeta";

const GROUP_LANG_FIELDS = {
  vi: { name: "name", description: "description" },
  en: { name: "nameEn", description: "descriptionEn" },
} as const satisfies Record<AdminContentLang, Record<string, "name" | "nameEn" | "description" | "descriptionEn">>;

/** Ô nhỏ chọn biểu tượng nằm ở cuối ô nhập Tên nhóm — bấm mở popover dạng lưới chọn emoji */
function GroupIconPicker({
  code,
  value,
  onChange,
  label,
  resetLabel,
}: {
  code: string;
  value: AttributeGroupIconKey | "";
  onChange: (next: AttributeGroupIconKey | "") => void;
  label: string;
  resetLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const dialogDepth = useAdminDialogDepth();
  const { positionMethod, captureAnchor } = useAnchorPositionMethod();
  const positionerZIndex = dialogDepth > 0 ? 50 + (dialogDepth - 1) * 10 + 8 : 50;
  const activeIcon = resolveGroupIcon(code, value || null);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) captureAnchor(details.event);
        setOpen(next);
      }}
    >
      <AdminTooltip content={label}>
        <Popover.Trigger
          type="button"
          aria-label={label}
          className={cn(
            "grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/20",
            value
              ? "border-[#D4D4D8] bg-[#F4F4F5] text-[#09090B] hover:border-[#18181B]"
              : "border-transparent text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
          )}
        >
          {createElement(activeIcon, { size: 15, "aria-hidden": true })}
        </Popover.Trigger>
      </AdminTooltip>

      <Popover.Portal>
        <Popover.Positioner
          positionMethod={positionMethod}
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          style={{ zIndex: positionerZIndex }}
          className="outline-none"
        >
          <Popover.Popup className="admin-shell admin-floating w-[268px] origin-[var(--transform-origin)] rounded-xl border border-[#E4E4E7] bg-white p-2.5 outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs font-medium text-[#71717A]">{label}</span>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="cursor-pointer text-2xs font-medium text-[#71717A] hover:text-[#09090B] hover:underline"
                >
                  {resetLabel}
                </button>
              )}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {GROUP_ICON_KEYS.map((iconKey) => {
                const IconComp = GROUP_ICON_MAP[iconKey];
                const selected = value === iconKey;
                return (
                  <button
                    key={iconKey}
                    type="button"
                    aria-pressed={selected}
                    aria-label={iconKey}
                    onClick={() => {
                      onChange(selected ? "" : iconKey);
                      setOpen(false);
                    }}
                    className={cn(
                      "grid size-8 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/20",
                      selected
                        ? "bg-[#18181B] text-white"
                        : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                    )}
                  >
                    <IconComp size={15} aria-hidden />
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Dialog tạo / sửa nhóm thuộc tính cha — mã nhóm do server tự sinh */
export function AttributeGroupEditorDialog({
  group,
  onOpenChange,
  onSaved,
}: {
  group: AdminAttributeGroup | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (data: AdminAttributeData, targetGroupId?: string) => void;
}) {
  const t = useTranslations("AdminPage.attributes");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale();
  const notify = useNotify();

  const isNew = group === null;
  const isSystemVariant = Boolean(group && (group.isSystem || isVariantGroup(group.code)));

  const [values, setValues] = useState<AttributeGroupFormValues>(() => ({
    code: "",
    name: group?.name ?? "",
    nameEn: group?.nameEn ?? "",
    description: group?.description ?? "",
    descriptionEn: group?.descriptionEn ?? "",
    icon: isGroupIconKey(group?.icon) ? group.icon : "",
    isActive: group?.isActive ?? true,
    applicableGroups: group?.applicableGroups ?? [],
    showInFilter: group?.showInFilter ?? true,
    allowMultiple: group?.allowMultiple ?? true,
  }));
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [nameError, setNameError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fields = GROUP_LANG_FIELDS[lang];
  const isEn = locale === "en";

  const productGroupOptions = PRODUCT_GROUPS.map((pg) => ({
    value: pg,
    label: isEn ? PRODUCT_GROUP_NAMES[pg].nameEn : PRODUCT_GROUP_NAMES[pg].name,
  }));

  const set = <K extends keyof AttributeGroupFormValues>(key: K, next: AttributeGroupFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: next }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setLang("vi");
      setNameError(true);
      return;
    }
    setIsSaving(true);
    try {
      const payload = { ...values, code: "" };
      if (isNew) {
        const res = await createAttributeGroupAction(payload);
        if (!res.success) {
          notify.error(res.error, "ATTRIBUTE_GROUP_CREATE_FAILED");
          return;
        }
        notify.success(t("groupDialog.created"));
        const { id, ...data } = res.data;
        onSaved(data, id);
      } else {
        const res = await updateAttributeGroupAction({ ...payload, groupId: group.id });
        if (!res.success) {
          notify.error(res.error, "ATTRIBUTE_GROUP_UPDATE_FAILED");
          return;
        }
        notify.success(t("groupDialog.updated"));
        onSaved(res.data, group.id);
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      title={isNew ? t("groupDialog.createTitle") : t("groupDialog.editTitle", { name: group.name })}
      description={t("groupDialog.description")}
      size="lg"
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
      <div className="space-y-4">
        {/* 1. Tên nhóm + ô chọn biểu tượng kiểu emoji ngay cuối input */}
        <AdminTextField
          autoFocus
          clearable
          required={lang === "vi"}
          label={`${t("groupDialog.name")} ${tLang(lang)}`}
          value={values[fields.name]}
          onValueChange={(next) => {
            set(fields.name, next);
            if (lang === "vi") setNameError(false);
          }}
          placeholder={t(`groupDialog.placeholders.${lang}.name`)}
          error={lang === "vi" && nameError ? t("groupDialog.nameRequired") : undefined}
          suffix={
            !isSystemVariant ? (
              <GroupIconPicker
                code={group?.code ?? ""}
                value={values.icon}
                onChange={(next) => set("icon", next)}
                label={t("groupDialog.icon")}
                resetLabel={t("groupDialog.iconReset")}
              />
            ) : undefined
          }
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("dialog.langLabel"),
            onChange: setLang,
            missing: !values.nameEn ? { languages: ["en"], label: t("dialog.langLabel") } : undefined,
          }}
        />

        {/* 2. Áp dụng cho nhóm hàng — dạng select option nhiều chọn ngay dưới Tên nhóm */}
        {!isSystemVariant && (
          <AdminField label={t("groupDialog.applicableGroups")} hint={t("groupDialog.applicableGroupsHint")}>
            <AdminMultiSelect<ProductGroup>
              value={values.applicableGroups}
              options={productGroupOptions}
              onChange={(next) => set("applicableGroups", next)}
              placeholder={t("groupDialog.applicableAllActive")}
              selectAllText={t("groupDialog.selectAll")}
              deselectAllText={t("groupDialog.deselectAll")}
              summaryFormatter={(count) => t("groupDialog.applicableSelectedCount", { count })}
            />
          </AdminField>
        )}

        {/* 3. Mô tả nhóm */}
        <AdminTextArea
          label={`${t("field.description")} ${tLang(lang)}`}
          rows={2}
          value={values[fields.description]}
          onValueChange={(next) => set(fields.description, next)}
          placeholder={t(`groupDialog.placeholders.${lang}.description`)}
        />
      </div>

      {/* 4. Tùy chọn hành vi & hiển thị */}
      {!isSystemVariant && (
        <div className="space-y-3 border-t border-dashed border-[#E4E4E7] pt-3.5">
          <AdminCheckboxField
            checked={values.showInFilter}
            onChange={(checked) => set("showInFilter", checked)}
            label={t("groupDialog.showInFilter")}
            hint={t("groupDialog.showInFilterHint")}
          />
          <AdminCheckboxField
            checked={values.allowMultiple}
            onChange={(checked) => set("allowMultiple", checked)}
            label={t("groupDialog.allowMultiple")}
            hint={t("groupDialog.allowMultipleHint")}
          />
          <AdminCheckboxField
            checked={values.isActive}
            onChange={(checked) => set("isActive", checked)}
            label={t("groupDialog.isActive")}
            hint={t("groupDialog.isActiveHint")}
          />
        </div>
      )}
    </AdminDialog>
  );
}
