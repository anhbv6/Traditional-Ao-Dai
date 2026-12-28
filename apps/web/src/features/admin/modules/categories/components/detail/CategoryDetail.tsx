"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  FilePenLine,
  Library,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUP_TRAITS } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDetailHeader,
  AdminFilterSelect,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { createStarterGrid, SizeChartTable, type AdminSizeChartDetail } from "@/features/admin/modules/size-charts";
import { updateCategoryAction } from "../../actions/categories.actions";
import { type AdminCategoryNode, type SizeChartOption } from "../../types/categories.types";
import { categoryName } from "../../utils/categoryName";
import { getGroupTraitKeys, groupUsesSizeChart, PRODUCT_GROUP_ICONS } from "../../utils/productGroupMeta";
import { type CategorySizeChartGrid } from "../dialog/CategorySizeChartDialog";
import { CategoryStatusBadge } from "../shared/CategoryStatusBadge";

// Dialog chỉ cần khi thao tác nên tách khỏi bundle đầu trang
const CategoryEditorDialog = dynamic(() =>
  import("../dialog/CategoryEditorDialog").then((m) => m.CategoryEditorDialog)
);
const CategorySizeChartDialog = dynamic(() =>
  import("../dialog/CategorySizeChartDialog").then((m) => m.CategorySizeChartDialog)
);
const ConfirmDeleteCategoryDialog = dynamic(() =>
  import("../dialog/ConfirmDeleteCategoryDialog").then((m) => m.ConfirmDeleteCategoryDialog)
);

