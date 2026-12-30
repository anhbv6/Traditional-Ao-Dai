"use server";

import { type z } from "zod";
import { revalidatePath } from "next/cache";
import { type Prisma } from "@repo/db";
import { PRODUCT_GROUP_TRAITS } from "@repo/shared/sizing";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import {
  getAdminSizeChartDetailQuery,
  getAdminSizeChartsQuery,
  sizeChartUsageWhere,
} from "../queries/sizeCharts.queries";
import {
  createSizeChartSchema,
  quickCreateSizeAttributeSchema,
  saveSizeChartGridSchema,
  sizeChartIdSchema,
  toggleSizeChartSchema,
  updateSizeChartInfoSchema,
} from "../schemas/sizeCharts.schemas";
import { buildStarterSizeChart } from "../utils/sizeChartStarter";

const ACCESS = ADMIN_MODULE_ACCESS.sizeCharts;

const EXCLUDED_SIZE_CODES = new Set(["CUSTOM", "FREE_SIZE"]);

/** Server Action: lấy danh sách ký hiệu size đang hoạt động từ nhóm thuộc tính SIZE trong DB */
export async function getSizeLabelSuggestionsAction() {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  try {
    const values = await prisma.attributeValue.findMany({
      where: { group: { code: "SIZE" }, isActive: true },
      select: { code: true, name: true },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    const labels = values
      .map((item) => (item.code || item.name).trim())
      .filter((code) => Boolean(code) && !EXCLUDED_SIZE_CODES.has(code.toUpperCase()));
    return { success: true as const, data: labels };
  } catch (error) {
    console.error("Lỗi getSizeLabelSuggestionsAction:", error);
    return { success: false as const, error: "SIZE_CHART_QUERY_FAILED" };
  }
}

/**
 * Server Action: thêm nhanh một kích thước mới vào nhóm thuộc tính SIZE ngay từ lưới Bảng size mẫu
 */
export async function quickCreateSizeAttributeAction(raw: z.input<typeof quickCreateSizeAttributeSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(quickCreateSizeAttributeSchema, raw);
  if (!input.success) return input;

  const label = input.data.label.trim().toUpperCase();
  const code = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9_-]/g, "")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 40);

  if (!code || EXCLUDED_SIZE_CODES.has(code)) {
    return { success: false as const, error: "ATTRIBUTE_CODE_INVALID" };
  }

  try {
    const sizeGroup = await prisma.attributeGroup.findUnique({ where: { code: "SIZE" }, select: { id: true } });
    if (!sizeGroup) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };

    const existing = await prisma.attributeValue.findUnique({
      where: { groupId_code: { groupId: sizeGroup.id, code } },
      select: { id: true, code: true, isActive: true },
    });
    if (existing) {
      if (!existing.isActive) {
        await prisma.attributeValue.update({ where: { id: existing.id }, data: { isActive: true, name: label } });
        await recordAudit({
          actorId: auth.user.id,
          action: "ATTRIBUTE_UPDATED",
          targetType: "ATTRIBUTE",
          targetId: existing.id,
          metadata: { group: "SIZE", code: existing.code, isActive: true },
        });
        revalidatePath("/[locale]/admin/catalog/attributes", "page");
      }
      return { success: true as const, data: { label: existing.code } };
    }

    const last = await prisma.attributeValue.findFirst({
      where: { groupId: sizeGroup.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const created = await prisma.attributeValue.create({
      data: {
        groupId: sizeGroup.id,
        code,
        name: label,
        isActive: true,
        position: (last?.position ?? -1) + 1,
      },
      select: { id: true, code: true },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_CREATED",
      targetType: "ATTRIBUTE",
      targetId: created.id,
      metadata: { group: "SIZE", code: created.code },
    });
    revalidatePath("/[locale]/admin/catalog/attributes", "page");
    revalidatePath("/[locale]/admin/products", "page");

    return { success: true as const, data: { label: created.code } };
  } catch (error) {
    console.error("Lỗi quickCreateSizeAttributeAction:", error);
    return { success: false as const, error: "ATTRIBUTE_CREATE_FAILED" };
  }
}

function revalidateSizeCharts(sizeChartId?: string) {
  revalidatePath("/[locale]/admin/catalog/size-charts", "page");
  if (sizeChartId) revalidatePath("/[locale]/admin/catalog/size-charts/[id]", "page");
  revalidatePath("/[locale]/admin/catalog/categories", "page");
}

type SizeChartInfo = z.infer<typeof createSizeChartSchema>;

/** Cột thông tin của bảng size để ghi Prisma (chuỗi rỗng → null; nhóm không may đo như Giày guốc bỏ phụ phí & vải cộng thêm) */
function toSizeChartInfoData(values: SizeChartInfo) {
  const supportsTailoring = PRODUCT_GROUP_TRAITS[values.group].customMeasurement !== null;
  return {
    name: values.name,
    nameEn: values.nameEn || null,
    group: values.group,
    description: values.description || null,
    descriptionEn: values.descriptionEn || null,
    measurementGuide: values.measurementGuide || null,
    measurementGuideEn: values.measurementGuideEn || null,
    guideImage: values.guideImage || null,
    bigsizeSurchargeType: supportsTailoring ? values.surchargeType : null,
    bigsizeSurchargeValue: supportsTailoring && values.surchargeType ? values.surchargeValue : null,
    bigsizeExtraFabric: supportsTailoring ? values.extraFabric : null,
  };
}

/**
 * Server Action: tạo bảng size từ dialog (đủ thông tin) với các cột số đo gợi ý theo nhóm hàng — số liệu nhập sau ở
 * màn chi tiết. Bảng mới chưa có hàng size nên luôn ở trạng thái chưa áp dụng.
 */
export async function createSizeChartAction(raw: z.input<typeof createSizeChartSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(createSizeChartSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const created = await prisma.sizeChart.create({
      data: {
        ...toSizeChartInfoData(values),
        // Bảng mới chưa có số liệu → chưa áp dụng để khách không thấy bảng rỗng
        isActive: false,
        ...buildStarterSizeChart(values.group),
      },
      select: { id: true },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "SIZE_CHART_CREATED",
      targetType: "SIZE_CHART",
      targetId: created.id,
      metadata: { name: values.name, group: values.group },
    });
    revalidateSizeCharts();

    return { success: true as const, data: { id: created.id } };
  } catch (error) {
    console.error("Lỗi createSizeChartAction:", error);
    return { success: false as const, error: "SIZE_CHART_CREATE_FAILED" };
  }
}

/**
 * Server Action: sửa thông tin bảng size từ dialog (tên, ghi chú, nhóm hàng, hướng dẫn đo, phụ phí bigsize, áp dụng).
 * Lưới số đo lưu riêng bằng `saveSizeChartGridAction`.
 */
export async function updateSizeChartInfoAction(raw: z.input<typeof updateSizeChartInfoSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(updateSizeChartInfoSchema, raw);
  if (!input.success) return input;
  const { sizeChartId, isActive, ...values } = input.data;

  try {
    const existing = await prisma.sizeChart.findUnique({
      where: { id: sizeChartId },
      select: { group: true, _count: { select: { rows: true, categories: true, products: true } } },
    });
    if (!existing) return { success: false as const, error: "SIZE_CHART_NOT_FOUND" };
    // Bảng đang gắn cho loại sản phẩm hoặc trực tiếp cho sản phẩm thì không đổi nhóm hàng — tránh áp bảng áo dài cho quần/guốc
    const groupChanged = values.group !== existing.group;
    if (groupChanged && (existing._count.categories > 0 || existing._count.products > 0)) {
      return { success: false as const, error: "SIZE_CHART_GROUP_LOCKED" };
    }
    if (!groupChanged && isActive && existing._count.rows === 0) {
      return { success: false as const, error: "SIZE_CHART_EMPTY" };
    }

    if (groupChanged) {
      // Đổi nhóm hàng (chỉ khi bảng chưa gắn loại/sản phẩm): dọn sạch cột/hàng cũ và khởi tạo lại cột gợi ý theo nhóm mới
      await prisma.$transaction(async (tx) => {
        await tx.sizeChartColumn.deleteMany({ where: { sizeChartId } });
        await tx.sizeChartRow.deleteMany({ where: { sizeChartId } });
        await tx.sizeChart.update({
          where: { id: sizeChartId },
          data: {
            ...toSizeChartInfoData(values),
            isActive: false,
            ...buildStarterSizeChart(values.group),
          },
        });
      });
    } else {
      await prisma.sizeChart.update({ where: { id: sizeChartId }, data: { ...toSizeChartInfoData(values), isActive } });
    }

    await recordAudit({
      actorId: auth.user.id,
      action: "SIZE_CHART_UPDATED",
      targetType: "SIZE_CHART",
      targetId: sizeChartId,
      metadata: { name: values.name, group: values.group, isActive: groupChanged ? false : isActive, groupChanged },
    });
    revalidateSizeCharts(sizeChartId);

    return { success: true as const, data: { id: sizeChartId } };
  } catch (error) {
    console.error("Lỗi updateSizeChartInfoAction:", error);
    return { success: false as const, error: "SIZE_CHART_UPDATE_FAILED" };
  }
}

/**
 * Server Action: lưu lưới số đo (cột + hàng) từ dialog nhập bảng size. Ghi lại từ đầu trong một transaction vì dialog
 * luôn gửi đủ bảng; xóa hết hàng thì bảng tự ngừng áp dụng (khách không thấy bảng rỗng).
 */
export async function saveSizeChartGridAction(raw: z.input<typeof saveSizeChartGridSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(saveSizeChartGridSchema, raw);
  if (!input.success) return input;
  const { sizeChartId, columns, rows } = input.data;

  try {
    const existing = await prisma.sizeChart.findUnique({ where: { id: sizeChartId }, select: { id: true, group: true } });
    if (!existing) return { success: false as const, error: "SIZE_CHART_NOT_FOUND" };

    const supportsTailoring = PRODUCT_GROUP_TRAITS[existing.group].customMeasurement !== null;
    const columnKeys = new Set<string>(columns.map((column) => column.key));
    await prisma.$transaction([
      prisma.sizeChartColumn.deleteMany({ where: { sizeChartId } }),
      prisma.sizeChartRow.deleteMany({ where: { sizeChartId } }),
      prisma.sizeChartColumn.createMany({
        data: columns.map((column, position) => ({
          ...column,
          bigsizeFrom: supportsTailoring ? column.bigsizeFrom : null,
          sizeChartId,
          position,
        })),
      }),
      prisma.sizeChartRow.createMany({
        data: rows.map((row, position) => ({
          sizeChartId,
          position,
          sizeLabel: row.sizeLabel.trim(),
          // Chỉ giữ số đo của các cột còn trong bảng
          values: Object.fromEntries(
            Object.entries(row.values).filter(([key]) => columnKeys.has(key))
          ) as Prisma.InputJsonObject,
        })),
      }),
      ...(rows.length === 0
        ? [prisma.sizeChart.update({ where: { id: sizeChartId }, data: { isActive: false } })]
        : [prisma.sizeChart.update({ where: { id: sizeChartId }, data: { updatedAt: new Date() } })]),
    ]);

    await recordAudit({
      actorId: auth.user.id,
      action: "SIZE_CHART_UPDATED",
      targetType: "SIZE_CHART",
      targetId: sizeChartId,
      metadata: { columns: columns.length, rows: rows.length },
    });
    revalidateSizeCharts(sizeChartId);

    return { success: true as const, data: { id: sizeChartId } };
  } catch (error) {
    console.error("Lỗi saveSizeChartGridAction:", error);
    return { success: false as const, error: "SIZE_CHART_UPDATE_FAILED" };
  }
}

/**
 * Server Action: nhân bản bảng size (VD từ "Truyền thống" sang "Truyền thống ôm") — bản sao ở trạng thái chưa áp dụng
 */
export async function duplicateSizeChartAction(sizeChartId: string) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(sizeChartIdSchema, { sizeChartId });
  if (!input.success) return input;

  try {
    const source = await prisma.sizeChart.findUnique({
      where: { id: sizeChartId },
      include: { columns: true, rows: true },
    });
    if (!source) return { success: false as const, error: "SIZE_CHART_NOT_FOUND" };

    const copy = await prisma.sizeChart.create({
      data: {
        name: `${source.name} (bản sao)`,
        nameEn: source.nameEn ? `${source.nameEn} (copy)` : null,
        group: source.group,
        description: source.description,
        descriptionEn: source.descriptionEn,
        measurementGuide: source.measurementGuide,
        measurementGuideEn: source.measurementGuideEn,
        guideImage: source.guideImage,
        isActive: false,
        bigsizeSurchargeType: source.bigsizeSurchargeType,
        bigsizeSurchargeValue: source.bigsizeSurchargeValue,
        bigsizeExtraFabric: source.bigsizeExtraFabric,
        columns: {
          create: source.columns.map(({ key, position, validMin, validMax, bigsizeFrom }) => ({
            key,
            position,
            validMin,
            validMax,
            bigsizeFrom,
          })),
        },
        rows: {
          create: source.rows.map(({ sizeLabel, position, values }) => ({
            sizeLabel,
            position,
            values: (values ?? {}) as Prisma.InputJsonValue,
          })),
        },
      },
      select: { id: true },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "SIZE_CHART_DUPLICATED",
      targetType: "SIZE_CHART",
      targetId: copy.id,
      metadata: { sourceId: sizeChartId },
    });
    revalidateSizeCharts();

    return { success: true as const, data: { id: copy.id, charts: await getAdminSizeChartsQuery() } };
  } catch (error) {
    console.error("Lỗi duplicateSizeChartAction:", error);
    return { success: false as const, error: "SIZE_CHART_CREATE_FAILED" };
  }
}

