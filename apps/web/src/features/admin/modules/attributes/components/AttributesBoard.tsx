"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowDown, ArrowUp, Eye, EyeOff, MoreHorizontal, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminFilterSelect,
  AdminListPanel,
} from "@/features/admin/core/ui";
import {
  deleteAttributeAction,
  deleteAttributeGroupAction,
  reorderAttributeGroupsAction,
  reorderAttributesAction,
  toggleAttributeGroupActiveAction,
  updateAttributeAction,
} from "../actions/attributes.actions";
import {
  type AdminAttributeData,
  type AdminAttributeGroup,
} from "../types/attributes.types";
import { isVariantGroup, localizedGroup } from "../utils/attributeMeta";
import { AttributeGroupIcon } from "./AttributeGroupIcon";
import { ColorPalette, SizeTape, TraitGrid, type ValueHandlers } from "./AttributeValueViews";
import { type AttributeDeleteTarget } from "./dialog/AttributeDeleteDialog";
import { type AttributeEditorTarget } from "./dialog/AttributeEditorDialog";

const AttributeEditorDialog = dynamic(() =>
  import("./dialog/AttributeEditorDialog").then((m) => m.AttributeEditorDialog)
);
const AttributeDeleteDialog = dynamic(() =>
  import("./dialog/AttributeDeleteDialog").then((m) => m.AttributeDeleteDialog)
);

type StatusFilter = "all" | "active" | "hidden";

/**
 * Màn thuộc tính:
 * - Cột phải: chọn nhóm (2 nhóm biến thể SKU cố định COLOR/SIZE · các nhóm đặc tính thiết kế linh hoạt: sửa, ẩn/hiện,
 *   lên/xuống, xóa khi trống, thêm nhóm mới).
 * - Khung chính: thanh tìm kiếm + lọc trạng thái gọn, dải tóm tắt cấu hình nhóm (nếu có) và hiển thị theo bản chất
 *   từng nhóm (bảng màu, thước size, lưới thẻ đặc tính).
 */
