"use client";

import { type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, Reorder, motion, useDragControls } from "motion/react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, EyeOff, GripVertical, Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, ADMIN_SECONDARY_BUTTON_CLASS, AdminTooltip } from "@/features/admin/core/ui";
import { type AdminCategoryNode } from "../../types/categories.types";
import { categoryName } from "../../utils/categoryName";
import { PRODUCT_GROUP_CODES, PRODUCT_GROUP_COLORS } from "../../utils/productGroupMeta";

interface CategoryTreeDiagramProps {
  tree: AdminCategoryNode[];
  /** Nhóm gốc đang mở (đang lọc thì luôn mở) */
  isExpanded: (rootId: string) => boolean;
  onToggleExpand: (rootId: string) => void;
  /** Mọi nhóm gốc có loại con đều đang thu gọn */
  allCollapsed: boolean;
  onToggleAll: () => void;
  activeId: string | null;
  onActivate: (id: string | null) => void;
  /** Tắt kéo thả khi đang lọc — chỉ thấy một phần anh em cùng cấp */
  reorderDisabled: boolean;
  /** Bắt đầu kéo một nút (để chụp lại thứ tự cũ) */
  onReorderStart: () => void;
  /** Thứ tự anh em đổi trong lúc kéo (`parentId` null = nhóm gốc) — chỉ cập nhật tại chỗ */
  onReorder: (parentId: string | null, orderedIds: string[]) => void;
  /** Thả tay — lưu thứ tự nếu có thay đổi */
  onReorderEnd: (parentId: string | null) => void;
}

type StartDrag = ((event: PointerEvent) => void) | null;

const totalProducts = (node: AdminCategoryNode) =>
  node.productCount + node.children.reduce((sum, child) => sum + child.productCount, 0);

/**
 * Mục kéo thả trong Reorder.Group — chỉ bắt đầu kéo từ tay ⋮⋮ (`dragListener={false}`)
 * để kéo loại con không kéo theo thẻ nhóm gốc chứa nó.
 */
function DraggableItem({
  id,
  parentId,
  disabled,
  onReorderStart,
  onReorderEnd,
  className,
  children,
}: {
  id: string;
  parentId: string | null;
  disabled: boolean;
  onReorderStart: () => void;
  onReorderEnd: (parentId: string | null) => void;
  className?: string;
  children: (startDrag: StartDrag) => ReactNode;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      onDragStart={onReorderStart}
      onDragEnd={() => onReorderEnd(parentId)}
      className={cn("relative list-none", className)}
    >
      {children(disabled ? null : (event) => controls.start(event))}
    </Reorder.Item>
  );
}

/** Tay kéo ⋮⋮ tối giản cho nhóm gốc và loại con */
function DragHandle({
  startDrag,
  disabledLabel,
  dragLabel,
  subtle = false,
}: {
  startDrag: StartDrag;
  disabledLabel: string;
  dragLabel: string;
  subtle?: boolean;
}) {
  return (
    <AdminTooltip content={startDrag ? null : disabledLabel}>
      <span
        role="button"
        tabIndex={-1}
        aria-label={dragLabel}
        aria-disabled={!startDrag}
        onPointerDown={(event) => {
          if (!startDrag) return;
          event.preventDefault();
          startDrag(event);
        }}
        // Không để trình duyệt cuộn trang khi kéo tay trên màn cảm ứng
        style={{ touchAction: "none" }}
        className={cn(
          "grid h-6 w-4 shrink-0 place-items-center rounded text-[#A1A1AA] transition-colors",
          startDrag
            ? subtle
              ? "cursor-grab opacity-50 hover:text-[#09090B] group-hover/child:opacity-100 active:cursor-grabbing"
              : "cursor-grab hover:text-[#09090B] active:cursor-grabbing"
            : "cursor-not-allowed opacity-30"
        )}
      >
        <GripVertical size={13} aria-hidden />
      </span>
    </AdminTooltip>
  );
}

/**
 * Sơ đồ danh mục tối giản: mỗi nhóm gốc là một khối gọn với ký hiệu monogram 2 chữ cái (không icon minh họa rườm rà),
 * loại con hiển thị dạng danh sách phẳng bên trong — tối ưu độ thoáng và dễ đọc trong cột phải.
 */
