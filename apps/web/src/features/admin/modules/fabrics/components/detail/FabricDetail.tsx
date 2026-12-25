"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowRightLeft, ChevronRight, Plus, Shirt, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  AdminConfirmActionDialog,
  AdminDetailHeader,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminMeasuringTape,
  AdminStatusText,
  AdminTextField,
  AdminTooltip,
  type AdminStatusTone,
} from "@/features/admin/core/ui";
import { CreateMaterialDialog } from "@/features/admin/modules/materials";
import {
  type AdminFabricRollDetailData,
  type FabricMovementInput,
  type FabricStockStatus,
} from "../../types/fabrics.types";
import { parseMeters, resolveFabricStatus, suggestThreshold, topsLeft } from "../../utils/fabricStock";
import { MOVEMENT_ICONS } from "../../utils/movementIcons";
import {
  recordFabricMovementAction,
  toggleFabricActiveAction,
  toggleFabricProductVisibilityAction,
  upsertFabricRollAction,
} from "../../actions/fabrics.actions";
import { FabricMovementDialog } from "../dialog/FabricMovementDialog";
import { FabricRelatedProductsDialog } from "../dialog/FabricRelatedProductsDialog";
import { FabricMeter } from "../shared/FabricMeter";

const STATUS_TONE: Record<FabricStockStatus, AdminStatusTone> = {
  OK: "success",
  LOW: "warning",
  OUT: "danger",
  INACTIVE: "neutral",
};

interface FabricDetailProps {
  data: AdminFabricRollDetailData;
}

/**
 * Màn hình chi tiết cây vải:
 * - Cột trái: Thông tin chung (chất liệu, màu, khổ vải, ngưỡng cảnh báo + thước tồn kho chỉ xem) & Lịch sử biến động cây vải
 * - Cột phải: Tóm tắt mã / thông số / thời gian / tình trạng, 2 thao tác mở dialog và nút Ngưng dùng / Dùng lại ở đáy thẻ
 */
