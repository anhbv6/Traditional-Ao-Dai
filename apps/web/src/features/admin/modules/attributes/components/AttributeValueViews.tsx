"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, MoreHorizontal, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUP_NAMES } from "@repo/shared/sizing";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminMeasuringTape, AdminStatusText } from "@/features/admin/core/ui";
import { type AdminAttributeGroup, type AdminAttributeValue } from "../types/attributes.types";
import { COLOR_FAMILIES, COLOR_FAMILY_HEX, localizedValue, type ColorFamily } from "../utils/attributeMeta";

export interface ValueHandlers {
  onEdit: (value: AdminAttributeValue) => void;
  onToggle: (value: AdminAttributeValue) => void;
  onMove: (value: AdminAttributeValue, direction: -1 | 1) => void;
  onDelete: (value: AdminAttributeValue) => void;
}

interface ViewProps extends ValueHandlers {
  values: AdminAttributeValue[];
  /** Tắt đổi thứ tự khi đang tìm kiếm hoặc lọc — thứ tự đang thấy không đầy đủ */
  reorderDisabled: boolean;
}

interface TraitListProps extends ViewProps {
  group: AdminAttributeGroup;
  onEditGroup: (group: AdminAttributeGroup) => void;
  onToggleGroupActive: (group: AdminAttributeGroup) => void;
  emptyText?: string;
}

/** Nút bật hiện lại trực tiếp trên dòng / mục đang ẩn */
function QuickUnhideButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 text-2xs font-medium text-[#09090B] transition-colors hover:border-[#18181B] hover:bg-[#FAFAFA]"
    >
      <Eye size={12} aria-hidden />
      <span>{label}</span>
    </button>
  );
}

/** Menu ⋯ của một giá trị: sửa, ẩn/hiện, lên/xuống, xóa (khóa xóa khi đang có SKU hoặc sản phẩm sử dụng) */
function ValueMenu({
  value,
  index,
  total,
  reorderDisabled,
  handlers,
  className,
}: {
  value: AdminAttributeValue;
  index: number;
  total: number;
  reorderDisabled: boolean;
  handlers: ValueHandlers;
  className?: string;
}) {
  const t = useTranslations("AdminPage.attributes");
  const skuUsage = value.skuCount ?? 0;
  const productUsage = value.productCount ?? 0;
  const inUse = skuUsage > 0 || productUsage > 0;
  const deleteBlockedDescription =
    skuUsage > 0
      ? t("menu.deleteBlocked", { count: skuUsage })
      : productUsage > 0
        ? t("menu.deleteBlockedProducts", { count: productUsage })
        : undefined;

  const items: AppMenuEntry[] = [
    { key: "edit", label: t("menu.edit"), icon: Pencil, onSelect: () => handlers.onEdit(value) },
    {
      key: "toggle",
      label: value.isActive ? t("menu.hide") : t("menu.show"),
      icon: value.isActive ? EyeOff : Eye,
      onSelect: () => handlers.onToggle(value),
    },
    { type: "separator", key: "sep-move" },
    {
      key: "up",
      label: t("menu.moveUp"),
      icon: ArrowUp,
      disabled: index === 0 || reorderDisabled,
      onSelect: () => handlers.onMove(value, -1),
    },
    {
      key: "down",
      label: t("menu.moveDown"),
      icon: ArrowDown,
      disabled: index === total - 1 || reorderDisabled,
      onSelect: () => handlers.onMove(value, 1),
    },
    { type: "separator", key: "sep-delete" },
    {
      key: "delete",
      label: t("menu.delete"),
      description: deleteBlockedDescription,
      icon: Trash2,
      tone: "danger",
      disabled: inUse,
      onSelect: () => handlers.onDelete(value),
    },
  ];

  return (
    <AppMenu
      tone="admin"
      width={224}
      align="end"
      sideOffset={4}
      items={items}
      trigger={
        <button
          type="button"
          aria-label={t("menu.label", { name: value.name })}
          className={cn(
            "grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#71717A] outline-none transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 data-popup-open:bg-[#F4F4F5]",
            className
          )}
        >
          <MoreHorizontal size={15} />
        </button>
      }
    />
  );
}

/**
 * 1. MÀU SẮC — Sổ mẫu màu 2 cột theo họ (Atelier Swatch Ledger):
 * - Một mặt phẳng thẻ trắng duy nhất phân hàng bằng nét đứt theo từng họ màu.
 * - Cột trái cố định (164px): chấm đại diện họ màu + tên họ + số sắc độ.
 * - Cột phải: các thanh mẫu màu (ô swatch vuông có viền sắc chống chìm màu trắng + tên + mã HEX mono · SKU + menu ⋯).
 */