export function CategoryTreeDiagram({
  tree,
  isExpanded,
  onToggleExpand,
  allCollapsed,
  onToggleAll,
  activeId,
  onActivate,
  reorderDisabled,
  onReorderStart,
  onReorder,
  onReorderEnd,
}: CategoryTreeDiagramProps) {
  const t = useTranslations("AdminPage.categories");
  const locale = useLocale();

  const totalCount = tree.reduce((sum, root) => sum + 1 + root.children.length, 0);
  const grandTotalProducts = tree.reduce((sum, root) => sum + totalProducts(root), 0);

  const activeRoot = activeId
    ? tree.find((root) => root.id === activeId || root.children.some((c) => c.id === activeId))
    : undefined;
  const isGroupDimmed = (rootId: string) => activeRoot !== undefined && activeRoot.id !== rootId;

  return (
    <section className={cn(ADMIN_CARD_CLASS, "p-4")}>
      <header className="space-y-3 border-b border-dashed border-[#E4E4E7] pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-tight text-[#09090B]">{t("diagram.title")}</h2>
            <p className="mt-1 text-xs text-[#71717A]">{t("diagram.storeMeta", { count: totalCount })}</p>
          </div>
          <button type="button" onClick={onToggleAll} className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 shrink-0 px-2.5 text-xs")}>
            {allCollapsed ? <ChevronsUpDown size={14} aria-hidden /> : <ChevronsDownUp size={14} aria-hidden />}
            {allCollapsed ? t("expandAll") : t("collapseAll")}
          </button>
        </div>

        {/* Thanh tỷ trọng sản phẩm mảnh theo nhóm gốc */}
        {grandTotalProducts > 0 && (
          <div className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-[#F4F4F5]">
            {tree.map((root) => {
              const count = totalProducts(root);
              if (count === 0) return null;
              const color = PRODUCT_GROUP_COLORS[root.group];
              const rootName = categoryName(root, locale);
              const pct = (count / grandTotalProducts) * 100;
              return (
                <AdminTooltip key={root.id} content={`${rootName} · ${count}`}>
                  <motion.span
                    onMouseEnter={() => onActivate(root.id)}
                    onMouseLeave={() => onActivate(null)}
                    initial={{ flexGrow: 0 }}
                    animate={{ flexGrow: Math.max(pct, 4) }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className={cn(
                      "h-full cursor-pointer rounded-full transition-opacity duration-200",
                      root.isActive ? color.line : "bg-[#D4D4D8]",
                      isGroupDimmed(root.id) && "opacity-30"
                    )}
                  />
                </AdminTooltip>
              );
            })}
          </div>
        )}
      </header>

      <div className="mt-4">
      {tree.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#71717A]">{t("noResults")}</p>
      ) : (
        <MotionConfig reducedMotion="user">
          <Reorder.Group
            axis="y"
            values={tree.map((root) => root.id)}
            onReorder={(ids: string[]) => onReorder(null, ids)}
            className="space-y-2"
          >
            {tree.map((root) => {
              const expanded = isExpanded(root.id);
              const color = PRODUCT_GROUP_COLORS[root.group];
              const groupCode = PRODUCT_GROUP_CODES[root.group];
              const rootName = categoryName(root, locale);
              const rootProducts = totalProducts(root);
              const rootActive = activeId === root.id;
              const groupDimmed = isGroupDimmed(root.id);

              return (
                <DraggableItem
                  key={root.id}
                  id={root.id}
                  parentId={null}
                  disabled={reorderDisabled}
                  onReorderStart={onReorderStart}
                  onReorderEnd={onReorderEnd}
                >
                  {(startRootDrag) => (
                    <div
                      className={cn(
                        "overflow-hidden rounded-xl border bg-white transition-[opacity,border-color,box-shadow] duration-150",
                        root.isActive ? "border-[#E4E4E7]" : "border-dashed border-[#D4D4D8]",
                        rootActive && "border-[#18181B] shadow-[0_4px_12px_-8px_rgba(9,9,11,0.35)]",
                        !rootActive && activeRoot?.id === root.id && "border-[#A1A1AA]",
                        groupDimmed && "opacity-40"
                      )}
                    >
                      {/* Đầu thẻ nhóm gốc: gọn 1 dòng */}
                      <div
                        onMouseEnter={() => onActivate(root.id)}
                        onMouseLeave={() => onActivate(null)}
                        className="flex select-none items-center gap-2 px-2 py-2"
                      >
                        <DragHandle
                          startDrag={startRootDrag}
                          disabledLabel={t("reorderDisabled")}
                          dragLabel={t("diagram.dragHandle", { name: rootName })}
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-md font-mono text-2xs font-semibold",
                            color.chip,
                            !root.isActive && "grayscale opacity-60"
                          )}
                        >
                          {groupCode}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "truncate text-sm font-semibold",
                                root.isActive ? "text-[#09090B]" : "text-[#A1A1AA]"
                              )}
                            >
                              {rootName}
                            </span>
                            {!root.isActive && (
                              <EyeOff size={12} className="shrink-0 text-[#A1A1AA]" aria-label={t("diagram.hidden")} />
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 font-mono text-2xs tabular-nums text-[#71717A]">{rootProducts}</span>

                        {root.children.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onToggleExpand(root.id)}
                            aria-expanded={expanded}
                            aria-label={expanded ? t("collapse", { name: rootName }) : t("expand", { name: rootName })}
                            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                          >
                            <ChevronDown
                              size={14}
                              className={cn("transition-transform duration-200", !expanded && "-rotate-90")}
                              aria-hidden
                            />
                          </button>
                        )}
                      </div>

                      {/* Danh sách loại con phẳng, không bo thẻ lồng nhau */}
                      <AnimatePresence initial={false}>
                        {expanded && root.children.length > 0 && (
                          <motion.div
                            key="children"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeOut" }}
                            className="overflow-hidden border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/70"
                          >
                            <Reorder.Group
                              axis="y"
                              values={root.children.map((child) => child.id)}
                              onReorder={(ids: string[]) => onReorder(root.id, ids)}
                              className="space-y-0.5 p-1.5"
                            >
                              {root.children.map((child) => {
                                const childName = categoryName(child, locale);
                                const childActive = activeId === child.id;
                                const childDimmed =
                                  activeId !== null && activeRoot?.id === root.id && !rootActive && !childActive;

                                return (
                                  <DraggableItem
                                    key={child.id}
                                    id={child.id}
                                    parentId={root.id}
                                    disabled={reorderDisabled}
                                    onReorderStart={onReorderStart}
                                    onReorderEnd={onReorderEnd}
                                  >
                                    {(startChildDrag) => (
                                      <div
                                        onMouseEnter={() => onActivate(child.id)}
                                        onMouseLeave={() => onActivate(null)}
                                        className={cn(
                                          "group/child flex select-none items-center gap-2 rounded-lg px-2 py-1.5 transition-colors duration-150",
                                          childActive ? "bg-white shadow-2xs ring-1 ring-[#18181B]" : "hover:bg-white/90",
                                          !child.isActive && "border border-dashed border-[#D4D4D8]",
                                          childDimmed && "opacity-45"
                                        )}
                                      >
                                        <DragHandle
                                          startDrag={startChildDrag}
                                          disabledLabel={t("reorderDisabled")}
                                          dragLabel={t("diagram.dragHandle", { name: childName })}
                                          subtle
                                        />
                                        <span
                                          aria-hidden
                                          className={cn(
                                            "size-1.5 shrink-0 rounded-full",
                                            child.isActive ? color.line : "bg-[#D4D4D8]"
                                          )}
                                        />
                                        <span
                                          className={cn(
                                            "min-w-0 flex-1 truncate text-sm",
                                            child.isActive ? "text-[#18181B]" : "text-[#A1A1AA]"
                                          )}
                                        >
                                          {childName}
                                        </span>
                                        {!child.isActive && (
                                          <EyeOff size={12} className="shrink-0 text-[#A1A1AA]" aria-label={t("diagram.hidden")} />
                                        )}
                                        <span className="shrink-0 font-mono text-2xs tabular-nums text-[#71717A]">
                                          {child.productCount}
                                        </span>
                                      </div>
                                    )}
                                  </DraggableItem>
                                );
                              })}
                            </Reorder.Group>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </DraggableItem>
              );
            })}
          </Reorder.Group>
        </MotionConfig>
      )}
      </div>

      <p className="mt-4 flex items-center gap-2 border-t border-dashed border-[#E4E4E7] pt-3.5 text-xs text-[#71717A]">
        <Info size={13} className="shrink-0" aria-hidden />
        {reorderDisabled ? t("reorderDisabled") : t("diagram.dragHint")}
      </p>
    </section>
  );
}