function Card({
  title,
  subtitle,
  aside,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#09090B]">{title}</h2>
          {subtitle && <div className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{subtitle}</div>}
        </div>
        {aside}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Dòng thông tin gọn ở cột phải — cùng kiểu với StaffDetail */
function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-[#71717A]">{label}</span>
      <span className="min-w-0 text-right text-[#09090B]">{children}</span>
    </div>
  );
}

/** Đang mở dialog: sửa loại này, hoặc thêm loại con vào nó */
type EditorState = { mode: "edit" } | { mode: "addChild" };

interface CategoryDetailProps {
  node: AdminCategoryNode;
  roots: AdminCategoryNode[];
  sizeCharts: SizeChartOption[];
  /** Bảng size của loại sản phẩm (nhóm gốc luôn null) */
  sizeChart: AdminSizeChartDetail | null;
}

/**
 * Màn chi tiết loại sản phẩm (chỉ xem):
 * - Cột chính: danh sách loại con (nhóm gốc) hoặc bảng size (loại con; khi chưa gắn có 2 lựa chọn tạo mới / chọn bảng cũ ngay tại chỗ).
 * - Cột phải (`AdminRightRailSlot`): thẻ Thông tin chung + đường dẫn có nút sao chép + mô tả theo phong cách StaffDetail.
 */
export function CategoryDetail({ node, roots, sizeCharts, sizeChart }: CategoryDetailProps) {
  const t = useTranslations("AdminPage.categories");
  const tSizing = useTranslations("AdminPage.sizing");
  const notify = useNotify();
  const router = useRouter();
  const locale = useLocale();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

  // Thiết lập nhanh bảng size khi loại con chưa gắn bảng nào
  const [customChartOpen, setCustomChartOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [isApplyingChart, setIsApplyingChart] = useState(false);

  const isVi = locale === "vi";
  const name = categoryName(node, locale);
  const description = isVi ? node.description || node.descriptionEn : node.descriptionEn || node.description;

  const isRoot = node.parentId === null;
  const parentNode = roots.find((root) => root.id === node.parentId) ?? null;
  const GroupIcon = PRODUCT_GROUP_ICONS[node.group];

  // Số liệu của nhóm gốc tính cả loại con
  const children = node.children;
  const productCount = node.productCount + children.reduce((sum, child) => sum + child.productCount, 0);
  const skuCount = node.skuCount + children.reduce((sum, child) => sum + child.skuCount, 0);
  const canDelete = node.children.length === 0 && node.productCount === 0;

  const usesChart = groupUsesSizeChart(node.group);
  const matchingCharts = sizeCharts.filter((chart) => chart.group === node.group);
  const traits = PRODUCT_GROUP_TRAITS[node.group];

  const handleCopySlug = () => {
    void navigator.clipboard?.writeText(`/${node.slug}`);
    setCopiedSlug(true);
    window.setTimeout(() => setCopiedSlug(false), 1800);
  };

  /** Tạo payload cơ sở giữ nguyên toàn bộ thông tin hiện tại của loại khi gắn nhanh bảng size */
  const baseUpdatePayload = () => ({
    categoryId: node.id,
    name: node.name,
    nameEn: node.nameEn ?? "",
    slug: node.slug,
    description: node.description ?? "",
    descriptionEn: node.descriptionEn ?? "",
    group: node.group,
    isActive: node.isActive,
    parentId: node.parentId,
  });

  const handleAttachPresetChart = async () => {
    if (!selectedPresetId || isApplyingChart) return;
    setIsApplyingChart(true);
    try {
      const res = await updateCategoryAction({
        ...baseUpdatePayload(),
        sizeChartMode: "preset",
        defaultSizeChartId: selectedPresetId,
        sizeChart: null,
      });
      if (!res.success) {
        notify.error(res.error, "CATEGORY_UPDATE_FAILED");
        return;
      }
      notify.success(t("detail.chart.attached"));
      setSelectedPresetId("");
      router.refresh();
    } finally {
      setIsApplyingChart(false);
    }
  };

  const handleCreateCustomChart = async (grid: CategorySizeChartGrid) => {
    setIsApplyingChart(true);
    try {
      const res = await updateCategoryAction({
        ...baseUpdatePayload(),
        sizeChartMode: "custom",
        defaultSizeChartId: "",
        sizeChart: {
          columns: grid.columns,
          rows: grid.rows.map((row) => ({ sizeLabel: row.sizeLabel.trim(), values: row.values })),
        },
      });
      if (!res.success) {
        notify.error(res.error, "CATEGORY_UPDATE_FAILED");
        return;
      }
      notify.success(t("detail.chart.created"));
      setCustomChartOpen(false);
      router.refresh();
    } finally {
      setIsApplyingChart(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminDetailHeader
        backHref="/admin/catalog/categories"
        backLabel={t("detail.back")}
        title={name}
        badge={<CategoryStatusBadge isActive={node.isActive} />}
        actions={
          <>
            {canDelete && (
              <button type="button" onClick={() => setDeleting(true)} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <Trash2 size={15} aria-hidden /> {t("menu.delete")}
              </button>
            )}
            <button type="button" onClick={() => setEditor({ mode: "edit" })} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              <Pencil size={15} aria-hidden /> {t("menu.edit")}
            </button>
          </>
        }
      />

      <div className="space-y-5">
        {/* Cột chính: loại con (nếu nhóm gốc) hoặc bảng size / quy chuẩn nhóm hàng (nếu loại con) */}
        <div className="min-w-0 space-y-5">
          {isRoot && (
            <Card
              title={`${t("detail.sections.children")} (${children.length})`}
              subtitle={t("detail.childrenHint", { name })}
              aside={
                <button
                  type="button"
                  onClick={() => setEditor({ mode: "addChild" })}
                  className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 px-3 text-xs")}
                >
                  <Plus size={14} aria-hidden /> {t("menu.addChild")}
                </button>
              }
            >
              {children.length === 0 ? (
                <p className="py-6 text-center text-sm italic text-[#A1A1AA]">{t("detail.noChildren")}</p>
              ) : (
                <div className="divide-y divide-[#F4F4F5]">
                  {children.map((child) => (
                    <Link
                      key={child.id}
                      href={`/admin/catalog/categories/${child.id}`}
                      className="group -mx-2 flex items-center justify-between rounded-lg px-3 py-3.5 transition-colors hover:bg-[#F4F4F5]/70"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#18181B] transition-colors group-hover:text-emerald-800">
                            {categoryName(child, locale)}
                          </span>
                          {!child.isActive && <CategoryStatusBadge isActive={false} />}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                          <span className="font-mono">/{child.slug}</span>
                          <span aria-hidden="true" className="text-[#D4D4D8]">
                            ·
                          </span>
                          <span>{t("detail.stats.productUnit", { count: child.productCount })}</span>
                          <span aria-hidden="true" className="text-[#D4D4D8]">
                            ·
                          </span>
                          <span>{t("detail.stats.skuUnit", { count: child.skuCount })}</span>
                        </div>
                      </div>
                      <ChevronRight
                        size={16}
                        className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#18181B]"
                        aria-hidden
                      />
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )}

          {!isRoot && usesChart && (
            <Card
              title={t("detail.sections.sizeChart")}
              subtitle={
                sizeChart ? (
                  <>
                    <span className="font-medium text-[#3F3F46]">{sizeChart.name}</span>
                    {!sizeChart.isActive && <span className="text-amber-700"> · {t("editor.chartInactive")}</span>}
                  </>
                ) : (
                  <span className="text-amber-700">{t("noChart")}</span>
                )
              }
              aside={
                sizeChart && (
                  <Link
                    href={`/admin/catalog/size-charts/${sizeChart.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#3F3F46] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  >
                    {t("detail.chart.open")} <ArrowUpRight size={14} aria-hidden />
                  </Link>
                )
              }
            >
              {sizeChart ? (
                <SizeChartTable chart={sizeChart} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Lựa chọn 1: Tạo mới bảng size riêng ngay tại màn chi tiết */}
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-white p-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#09090B]">
                          <FilePenLine size={15} aria-hidden />
                        </span>
                        <h3 className="text-sm font-semibold text-[#09090B]">
                          {t("detail.chart.createOptionTitle")}
                        </h3>
                        <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
                          {t("editor.sizeMode.recommended")}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#71717A]">
                        {t("detail.chart.createOptionHint")}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplyingChart}
                      onClick={() => setCustomChartOpen(true)}
                      className={cn(ADMIN_PRIMARY_BUTTON_CLASS, "w-full justify-center")}
                    >
                      <Plus size={15} aria-hidden /> {t("detail.chart.createOptionAction")}
                    </button>
                  </div>

                  {/* Lựa chọn 2: Chọn từ bảng size mẫu đã có cùng nhóm hàng */}
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]/60 p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B]">
                          <Library size={15} aria-hidden />
                        </span>
                        <h3 className="text-sm font-semibold text-[#09090B]">
                          {t("detail.chart.pickOptionTitle")}
                        </h3>
                      </div>
                      <p className="text-xs leading-relaxed text-[#71717A]">
                        {t("detail.chart.pickOptionHint")}
                      </p>
                    </div>

                    {matchingCharts.length > 0 ? (
                      <div className="flex items-center gap-2">
                        <AdminFilterSelect
                          value={selectedPresetId}
                          placeholder={t("detail.chart.pickPlaceholder")}
                          options={matchingCharts.map((chart) => ({
                            value: chart.id,
                            label: chart.isActive ? chart.name : `${chart.name} (${t("editor.chartInactive")})`,
                          }))}
                          onChange={setSelectedPresetId}
                          disabled={isApplyingChart}
                          className="h-9 min-w-0 flex-1"
                        />
                        <button
                          type="button"
                          disabled={!selectedPresetId || isApplyingChart}
                          onClick={() => void handleAttachPresetChart()}
                          className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-9 shrink-0")}
                        >
                          {isApplyingChart ? t("processing") : t("detail.chart.applyAction")}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#D4D4D8] bg-white px-3 py-2 text-xs text-[#71717A]">
                        <span>{t("detail.chart.noMatchingPreset")}</span>
                        <Link
                          href="/admin/catalog/size-charts"
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-[#09090B] hover:underline"
                        >
                          {t("detail.chart.managePresets")}
                          <ArrowUpRight size={12} aria-hidden />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}

          {!isRoot && !usesChart && (
            <Card title={t("detail.sections.sizeChart")} subtitle={t("detail.sections.sizeChartUnusedHint")}>
              <p className="text-sm text-[#52525B]">{t("editor.noSizeChart")}</p>
              <p className="mt-2 text-xs text-[#71717A]">
                {[
                  ...getGroupTraitKeys(node.group).map((trait) => tSizing(`trait.${trait}`)),
                  tSizing(`sellUnit.${traits.sellUnit}`),
                ].join(" · ")}
              </p>
            </Card>
          )}
        </div>

        {/* Cột phải: Thông tin chung theo phong cách thẻ hồ sơ của StaffDetail */}
        <AdminRightRailSlot>
          <aside className="w-full">
            <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
              <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] text-[#09090B]">
                <GroupIcon size={22} aria-hidden />
              </div>

              <div className="text-center">
                <p className="truncate text-body font-semibold text-[#09090B]">{name}</p>
                <p className="mt-0.5 truncate text-xs text-[#71717A]">{tSizing(`group.${node.group}`)}</p>
              </div>

              <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
                <h2 className="text-base font-semibold text-[#09090B]">{t("detail.sections.general")}</h2>
                <div className="mt-3 space-y-2.5">
                  <InfoRow label={t("slug")}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="break-all font-mono text-xs">/{node.slug}</span>
                      <AdminTooltip content={copiedSlug ? t("detail.info.copied") : t("detail.info.copy")}>
                        <button
                          type="button"
                          onClick={handleCopySlug}
                          aria-label={t("detail.info.copy")}
                          className="shrink-0 cursor-pointer text-[#A1A1AA] hover:text-[#09090B]"
                        >
                          {copiedSlug ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </AdminTooltip>
                    </span>
                  </InfoRow>

                  <InfoRow label={isRoot ? t("field.parentShort") : t("field.parent")}>
                    {isRoot ? (
                      <span className="text-[#52525B]">{t("detail.info.rootGroup")}</span>
                    ) : parentNode ? (
                      <Link
                        href={`/admin/catalog/categories/${parentNode.id}`}
                        className="inline-flex items-center gap-1 font-medium text-[#09090B] hover:underline"
                      >
                        <span className="truncate">{categoryName(parentNode, locale)}</span>
                        <ArrowUpRight size={13} className="shrink-0 text-[#71717A]" aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-[#A1A1AA]">{t("detail.info.none")}</span>
                    )}
                  </InfoRow>

                  <InfoRow label={t("detail.info.group")}>{tSizing(`group.${node.group}`)}</InfoRow>

                  <InfoRow label={t("detail.stats.products")}>
                    <span className="tabular-nums">{t("detail.stats.productUnit", { count: productCount })}</span>
                    {isRoot && children.length > 0 && (
                      <span className="ml-1 text-xs text-[#71717A]">
                        ({t("detail.stats.directCount", { count: node.productCount })})
                      </span>
                    )}
                  </InfoRow>

                  <InfoRow label={isRoot ? t("detail.stats.children") : t("detail.stats.skus")}>
                    <span className="tabular-nums">
                      {isRoot
                        ? t("detail.stats.childUnit", { count: children.length })
                        : t("detail.stats.skuUnit", { count: skuCount })}
                    </span>
                  </InfoRow>
                </div>
              </div>

              <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
                <p className="text-xs font-medium text-[#71717A]">{t("field.description")}</p>
                {description ? (
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#18181B]">{description}</p>
                ) : (
                  <p className="mt-1.5 text-sm italic text-[#A1A1AA]">
                    {isVi ? t("detail.info.none") : t("detail.info.noEnglish")}
                  </p>
                )}
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      {editor && (
        <CategoryEditorDialog
          key={editor.mode}
          node={editor.mode === "edit" ? node : null}
          parent={editor.mode === "addChild" ? node : null}
          roots={roots}
          sizeCharts={sizeCharts}
          onOpenChange={(open) => !open && setEditor(null)}
          onSaved={() => router.refresh()}
        />
      )}

      {customChartOpen && (
        <CategorySizeChartDialog
          group={node.group}
          typeName={node.name}
          initial={createStarterGrid(node.group)}
          onCancel={() => {
            if (!isApplyingChart) setCustomChartOpen(false);
          }}
          onDone={(grid) => void handleCreateCustomChart(grid)}
        />
      )}

      {deleting && (
        <ConfirmDeleteCategoryDialog
          category={node}
          onOpenChange={setDeleting}
          onDeleted={() => router.push("/admin/catalog/categories")}
        />
      )}
    </div>
  );
}