/**
 * Server Action: bật/tắt áp dụng. Tắt bảng đang có sản phẩm dùng thì storefront ẩn bảng size và gợi ý size của các sản phẩm đó.
 */
export async function toggleSizeChartAction(raw: z.input<typeof toggleSizeChartSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(toggleSizeChartSchema, raw);
  if (!input.success) return input;
  const { sizeChartId, isActive } = input.data;

  try {
    const chart = await prisma.sizeChart.findUnique({
      where: { id: sizeChartId },
      select: { _count: { select: { rows: true } } },
    });
    if (!chart) return { success: false as const, error: "SIZE_CHART_NOT_FOUND" };
    if (isActive && chart._count.rows === 0) return { success: false as const, error: "SIZE_CHART_EMPTY" };

    await prisma.sizeChart.update({ where: { id: sizeChartId }, data: { isActive } });
    await recordAudit({
      actorId: auth.user.id,
      action: isActive ? "SIZE_CHART_ACTIVATED" : "SIZE_CHART_DEACTIVATED",
      targetType: "SIZE_CHART",
      targetId: sizeChartId,
    });
    revalidateSizeCharts(sizeChartId);

    return { success: true as const, data: { sizeChartId, isActive } };
  } catch (error) {
    console.error("Lỗi toggleSizeChartAction:", error);
    return { success: false as const, error: "SIZE_CHART_UPDATE_FAILED" };
  }
}