export function AttributesBoard({ initialData }: { initialData: AdminAttributeData }) {
  const t = useTranslations("AdminPage.attributes");
  const tPage = useTranslations("AdminPage.pages.attributes");
  const notify = useNotify();
  const locale = useLocale();

  const [groups, setGroups] = useState(initialData.groups);
  const [values, setValues] = useState(initialData.values);
  const [groupId, setGroupId] = useState(() => initialData.groups[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [editorTarget, setEditorTarget] = useState<AttributeEditorTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttributeDeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const keyword = search.trim().toLowerCase();
  // Nhóm đang chọn bị xóa → quay về nhóm đầu
  const group = groups.find((item) => item.id === groupId) ?? groups[0];
  const groupValues = group ? values.filter((value) => value.groupId === group.id) : [];
  const visible = groupValues.filter((value) => {
    if (statusFilter === "active" && !value.isActive) return false;
    if (statusFilter === "hidden" && value.isActive) return false;
    if (!keyword) return true;
    return `${value.name} ${value.nameEn ?? ""} ${value.code} ${value.hex ?? ""}`.toLowerCase().includes(keyword);
  });

  const variantGroups = groups.filter((item) => isVariantGroup(item.code));
  const designGroups = groups.filter((item) => !isVariantGroup(item.code));
  const sections = [
    { key: "variant", groups: variantGroups },
    { key: "design", groups: designGroups },
  ] as const;

  /** Lưu xong ở dialog / action — thay cả nhóm lẫn giá trị */
  const applyData = (data: AdminAttributeData) => {
    setGroups(data.groups);
    setValues(data.values);
  };

  const handleToggleGroupActive = async (target: AdminAttributeGroup) => {
    const nextActive = !target.isActive;
    const res = await toggleAttributeGroupActiveAction({ groupId: target.id, isActive: nextActive });
    if (!res.success) {
      notify.error(res.error, "ATTRIBUTE_GROUP_UPDATE_FAILED");
      return;
    }
    applyData(res.data);
    notify.success(nextActive ? t("groupMenu.shownSuccess") : t("groupMenu.hiddenSuccess"));
  };

  const handleMoveGroup = async (target: AdminAttributeGroup, direction: -1 | 1) => {
    const index = designGroups.findIndex((item) => item.id === target.id);
    const swapTarget = designGroups[index + direction];
    if (index < 0 || !swapTarget) return;

    const orderedDesign = [...designGroups];
    orderedDesign.splice(index, 1);
    orderedDesign.splice(index + direction, 0, target);

    const previous = groups;
    setGroups([...variantGroups, ...orderedDesign]);
    const res = await reorderAttributeGroupsAction({ orderedIds: orderedDesign.map((item) => item.id) });
    if (!res.success) {
      setGroups(previous);
      notify.error(res.error, "ATTRIBUTE_GROUP_UPDATE_FAILED");
      return;
    }
    applyData(res.data);
  };

  const handlers: ValueHandlers = {
    onEdit: (value) => {
      if (group) setEditorTarget({ type: "value", group, value });
    },
    onDelete: (value) => setDeleteTarget({ type: "value", value }),
    onToggle: async (value) => {
      const res = await updateAttributeAction({
        attributeId: value.id,
        groupId: value.groupId,
        code: value.code,
        name: value.name,
        nameEn: value.nameEn ?? "",
        description: value.description ?? "",
        descriptionEn: value.descriptionEn ?? "",
        hex: value.hex ?? "",
        family: value.family ?? "",
        imageUrl: value.imageUrl ?? "",
        isActive: !value.isActive,
      });
      if (!res.success) {
        notify.error(res.error, "ATTRIBUTE_UPDATE_FAILED");
        return;
      }
      applyData(res.data);
      notify.success(value.isActive ? t("hiddenSuccess") : t("shownSuccess"));
    },
    onMove: async (value, direction) => {
      const index = groupValues.findIndex((item) => item.id === value.id);
      const target = groupValues[index + direction];
      if (!target) return;
      const ordered = [...groupValues];
      ordered.splice(index, 1);
      ordered.splice(index + direction, 0, value);
      // Cập nhật lạc quan, lỗi thì trả lại như cũ
      const previous = values;
      setValues([...values.filter((item) => item.groupId !== value.groupId), ...ordered]);
      const res = await reorderAttributesAction({ groupId: value.groupId, orderedIds: ordered.map((item) => item.id) });
      if (!res.success) {
        setValues(previous);
        notify.error(res.error, "ATTRIBUTE_UPDATE_FAILED");
      }
    },
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === "group") {
        const res = await deleteAttributeGroupAction({ groupId: deleteTarget.group.id });
        if (!res.success) {
          notify.error(res.error, "ATTRIBUTE_GROUP_DELETE_FAILED");
          return;
        }
        applyData(res.data);
        setGroupId(res.data.groups[0]?.id ?? "");
        setDeleteTarget(null);
        notify.success(t("groupDialog.deleted"));
      } else {
        const res = await deleteAttributeAction({ attributeId: deleteTarget.value.id });
        if (!res.success) {
          notify.error(res.error, "ATTRIBUTE_DELETE_FAILED");
          return;
        }
        applyData(res.data);
        setDeleteTarget(null);
        notify.success(t("deleteDialog.success"));
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const groupMenu = (target: AdminAttributeGroup): AppMenuEntry[] => {
    const isLockedSystem = target.isSystem || isVariantGroup(target.code);
    const deleteDisabled = isLockedSystem || target.valueCount > 0;
    const deleteReason = isLockedSystem
      ? t("groupMenu.deleteSystemLocked")
      : target.valueCount > 0
        ? t("groupMenu.deleteBlocked")
        : undefined;
    const designIndex = designGroups.findIndex((item) => item.id === target.id);

    return [
      {
        key: "edit",
        label: t("groupMenu.edit"),
        icon: Pencil,
        onSelect: () => setEditorTarget({ type: "group", group: target }),
      },
      ...(!isLockedSystem
        ? [
            {
              key: "toggle",
              label: target.isActive ? t("groupMenu.hide") : t("groupMenu.show"),
              icon: target.isActive ? EyeOff : Eye,
              onSelect: () => handleToggleGroupActive(target),
            },
            { type: "separator" as const, key: "sep-move" },
            {
              key: "up",
              label: t("menu.moveUp"),
              icon: ArrowUp,
              disabled: designIndex <= 0,
              onSelect: () => handleMoveGroup(target, -1),
            },
            {
              key: "down",
              label: t("menu.moveDown"),
              icon: ArrowDown,
              disabled: designIndex < 0 || designIndex >= designGroups.length - 1,
              onSelect: () => handleMoveGroup(target, 1),
            },
          ]
        : []),
      { type: "separator", key: "sep-delete" },
      {
        key: "delete",
        label: t("groupMenu.delete"),
        description: deleteReason,
        icon: Trash2,
        tone: "danger",
        disabled: deleteDisabled,
        onSelect: () => setDeleteTarget({ type: "group", group: target }),
      },
    ];
  };

  const current = group ? localizedGroup(group, locale) : null;
  const hiddenInGroupCount = groupValues.filter((value) => !value.isActive).length;
  const isFiltered = keyword.length > 0 || statusFilter !== "all";
  const emptyText = isFiltered ? t("noResults") : t("empty");
  const viewProps = { values: visible, reorderDisabled: isFiltered, ...handlers };

  return (
    <>
      <AdminListPanel
        icon={Tags}
        title={tPage("title")}
        description={tPage("description")}
        search={{ value: search, onChange: setSearch, placeholder: t("searchPlaceholder") }}
        filters={
          <AdminFilterSelect<StatusFilter>
            label={t("filter.status")}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: t("filter.all") },
              { value: "active", label: t("filter.active") },
              { value: "hidden", label: t("filter.hidden") },
            ]}
            className="w-full"
          />
        }
        actions={
          current && group ? (
            <AdminButton
              variant="primary"
              onClick={() => setEditorTarget({ type: "value", group, value: null })}
            >
              {t("addValue", { group: current.name.toLowerCase() })}
            </AdminButton>
          ) : undefined
        }
      />

      <AdminRightRailSlot>
        {/* Màn nhỏ (< xl): dải chip cuộn ngang; từ xl: thẻ dọc ngay dưới Tìm kiếm & Bộ lọc ở cột phải */}
        <nav aria-label={t("groupsLabel")} className={cn(ADMIN_CARD_CLASS, "w-full min-w-0 p-2 xl:p-3")}>
          <div className="flex gap-1 overflow-x-auto xl:flex-col xl:overflow-visible">
            {sections.map((section, sectionIndex) => (
              <div key={section.key} className="flex shrink-0 gap-1 xl:flex-col">
                {sectionIndex > 0 && (
                  <span aria-hidden className="mx-1 my-2 hidden border-t border-dashed border-[#E4E4E7] xl:block" />
                )}
                <p className="hidden px-2.5 pb-1 pt-1.5 text-xs font-medium text-[#71717A] xl:block">
                  {t(`section.${section.key}`)}
                </p>
                {section.groups.map((item) => {
                  const active = item.id === group?.id;
                  const itemName = localizedGroup(item, locale).name;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex h-9 shrink-0 items-center rounded-lg transition-colors",
                        active ? "bg-[#F4F4F5]" : "hover:bg-[#FAFAFA]",
                        !item.isActive && "opacity-60"
                      )}
                    >
                      <button
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          setGroupId(item.id);
                          setSearch("");
                          setStatusFilter("all");
                        }}
                        className={cn(
                          "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 pl-2.5 pr-1 text-sm outline-none",
                          active ? "font-medium text-[#09090B]" : "text-[#52525B]"
                        )}
                      >
                        <AttributeGroupIcon
                          code={item.code}
                          icon={item.icon}
                          size={15}
                          className={active ? "text-[#09090B]" : "text-[#A1A1AA]"}
                          aria-hidden
                        />
                        <span className="whitespace-nowrap xl:flex-1 xl:truncate xl:text-left">{itemName}</span>
                        {!item.isActive && (
                          <span className="shrink-0 rounded bg-rose-50 px-1.5 py-px text-2xs font-medium text-rose-700">
                            {t("status.hidden")}
                          </span>
                        )}
                      </button>
                      <AppMenu
                        tone="admin"
                        width={236}
                        align="end"
                        sideOffset={4}
                        items={groupMenu(item)}
                        trigger={
                          <button
                            type="button"
                            aria-label={t("groupMenu.label", { name: itemName })}
                            className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "mr-1 size-7 shrink-0")}
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        }
                      />
                    </div>
                  );
                })}
              </div>
            ))}
            {/* Thêm thuộc tính cha mới — luôn là nhóm đặc tính thiết kế */}
            <button
              type="button"
              onClick={() => setEditorTarget({ type: "group", group: null })}
              className="flex h-9 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border border-dashed border-[#D4D4D8] px-2.5 text-sm text-[#52525B] transition-colors hover:border-[#A1A1AA] hover:text-[#09090B] xl:mt-2"
            >
              <Plus size={15} aria-hidden />
              <span className="whitespace-nowrap">{t("addGroup")}</span>
            </button>
          </div>
        </nav>
      </AdminRightRailSlot>

      <section className="min-w-0 space-y-3">
        {statusFilter === "active" && hiddenInGroupCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#E4E4E7] bg-white px-4 py-2.5 text-xs text-[#52525B]">
            <span>{t("filter.hiddenNotice", { count: hiddenInGroupCount })}</span>
            <button
              type="button"
              onClick={() => setStatusFilter("hidden")}
              className="cursor-pointer font-medium text-[#09090B] underline-offset-2 hover:underline"
            >
              {t("filter.viewHidden")}
            </button>
          </div>
        )}

        {group && !isVariantGroup(group.code) ? (
          <TraitGrid
            {...viewProps}
            group={group}
            emptyText={emptyText}
            onEditGroup={(target) => setEditorTarget({ type: "group", group: target })}
            onToggleGroupActive={handleToggleGroupActive}
          />
        ) : visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E4E4E7] bg-white py-14 text-center text-sm text-[#71717A]">
            {emptyText}
          </p>
        ) : group?.code === "COLOR" ? (
          <ColorPalette {...viewProps} />
        ) : (
          <SizeTape {...viewProps} />
        )}
      </section>

      {editorTarget && (
        <AttributeEditorDialog
          target={editorTarget}
          onOpenChange={(open) => !open && setEditorTarget(null)}
          onSaved={(data, targetGroupId) => {
            applyData(data);
            if (targetGroupId) setGroupId(targetGroupId);
          }}
        />
      )}

      {deleteTarget && (
        <AttributeDeleteDialog
          target={deleteTarget}
          isDeleting={isDeleting}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </>
  );
}