export function ColorPalette({ values, reorderDisabled, ...handlers }: ViewProps) {
  const t = useTranslations("AdminPage.attributes");
  const locale = useLocale();
  const families: (ColorFamily | null)[] = [...COLOR_FAMILIES, null];
  const sections = families
    .map((family) => ({ family, items: values.filter((value) => value.family === family) }))
    .filter((section) => section.items.length > 0);

  return (
    <div className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      {sections.map(({ family, items }) => (
        <section
          key={family ?? "none"}
          className="grid gap-3.5 p-4 sm:p-5 lg:grid-cols-[164px_minmax(0,1fr)] lg:items-start lg:gap-6"
        >
          {/* Cột trái: trục định danh họ màu */}
          <div className="flex items-center justify-between gap-2 lg:block lg:pt-1">
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full ring-1 ring-inset ring-black/15"
                style={{ background: family ? COLOR_FAMILY_HEX[family] : "#E4E4E7" }}
              />
              <h3 className="text-body font-semibold text-[#09090B]">
                {family ? t(`family.${family}`) : t("family.none")}
              </h3>
            </div>
            <p className="text-xs text-[#71717A] tabular-nums lg:mt-1 lg:pl-5">
              {t("color.shades", { count: items.length })}
            </p>
          </div>

          {/* Cột phải: dải mẫu màu gọn kiểu swatch strip */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 2xl:grid-cols-3">
            {items.map((value) => {
              const index = values.indexOf(value);
              const { name } = localizedValue(value, locale);
              const skuUsage = value.skuCount ?? 0;

              return (
                <div
                  key={value.id}
                  className={cn(
                    "group flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-white p-2 pr-1.5 transition-colors hover:border-[#A1A1AA]",
                    !value.isActive && "bg-[#FAFAFA] opacity-65"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handlers.onEdit(value)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
                  >
                    {/* Ô mẫu màu vuông tách biệt, viền trong để màu trắng/kem luôn rõ biên */}
                    <span
                      aria-hidden
                      className="size-10 shrink-0 rounded-lg ring-1 ring-inset ring-black/12 transition-transform group-hover:scale-[1.03]"
                      style={{ background: value.hex ?? "#F4F4F5" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-[#09090B]">{name}</span>
                        {!value.isActive && (
                          <span className="shrink-0 rounded bg-rose-50 px-1.5 py-px text-2xs font-medium text-rose-700">
                            {t("status.hidden")}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-2xs text-[#71717A] tabular-nums">
                        <span className="font-mono uppercase">{value.hex ?? "—"}</span>
                        <span aria-hidden className="text-[#D4D4D8]">
                          ·
                        </span>
                        <span className={skuUsage > 0 ? "text-[#3F3F46]" : "text-[#A1A1AA]"}>
                          {t("skuCount", { count: skuUsage })}
                        </span>
                      </span>
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    {!value.isActive && (
                      <QuickUnhideButton onClick={() => handlers.onToggle(value)} label={t("menu.restore")} />
                    )}
                    <ValueMenu
                      value={value}
                      index={index}
                      total={values.length}
                      reorderDisabled={reorderDisabled}
                      handlers={handlers}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * 2. KÍCH THƯỚC — Thước dây may đo tương tác gắn liền Bảng quy chuẩn cỡ:
 * - Gộp trong 1 thẻ trắng thống nhất, ngăn cách bằng nét đứt.
 * - Trên: thước dây vạch chia đặc trưng, các mốc size tương tác cross-highlight với bảng bên dưới.
 * - Dưới: bảng chuẩn đơn sắc (Ký hiệu · Diễn giải · Biến thể · Trạng thái · ⋯).
 */
export function SizeTape({ values, reorderDisabled, ...handlers }: ViewProps) {
  const t = useTranslations("AdminPage.attributes");
  const locale = useLocale();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <div className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
      {/* Phần trên: Thước dây may đo */}
      <div className="border-b border-dashed border-[#E4E4E7] p-4 sm:p-5">
        <div className="overflow-x-auto pb-1">
          <AdminMeasuringTape className="flex min-w-max items-center gap-2 px-3.5">
            {values.map((value, idx) => {
              const highlighted = hoveredId === value.id;
              return (
                <button
                  key={value.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(value.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === value.id ? null : prev))}
                  onFocus={() => setHoveredId(value.id)}
                  onBlur={() => setHoveredId((prev) => (prev === value.id ? null : prev))}
                  onClick={() => handlers.onEdit(value)}
                  className={cn(
                    "group flex min-w-13 cursor-pointer flex-col items-center rounded-lg border px-3 py-1.5 transition-colors outline-none",
                    value.isActive
                      ? highlighted
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-[#18181B]/70 bg-white text-[#09090B] hover:border-[#18181B]"
                      : highlighted
                        ? "border-dashed border-[#18181B] bg-[#F4F4F5] text-[#52525B]"
                        : "border-dashed border-[#D4D4D8] bg-white/80 text-[#A1A1AA]"
                  )}
                >
                  <span className="font-mono text-sm font-semibold leading-tight">{value.code}</span>
                  <span
                    className={cn(
                      "mt-0.5 font-mono text-2xs tabular-nums",
                      value.isActive && highlighted ? "text-white/70" : "text-[#A1A1AA]"
                    )}
                  >
                    #{idx + 1}
                  </span>
                </button>
              );
            })}
          </AdminMeasuringTape>
        </div>
        <p className="mt-2.5 text-xs text-[#71717A]">{t("size.tapeHint")}</p>
      </div>

      {/* Phần dưới: Bảng quy chuẩn chi tiết các cỡ */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-dashed border-[#E4E4E7] text-body font-semibold text-[#09090B]">
              <th className="w-32 px-4 py-3 sm:pl-5">{t("size.colCode")}</th>
              <th className="px-4 py-3">{t("size.colNote")}</th>
              <th className="w-28 px-4 py-3 text-right">{t("size.colUsage")}</th>
              <th className="w-36 px-4 py-3">{t("size.colStatus")}</th>
              <th className="w-12 px-3 py-3 sm:pr-4" aria-label={t("menu.edit")} />
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-[#E4E4E7]">
            {values.map((value, index) => {
              const { name, description } = localizedValue(value, locale);
              const skuUsage = value.skuCount ?? 0;
              const highlighted = hoveredId === value.id;
              const noteParts = [name !== value.code ? name : "", description].filter(Boolean);

              return (
                <tr
                  key={value.id}
                  onMouseEnter={() => setHoveredId(value.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === value.id ? null : prev))}
                  className={cn(
                    "transition-colors",
                    highlighted ? "bg-[#F4F4F5]/75" : "hover:bg-[#FAFAFA]",
                    !value.isActive && "opacity-65"
                  )}
                >
                  <td className="px-4 py-3.5 sm:pl-5">
                    <button
                      type="button"
                      onClick={() => handlers.onEdit(value)}
                      className="cursor-pointer font-mono text-body font-semibold text-[#09090B] hover:underline"
                    >
                      {value.code}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-[#52525B]">
                    {noteParts.length > 0 ? noteParts.join(" · ") : <span className="text-[#A1A1AA]">—</span>}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-sm tabular-nums text-[#3F3F46]">
                    {skuUsage > 0 ? t("skuCount", { count: skuUsage }) : <span className="text-[#A1A1AA]">0</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <AdminStatusText tone={value.isActive ? "success" : "neutral"}>
                        {value.isActive ? t("status.active") : t("status.hidden")}
                      </AdminStatusText>
                      {!value.isActive && (
                        <QuickUnhideButton onClick={() => handlers.onToggle(value)} label={t("menu.restore")} />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right sm:pr-4">
                    <ValueMenu
                      value={value}
                      index={index}
                      total={values.length}
                      reorderDisabled={reorderDisabled}
                      handlers={handlers}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * 3. ĐẶC TÍNH THIẾT KẾ — Bảng kê kỹ thuật may (Design Spec Sheet):
 * - Khác hoàn toàn Màu sắc (swatch 2 cột) và Kích thước (thước dây).
 * - Phần đầu thẻ tích hợp dải tóm tắt cấu hình nhóm (Phạm vi · Kiểu chọn · Bộ lọc + nút Cấu hình nhanh).
 * - Thân thẻ là danh sách dòng ngang sạch sẽ chuẩn spec sheet, không dùng card đánh số 01/02.
 */
export function TraitGrid({
  group,
  values,
  reorderDisabled,
  onEditGroup,
  onToggleGroupActive,
  emptyText,
  ...handlers
}: TraitListProps) {
  const t = useTranslations("AdminPage.attributes");
  const locale = useLocale();
  const isEn = locale === "en";

  const scopeText =
    group.applicableGroups.length === 0
      ? t("groupBadges.allProductGroups")
      : group.applicableGroups
          .map((pg) => (isEn ? PRODUCT_GROUP_NAMES[pg].nameEn : PRODUCT_GROUP_NAMES[pg].name))
          .join(", ");

  return (
    <div className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
      {/* Dải thông số cấu hình nhóm đặc tính tích hợp ngay đầu bảng */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-dashed border-[#E4E4E7] bg-[#FAFAFA]/70 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#71717A]">
          <span>
            {t("trait.scopeLabel")}: <strong className="font-medium text-[#09090B]">{scopeText}</strong>
          </span>
          <span aria-hidden className="text-[#D4D4D8]">
            ·
          </span>
          <span>
            {t("trait.selectionLabel")}:{" "}
            <strong className="font-medium text-[#09090B]">
              {group.allowMultiple ? t("groupBadges.multiSelect") : t("groupBadges.singleSelect")}
            </strong>
          </span>
          <span aria-hidden className="text-[#D4D4D8]">
            ·
          </span>
          <span>
            {t("trait.filterLabel")}:{" "}
            <strong className="font-medium text-[#09090B]">
              {group.showInFilter ? t("trait.filterShown") : t("trait.filterHiddenShort")}
            </strong>
          </span>
          {!group.isActive && (
            <>
              <span aria-hidden className="text-[#D4D4D8]">
                ·
              </span>
              <span className="font-medium text-rose-600">{t("groupBadges.groupHidden")}</span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!group.isActive && (
            <QuickUnhideButton onClick={() => onToggleGroupActive(group)} label={t("groupMenu.show")} />
          )}
          <button
            type="button"
            onClick={() => onEditGroup(group)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#E4E4E7]/60 hover:text-[#09090B]"
          >
            <SlidersHorizontal size={13} aria-hidden />
            <span>{t("trait.configureGroup")}</span>
          </button>
        </div>
      </div>

      {/* Bảng danh sách đặc tính thiết kế */}
      {values.length === 0 ? (
        <p className="py-14 text-center text-sm text-[#71717A]">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-dashed border-[#E4E4E7] text-body font-semibold text-[#09090B]">
                <th className="px-4 py-3 sm:pl-5">{t("trait.colName")}</th>
                <th className="w-32 px-4 py-3 text-right">{t("trait.colUsage")}</th>
                <th className="w-44 px-4 py-3">{t("trait.colStatus")}</th>
                <th className="w-12 px-3 py-3 sm:pr-4" aria-label={t("menu.edit")} />
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#E4E4E7]">
              {values.map((value, index) => {
                const { name, description } = localizedValue(value, locale);
                const productUsage = value.productCount ?? 0;

                return (
                  <tr
                    key={value.id}
                    className={cn("transition-colors hover:bg-[#FAFAFA]", !value.isActive && "opacity-75")}
                  >
                    <td className="px-4 py-3.5 sm:pl-5">
                      <button
                        type="button"
                        onClick={() => handlers.onEdit(value)}
                        className="group flex max-w-full cursor-pointer items-center gap-3 text-left outline-none"
                      >
                        {value.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element -- ảnh minh họa đặc tính từ Cloudinary
                          <img
                            src={value.imageUrl}
                            alt={name}
                            className="size-10 shrink-0 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] object-cover"
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-body font-medium text-[#09090B] group-hover:underline">{name}</span>
                            <span className="font-mono text-2xs text-[#A1A1AA]">{value.code}</span>
                          </span>
                          {description && (
                            <span className="mt-0.5 block line-clamp-1 text-xs text-[#71717A]">{description}</span>
                          )}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm tabular-nums">
                      {productUsage > 0 ? (
                        <span className="font-medium text-[#09090B]">{t("productCount", { count: productUsage })}</span>
                      ) : (
                        <span className="text-xs text-[#A1A1AA]">{t("trait.unused")}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <AdminStatusText tone={value.isActive ? "success" : "neutral"}>
                          {value.isActive ? t("status.active") : t("status.hidden")}
                        </AdminStatusText>
                        {!value.isActive && (
                          <QuickUnhideButton onClick={() => handlers.onToggle(value)} label={t("menu.restore")} />
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right sm:pr-4">
                      <ValueMenu
                        value={value}
                        index={index}
                        total={values.length}
                        reorderDisabled={reorderDisabled}
                        handlers={handlers}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