/**
 * Server Action: xóa bảng size chưa được dùng. Đang gắn cho sản phẩm/loại sản phẩm thì chặn
 * (khóa ngoại SetNull sẽ âm thầm gỡ bảng size khỏi sản phẩm).
 */
export async function deleteSizeChartAction(sizeChartId: string) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(sizeChartIdSchema, { sizeChartId });
  if (!input.success) return input;

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "SizeChart" WHERE "id" = ${sizeChartId} FOR UPDATE`;
      const chart = await tx.sizeChart.findUnique({
        where: { id: sizeChartId },
        select: { name: true, _count: { select: { categories: true } } },
      });
      if (!chart) return { ok: false as const, error: "SIZE_CHART_NOT_FOUND" as const };
      const productCount = await tx.product.count({ where: sizeChartUsageWhere(sizeChartId) });
      if (chart._count.categories > 0 || productCount > 0) return { ok: false as const, error: "SIZE_CHART_IN_USE" as const };

      await tx.sizeChart.delete({ where: { id: sizeChartId } });
      return { ok: true as const, name: chart.name };
    });
    if (!deleted.ok) return { success: false as const, error: deleted.error };

    await recordAudit({
      actorId: auth.user.id,
      action: "SIZE_CHART_DELETED",
      targetType: "SIZE_CHART",
      targetId: sizeChartId,
      metadata: { name: deleted.name },
    });
    revalidateSizeCharts();

    return { success: true as const, data: { id: sizeChartId } };
  } catch (error) {
    console.error("Lỗi deleteSizeChartAction:", error);
    return { success: false as const, error: "SIZE_CHART_DELETE_FAILED" };
  }
}

/**
 * Server Action (chỉ đọc): chi tiết bảng size để mở dialog sửa thông tin ngay từ màn danh sách
 */
export async function getSizeChartDetailAction(sizeChartId: string) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(sizeChartIdSchema, { sizeChartId });
  if (!input.success) return input;

  const detail = await getAdminSizeChartDetailQuery(input.data.sizeChartId);
  if (!detail) return { success: false as const, error: "SIZE_CHART_NOT_FOUND" };
  return { success: true as const, data: detail };
}