export function FabricDetail({ data }: FabricDetailProps) {
  const t = useTranslations("AdminPage.fabrics");
  const tMat = useTranslations("AdminPage.materials");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();

  const [roll, setRoll] = useState(data.roll);
  const [products, setProducts] = useState(data.products);
  const now = data.now;

  // ─── Form Thông tin kho cây vải ───────────────────────────────────────────
  const [materialId, setMaterialId] = useState(roll.materialId);
  const [colorId, setColorId] = useState(roll.colorId ?? "");
  const [widthRaw, setWidthRaw] = useState(roll.widthCm ? String(roll.widthCm) : "");
  const [thresholdRaw, setThresholdRaw] = useState(String(roll.lowStockThreshold));

  // ─── Dialogs ─────────────────────────────────────────────────────────────
  const [isMovementOpen, setIsMovementOpen] = useState(false);
  const [isProductsDialogOpen, setIsProductsDialogOpen] = useState(false);
  const [isConfirmToggleOpen, setIsConfirmToggleOpen] = useState(false);
  const [addMaterialOpen, setAddMaterialOpen] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const material = data.materials.find((m) => m.id === materialId);
  const color = data.colors.find((c) => c.id === colorId);
  const availableColors = materialId ? data.colors.filter((c) => material?.colorIds?.includes(c.id)) : [];
  const swatchImg =
    material?.colorImages?.find((ci) => ci.colorId === colorId)?.image ||
    material?.colorImages?.find((ci) => ci.colorId === colorId)?.images?.[0] ||
    material?.closeupImages?.[0] ||
    null;

  // Danh sách các mẫu áo sử dụng chất liệu này (tự động theo materialId)
  const relatedProducts = materialId ? products.filter((p) => p.materialId === materialId) : [];

  const parsedWidth = widthRaw.trim() ? Number.parseInt(widthRaw, 10) : null;
  const effectiveWidth = parsedWidth !== null && Number.isFinite(parsedWidth) ? parsedWidth : null;
  const effectiveMetersPerTop = material?.metersPerTop ?? null;
  const effectiveMetersPerPants = material?.metersPerPants ?? null;
  const thresholdSuggestion = suggestThreshold(effectiveMetersPerTop, effectiveMetersPerPants);
  const parsedThreshold = thresholdRaw.trim() ? parseMeters(thresholdRaw) : thresholdSuggestion;
  const previewThreshold = parsedThreshold !== null && parsedThreshold >= 0 ? parsedThreshold : roll.lowStockThreshold;

  const localized = (item: { name: string; nameEn: string | null } | undefined) =>
    item ? (locale === "en" && item.nameEn ? item.nameEn : item.name) : "";
  const fmt = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  const status = resolveFabricStatus(roll);
  const displayName = material
    ? color
      ? `${localized(material)} · ${localized(color)}`
      : localized(material)
    : locale === "en" && roll.nameEn
      ? roll.nameEn
      : roll.name;
  const currentTops = topsLeft(roll.remainingMeters, effectiveMetersPerTop);

  // ─── Actions (React Query mutations) ───────────────────────────────────────
  const saveRollMutation = useMutation({
    mutationFn: (payload: Parameters<typeof upsertFabricRollAction>[0]) => upsertFabricRollAction(payload),
  });

  const movementMutation = useMutation({
    mutationFn: (input: FabricMovementInput) =>
      recordFabricMovementAction({
        fabricId: roll.id,
        type: input.type,
        meters: input.meters,
        orderCode: input.orderCode,
        note: input.note,
      }),
    onSuccess: (res, input) => {
      if (!res.success) {
        notify.error(res.error);
        return;
      }
      const { fabric, movement } = res.data;
      setRoll((prev) => ({
        ...prev,
        remainingMeters: fabric.remainingMeters,
        receivedMeters: fabric.receivedMeters,
        updatedAt: fabric.updatedAt,
        movements: [movement, ...prev.movements],
      }));
      setIsMovementOpen(false);
      notify.success(t(`toast.${input.type}`, { name: roll.name, meters: fmt(fabric.remainingMeters) }));
      router.refresh();
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: () => toggleFabricActiveAction({ fabricId: roll.id }),
    onSuccess: (res) => {
      if (!res.success) {
        notify.error(res.error);
        return;
      }
      setRoll((prev) => ({ ...prev, isActive: res.data.isActive }));
      setIsConfirmToggleOpen(false);
      notify.success(res.data.isActive ? t("toast.activated") : t("toast.deactivated"));
      router.refresh();
    },
  });

  const toggleProductMutation = useMutation({
    mutationFn: (targetProductId: string) => toggleFabricProductVisibilityAction({ productId: targetProductId }),
    onSuccess: (res, targetProductId) => {
      if (!res.success) {
        notify.error(res.error);
        return;
      }
      setProducts((prev) =>
        prev.map((item) => (item.id === targetProductId ? { ...item, isVisible: res.data.isActive } : item))
      );
      const targetProd = products.find((p) => p.id === targetProductId);
      notify.success(
        res.data.isActive
          ? t("toast.productShown", { name: targetProd?.name ?? "" })
          : t("toast.productHidden", { name: targetProd?.name ?? "" })
      );
      router.refresh();
    },
  });

  const isPending =
    saveRollMutation.isPending ||
    movementMutation.isPending ||
    toggleActiveMutation.isPending ||
    toggleProductMutation.isPending;

  const handleSaveInfo = (event?: FormEvent) => {
    if (event) event.preventDefault();
    if (!material) {
      notify.error(t("rollDialog.errors.material"));
      return;
    }

    const threshold = thresholdRaw.trim() ? parseMeters(thresholdRaw) : thresholdSuggestion;
    if (threshold === null || threshold < 0) {
      notify.error(t("rollDialog.errors.threshold"));
      return;
    }

    saveRollMutation.mutate(
      {
        id: roll.id,
        materialId,
        colorId: colorId || null,
        code: roll.code,
        widthCm: effectiveWidth,
        receivedMeters: roll.receivedMeters,
        lowStockThreshold: threshold,
      },
      {
        onSuccess: (res) => {
          if (!res.success) {
            notify.error(res.error);
            return;
          }
          setRoll((prev) => ({
            ...prev,
            materialId,
            colorId: colorId || null,
            name: color ? `${material.name} · ${color.name}` : material.name,
            nameEn: color
              ? `${material.nameEn || material.name} · ${color.nameEn || color.name}`
              : material.nameEn,
            widthCm: effectiveWidth,
            lowStockThreshold: threshold,
          }));
          notify.success(t("toast.updated"));
          router.refresh();
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <AdminDetailHeader
        backHref="/admin/inventory/fabrics"
        backLabel={t("backToList")}
        title={displayName}
        badge={<AdminStatusText tone={STATUS_TONE[status]}>{t(`status.${status}`)}</AdminStatusText>}
        actions={
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleSaveInfo()}
            className={cn(ADMIN_PRIMARY_BUTTON_CLASS, "h-9 px-4 text-xs")}
          >
            {saveRollMutation.isPending ? t("detail.saving") : t("save")}
          </button>
        }
      />

      <div className="space-y-6">
        {/* ─── CỘT TRÁI (CHÍNH) ─────────────────────────────────── */}
        <div className="space-y-6">
          {/* 1. Thẻ Thông tin chung */}
          <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
            <header className="px-4 py-4 sm:px-5">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.infoTitle")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("detail.infoHint")}</p>
            </header>

            <form onSubmit={handleSaveInfo} noValidate className="space-y-4 p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField label={t("rollDialog.field.material")} required>
                  <AdminFilterSelect
                    value={materialId}
                    onChange={(nextMatId) => {
                      setMaterialId(nextMatId);
                      const nextMat = data.materials.find((m) => m.id === nextMatId);
                      if (nextMat?.colorIds && nextMat.colorIds.length > 0) {
                        if (!nextMat.colorIds.includes(colorId)) {
                          setColorId(nextMat.colorIds[0]);
                        }
                      } else {
                        setColorId("");
                      }
                    }}
                    placeholder={t("rollDialog.placeholder.material")}
                    keepOpen={addMaterialOpen}
                    maxVisibleOptions={5}
                    footerAction={{
                      label: t("rollDialog.addMaterial"),
                      icon: Plus,
                      onSelect: () => setAddMaterialOpen(true),
                    }}
                    options={data.materials
                      .filter((item) => item.isActive || item.id === roll.materialId)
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
                    {swatchImg ? (
                      <AdminTooltip content={t("rollDialog.swatchViewTooltip")}>
                        <button
                          type="button"
                          onClick={() => setPreviewImageUrl(swatchImg)}
                          className="size-10 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-black/10 bg-[#FAFAFA] shadow-2xs transition-transform hover:scale-105 hover:ring-2 hover:ring-[#18181B]"
                          aria-label={t("rollDialog.swatchViewTooltip")}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- Preview ảnh mẫu vải kế thừa từ chất liệu */}
                          <img src={swatchImg} alt="" className="size-full object-cover" />
                        </button>
                      </AdminTooltip>
                    ) : color?.hex ? (
                      <span
                        className="size-10 shrink-0 rounded-xl border border-black/10 shadow-2xs"
                        style={{ backgroundColor: color.hex }}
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

                <AdminTextField
                  label={t("rollDialog.field.threshold")}
                  hint={t("rollDialog.hint.threshold", { meters: format.number(thresholdSuggestion) })}
                  value={thresholdRaw}
                  onValueChange={(val) => setThresholdRaw(val.replace(/[^0-9.,]/g, ""))}
                  placeholder={String(thresholdSuggestion)}
                  inputMode="decimal"
                  suffix={<span className="pr-1 font-mono text-xs text-[#71717A]">m</span>}
                />

                {/* Thước dây đo tồn kho dùng chung với Thuộc tính kích thước (chỉ xem, không kéo thả) */}
                <div className="sm:col-span-2">
                  <AdminMeasuringTape>
                    <FabricMeter
                      remaining={roll.remainingMeters}
                      received={roll.receivedMeters}
                      threshold={previewThreshold}
                      status={status}
                      tops={currentTops}
                      hideTicks
                    />
                  </AdminMeasuringTape>
                </div>
              </div>
            </form>
          </section>

          {/* 2. Thẻ Lịch sử biến động cây vải */}
          <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
            <header className="px-4 py-4 sm:px-5">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.historyTitle")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("detail.historyHint")}</p>
            </header>

            <div className="p-4 sm:p-5">
              {roll.movements.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#71717A]">{t("detail.historyEmpty")}</p>
              ) : (
                <ul className="space-y-1">
                  {roll.movements.map((m, idx) => {
                    const Icon = MOVEMENT_ICONS[m.type];
                    const isLatest = idx === 0;
                    const isLast = idx === roll.movements.length - 1;

                    return (
                      <li key={m.id} className="flex items-stretch gap-3 sm:gap-3.5">
                        <div className="flex flex-col items-center">
                          <span
                            className={cn(
                              "grid size-6 shrink-0 place-items-center rounded-full border bg-white shadow-2xs transition-colors",
                              isLatest ? "border-[#18181B] text-[#09090B]" : "border-[#E4E4E7] text-[#71717A]"
                            )}
                            aria-hidden
                          >
                            <Icon size={12} />
                          </span>
                          {!isLast && <div className="my-1 w-px flex-1 bg-[#E4E4E7]" aria-hidden />}
                        </div>

                        <div className={cn("min-w-0 flex-1", !isLast && "pb-4")}>
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-[#09090B]">
                                  {t(`movementType.${m.type}`)}
                                </span>
                                {m.orderCode && (
                                  <span className="font-mono text-2xs text-[#71717A]">· {m.orderCode}</span>
                                )}
                              </div>

                              {m.note && (
                                <p className="mt-1 line-clamp-2 break-words pr-2 text-xs leading-relaxed text-[#52525B]">
                                  {m.note}
                                </p>
                              )}

                              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-2xs text-[#A1A1AA]">
                                <span>{m.actorName}</span>
                                <span>·</span>
                                <time dateTime={m.createdAt}>
                                  {format.dateTime(new Date(m.createdAt), { dateStyle: "short", timeStyle: "short" })}
                                </time>
                                <span>·</span>
                                <span>{format.relativeTime(new Date(m.createdAt), new Date(now))}</span>
                              </p>
                            </div>

                            <div className="shrink-0 pt-0.5 text-right font-mono">
                              <span
                                className={cn(
                                  "block text-xs font-semibold tabular-nums",
                                  m.delta > 0 ? "text-emerald-700" : "text-[#09090B]"
                                )}
                              >
                                {m.delta > 0 ? "+" : m.delta < 0 ? "−" : "±"}
                                {fmt(Math.abs(m.delta))} m
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* ─── CỘT PHẢI (PREVIEW) ─────────────── */}
        <AdminRightRailSlot>
          <aside className="w-full">
            <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
              <header className="px-5 py-4">
                <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.stockTitle")}</h2>
              </header>

              <div className="px-5 py-2 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#71717A]">{t("rollDialog.field.code")}</span>
                  <span className="font-mono font-medium text-[#09090B]">{roll.code}</span>
                </div>
                {material && (
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[#71717A]">{t("column.materialSpecs")}</span>
                    <span className="font-mono text-[#09090B]">
                      {effectiveWidth && effectiveMetersPerTop
                        ? t("rollDialog.specsSummary", { width: effectiveWidth, quota: fmt(effectiveMetersPerTop) })
                        : "—"}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#71717A]">{t("detail.createdAt")}</span>
                  <span className="font-mono text-[#09090B]">
                    {format.dateTime(new Date(roll.receivedAt), { dateStyle: "short" })}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#71717A]">{t("detail.updatedAt")}</span>
                  <span className="text-[#09090B]">{format.relativeTime(new Date(roll.updatedAt), new Date(now))}</span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#71717A]">{t("column.status")}</span>
                  <AdminStatusText tone={STATUS_TONE[status]}>{t(`status.${status}`)}</AdminStatusText>
                </div>
              </div>

              {/* Thao tác nhanh mở dialog: Điều chỉnh tồn kho & Mẫu áo sử dụng chất liệu */}
              <div className="px-5 py-3">
                <div className="divide-y divide-dashed divide-[#E4E4E7]">
                  <div className="pb-1">
                    <button
                      type="button"
                      onClick={() => setIsMovementOpen(true)}
                      className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA]"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors group-hover:text-[#09090B]">
                        <ArrowRightLeft size={15} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[#09090B]">{t("movement.title")}</span>
                        <span className="block truncate text-xs text-[#71717A]">{t("detail.movementActionHint")}</span>
                      </span>
                      <ChevronRight
                        size={16}
                        aria-hidden
                        className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                      />
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setIsProductsDialogOpen(true)}
                      className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA]"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors group-hover:text-[#09090B]">
                        <Shirt size={15} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[#09090B]">
                          {t("rollDialog.relatedProductsTitle")}
                        </span>
                        <span className="block truncate text-xs text-[#71717A]">
                          {t("detail.relatedProductsActionHint", { count: relatedProducts.length })}
                        </span>
                      </span>
                      <ChevronRight
                        size={16}
                        aria-hidden
                        className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Nút Ngưng dùng / Dùng lại cây vải ở cuối thẻ Preview (đồng bộ với màn Sản phẩm) */}
              <div className="px-5 py-3.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setIsConfirmToggleOpen(true)}
                  className={
                    roll.isActive
                      ? "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-sm font-medium text-[#3F3F46] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                      : "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-[#18181B] text-sm font-medium text-white transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                  }
                >
                  {toggleActiveMutation.isPending
                    ? t("detail.saving")
                    : roll.isActive
                      ? t("menu.deactivate")
                      : t("menu.activate")}
                </button>
              </div>
            </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      {isMovementOpen && (
        <FabricMovementDialog
          roll={roll}
          material={material}
          hex={null}
          initialType="CUT"
          now={now}
          onOpenChange={setIsMovementOpen}
          onSubmit={(input) => movementMutation.mutate(input)}
        />
      )}

      {isProductsDialogOpen && (
        <FabricRelatedProductsDialog
          open={isProductsDialogOpen}
          onOpenChange={setIsProductsDialogOpen}
          products={relatedProducts}
          colorId={null}
          isPending={isPending}
          onToggleProduct={(targetProductId) => toggleProductMutation.mutate(targetProductId)}
        />
      )}

      <AdminConfirmActionDialog
        open={isConfirmToggleOpen}
        onOpenChange={setIsConfirmToggleOpen}
        tone={roll.isActive ? "danger" : "default"}
        pending={toggleActiveMutation.isPending}
        title={roll.isActive ? t("detail.confirmDeactivateTitle") : t("detail.confirmActivateTitle")}
        description={
          roll.isActive
            ? t("detail.confirmDeactivateDesc", { name: displayName })
            : t("detail.confirmActivateDesc", { name: displayName })
        }
        confirmLabel={roll.isActive ? t("menu.deactivate") : t("menu.activate")}
        onConfirm={() => toggleActiveMutation.mutate()}
      />

      {addMaterialOpen && <CreateMaterialDialog onOpenChange={setAddMaterialOpen} />}

      {previewImageUrl && (
        <AdminDialog
          open={Boolean(previewImageUrl)}
          onOpenChange={(open) => {
            if (!open) setPreviewImageUrl(null);
          }}
          title={<span className="sr-only">{t("rollDialog.swatchPreviewTitle")}</span>}
          bare
          disableDivider
          size="sm"
          className="max-w-[340px] overflow-hidden rounded-2xl sm:max-w-[400px] [&>header]:hidden"
        >
          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#F4F4F5]">
            {/* eslint-disable-next-line @next/next/no-img-element -- Preview ảnh mẫu vải phóng to */}
            <img src={previewImageUrl} alt="" className="size-full select-none object-cover" />
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
              <button
                type="button"
                title={t("rollDialog.close")}
                aria-label={t("rollDialog.close")}
                onClick={() => setPreviewImageUrl(null)}
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-black/80 focus-visible:outline-none"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}
