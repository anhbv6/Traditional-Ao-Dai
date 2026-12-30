"use server";

import { revalidatePath, updateTag } from "next/cache";
import { type z } from "zod";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { saleEventSelect, toAdminSaleEvent } from "../queries/saleEvents.queries";
import {
  createSaleEventSchema,
  saleEventIdSchema,
  setSaleEventStatusSchema,
  updateSaleEventSchema,
} from "../schemas/saleEvents.schemas";
import { saleState } from "../utils/saleRules";

type FormOutput = z.output<typeof createSaleEventSchema>;

function revalidateSaleEvents(saleEventId?: string) {
  revalidatePath("/[locale]/admin/sale-events", "page");
  if (saleEventId) revalidatePath("/[locale]/admin/sale-events/[id]", "page");
  updateTag("catalog");
  revalidatePath("/vi/products");
  revalidatePath("/en/products");
}

function toBaseData(values: FormOutput) {
  return {
    name: values.name,
    nameEn: values.nameEn || null,
    badge: values.badge,
    badgeEn: values.badgeEn || null,
    description: values.description || null,
    descriptionEn: values.descriptionEn || null,
    startAt: new Date(values.startAt),
    endAt: new Date(values.endAt),
    discountType: values.discountType,
    value: values.value,
    scope: values.scope,
    scopeIds: values.scope === "ALL" ? [] : values.scopeIds,
    excludeCustom: values.excludeCustom,
    excludedProductIds: values.excludedProductIds,
    perCustomerLimit: values.perCustomerLimit,
    stackWithCoupon: values.stackWithCoupon,
    showCountdown: values.showCountdown,
    featuredOnHome: values.featuredOnHome,
  };
}

/** Đảm bảo tối đa 1 chương trình ghim trang chủ trong cùng khoảng thời gian (AGENTS.md §8) */
async function clearOverlappingHomeFeatured(
  tx: Prisma.TransactionClient,
  params: { excludeId?: string; startAt: Date; endAt: Date }
) {
  // Khóa tư vấn mức transaction chống 2 lần công bố đồng thời cùng giữ featuredOnHome = true
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042001)`;
  await tx.saleEvent.updateMany({
    where: {
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      featuredOnHome: true,
      status: { in: ["PUBLISHED", "PAUSED"] },
      endedEarlyAt: null,
      startAt: { lt: params.endAt },
      endAt: { gt: params.startAt },
    },
    data: { featuredOnHome: false },
  });
}

/** Tạo chương trình sale mới (nháp hoặc công bố ngay) */
export async function createSaleEventAction(raw: z.input<typeof createSaleEventSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.saleEvents);
  if (!auth.success) return auth;
  const input = parseActionInput(createSaleEventSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const activeRules = values.productRules.filter((rule) => rule.overridePrice !== null || rule.quota !== null);
    const baseData = toBaseData(values);

    const created = await prisma.$transaction(async (tx) => {
      if (values.publish && baseData.featuredOnHome) {
        await clearOverlappingHomeFeatured(tx, { startAt: baseData.startAt, endAt: baseData.endAt });
      }
      return tx.saleEvent.create({
        data: {
          ...baseData,
          status: values.publish ? "PUBLISHED" : "DRAFT",
          createdById: auth.user.id,
          productRules:
            activeRules.length > 0
              ? {
                  create: activeRules.map((rule) => ({
                    productId: rule.productId,
                    overridePrice: rule.overridePrice,
                    quota: rule.quota,
                  })),
                }
              : undefined,
        },
        select: saleEventSelect,
      });
    });

    await recordAudit({
      actorId: auth.user.id,
      action: values.publish ? "SALE_EVENT_PUBLISHED" : "SALE_EVENT_CREATED",
      targetType: "SALE_EVENT",
      targetId: created.id,
      metadata: { name: created.name, status: created.status },
    });

    revalidateSaleEvents();
    return { success: true as const, data: toAdminSaleEvent(created, null) };
  } catch (error) {
    console.error("Lỗi createSaleEventAction:", error);
    return { success: false as const, error: "SALE_EVENT_CREATE_FAILED" };
  }
}

/** Cập nhật chương trình sale — chương trình đã kết thúc chỉ xem, không sửa */
export async function updateSaleEventAction(raw: z.input<typeof updateSaleEventSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.saleEvents);
  if (!auth.success) return auth;
  const input = parseActionInput(updateSaleEventSchema, raw);
  if (!input.success) return input;
  const { saleEventId, values } = input.data;

  try {
    const existing = await prisma.saleEvent.findUnique({
      where: { id: saleEventId },
      select: {
        id: true,
        status: true,
        startAt: true,
        endAt: true,
        endedEarlyAt: true,
        productRules: { select: { productId: true, sold: true } },
      },
    });
    if (!existing) return { success: false as const, error: "SALE_EVENT_NOT_FOUND" };

    const currentState = saleState(
      {
        status: existing.status,
        startAt: existing.startAt.toISOString(),
        endAt: existing.endAt.toISOString(),
        endedEarlyAt: existing.endedEarlyAt ? existing.endedEarlyAt.toISOString() : null,
      },
      new Date().toISOString()
    );
    if (currentState === "ENDED") return { success: false as const, error: "SALE_EVENT_ALREADY_ENDED" };

    const isStarted = currentState === "RUNNING" || currentState === "PAUSED";
    const baseData = toBaseData(values);
    // Chương trình đã bắt đầu chạy → khóa thời điểm bắt đầu ở server
    const effectiveStartAt = isStarted ? existing.startAt : baseData.startAt;
    if (baseData.endAt <= effectiveStartAt) {
      return { success: false as const, error: "SALE_EVENT_INVALID_DATES" };
    }

    const nextStatus = existing.status === "DRAFT" ? (values.publish ? "PUBLISHED" : "DRAFT") : existing.status;
    // Chương trình đang công bố / tạm dừng bắt buộc luôn giữ đủ điều kiện công bố (không bị bypass khi client gửi publish: false)
    if (nextStatus !== "DRAFT") {
      if (
        !values.badge.trim() ||
        values.value <= 0 ||
        (values.scope !== "ALL" && values.scopeIds.length === 0)
      ) {
        return { success: false as const, error: "SALE_EVENT_INVALID" };
      }
    }
    const soldMap = new Map(existing.productRules.map((item) => [item.productId, item.sold]));
    const activeRules = values.productRules.filter(
      (rule) => rule.overridePrice !== null || rule.quota !== null || (soldMap.get(rule.productId) ?? 0) > 0
    );
    const keptIds = new Set(activeRules.map((rule) => rule.productId));

    const updated = await prisma.$transaction(async (tx) => {
      if (nextStatus !== "DRAFT" && baseData.featuredOnHome) {
        await clearOverlappingHomeFeatured(tx, {
          excludeId: saleEventId,
          startAt: effectiveStartAt,
          endAt: baseData.endAt,
        });
      }

      // Xóa các rule không còn giá tay / suất và chưa bán suất nào
      await tx.saleEventProduct.deleteMany({
        where: {
          saleEventId,
          sold: 0,
          productId: { notIn: [...keptIds] },
        },
      });

      for (const rule of activeRules) {
        await tx.saleEventProduct.upsert({
          where: { saleEventId_productId: { saleEventId, productId: rule.productId } },
          create: {
            saleEventId,
            productId: rule.productId,
            overridePrice: rule.overridePrice,
            quota: rule.quota,
          },
          update: {
            overridePrice: rule.overridePrice,
            quota: rule.quota,
          },
        });
      }

      return tx.saleEvent.update({
        where: { id: saleEventId },
        data: {
          ...baseData,
          startAt: effectiveStartAt,
          status: nextStatus,
        },
        select: saleEventSelect,
      });
    });

    await recordAudit({
      actorId: auth.user.id,
      action: existing.status === "DRAFT" && nextStatus === "PUBLISHED" ? "SALE_EVENT_PUBLISHED" : "SALE_EVENT_UPDATED",
      targetType: "SALE_EVENT",
      targetId: saleEventId,
      metadata: { name: updated.name, status: updated.status },
    });

    revalidateSaleEvents(saleEventId);
    return { success: true as const, data: toAdminSaleEvent(updated, null) };
  } catch (error) {
    console.error("Lỗi updateSaleEventAction:", error);
    return { success: false as const, error: "SALE_EVENT_UPDATE_FAILED" };
  }
}

/** Tạm dừng hoặc tiếp tục chương trình sale */
export async function setSaleEventStatusAction(raw: z.input<typeof setSaleEventStatusSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.saleEvents);
  if (!auth.success) return auth;
  const input = parseActionInput(setSaleEventStatusSchema, raw);
  if (!input.success) return input;
  const { saleEventId, status } = input.data;

  try {
    const existing = await prisma.saleEvent.findUnique({
      where: { id: saleEventId },
      select: {
        id: true,
        name: true,
        badge: true,
        value: true,
        scope: true,
        scopeIds: true,
        featuredOnHome: true,
        status: true,
        startAt: true,
        endAt: true,
        endedEarlyAt: true,
      },
    });
    if (!existing) return { success: false as const, error: "SALE_EVENT_NOT_FOUND" };

    const now = new Date();
    const currentState = saleState(
      {
        status: existing.status,
        startAt: existing.startAt.toISOString(),
        endAt: existing.endAt.toISOString(),
        endedEarlyAt: existing.endedEarlyAt ? existing.endedEarlyAt.toISOString() : null,
      },
      now.toISOString()
    );
    if (currentState === "ENDED") return { success: false as const, error: "SALE_EVENT_ALREADY_ENDED" };

    // Không cho tạm dừng bản nháp chưa công bố
    if (existing.status === "DRAFT" && status === "PAUSED") {
      return { success: false as const, error: "SALE_EVENT_INVALID" };
    }

    // Công bố bản nháp từ màn danh sách → kiểm tra đủ điều kiện công bố như màn chi tiết
    if (existing.status === "DRAFT" && status === "PUBLISHED") {
      if (
        !existing.badge.trim() ||
        Number(existing.value) <= 0 ||
        existing.endAt <= now ||
        existing.endAt <= existing.startAt ||
        (existing.scope !== "ALL" && existing.scopeIds.length === 0)
      ) {
        return { success: false as const, error: "SALE_EVENT_INVALID" };
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (status === "PUBLISHED" && existing.featuredOnHome) {
        await clearOverlappingHomeFeatured(tx, {
          excludeId: saleEventId,
          startAt: existing.startAt,
          endAt: existing.endAt,
        });
      }
      return tx.saleEvent.update({
        where: { id: saleEventId },
        data: { status },
        select: saleEventSelect,
      });
    });

    await recordAudit({
      actorId: auth.user.id,
      action: status === "PAUSED" ? "SALE_EVENT_PAUSED" : existing.status === "DRAFT" ? "SALE_EVENT_PUBLISHED" : "SALE_EVENT_RESUMED",
      targetType: "SALE_EVENT",
      targetId: saleEventId,
      metadata: { name: existing.name },
    });

    revalidateSaleEvents(saleEventId);
    return { success: true as const, data: toAdminSaleEvent(updated, null) };
  } catch (error) {
    console.error("Lỗi setSaleEventStatusAction:", error);
    return { success: false as const, error: "SALE_EVENT_UPDATE_FAILED" };
  }
}

/** Kết thúc sớm chương trình sale đang chạy / tạm dừng / sắp diễn ra */
export async function endSaleEventEarlyAction(raw: z.input<typeof saleEventIdSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.saleEvents);
  if (!auth.success) return auth;
  const input = parseActionInput(saleEventIdSchema, raw);
  if (!input.success) return input;
  const { saleEventId } = input.data;

  try {
    const existing = await prisma.saleEvent.findUnique({
      where: { id: saleEventId },
      select: { id: true, name: true, status: true, endAt: true, endedEarlyAt: true },
    });
    if (!existing) return { success: false as const, error: "SALE_EVENT_NOT_FOUND" };
    if (existing.status === "DRAFT") return { success: false as const, error: "SALE_EVENT_INVALID" };
    if (existing.endedEarlyAt || existing.endAt <= new Date()) {
      return { success: false as const, error: "SALE_EVENT_ALREADY_ENDED" };
    }

    const updated = await prisma.saleEvent.update({
      where: { id: saleEventId },
      data: { endedEarlyAt: new Date(), featuredOnHome: false },
      select: saleEventSelect,
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "SALE_EVENT_ENDED_EARLY",
      targetType: "SALE_EVENT",
      targetId: saleEventId,
      metadata: { name: existing.name },
    });

    revalidateSaleEvents(saleEventId);
    return { success: true as const, data: toAdminSaleEvent(updated, null) };
  } catch (error) {
    console.error("Lỗi endSaleEventEarlyAction:", error);
    return { success: false as const, error: "SALE_EVENT_UPDATE_FAILED" };
  }
}

/** Xóa chương trình sale — chỉ xóa được nháp hoặc sắp diễn ra chưa có đơn nào */
export async function deleteSaleEventAction(raw: z.input<typeof saleEventIdSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.saleEvents);
  if (!auth.success) return auth;
  const input = parseActionInput(saleEventIdSchema, raw);
  if (!input.success) return input;
  const { saleEventId } = input.data;

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "SaleEvent" WHERE "id" = ${saleEventId} FOR UPDATE`;
      const existing = await tx.saleEvent.findUnique({
        where: { id: saleEventId },
        select: {
          id: true,
          name: true,
          status: true,
          startAt: true,
          endAt: true,
          endedEarlyAt: true,
          _count: { select: { orderItems: true } },
        },
      });
      if (!existing) return { ok: false as const, error: "SALE_EVENT_NOT_FOUND" as const };

      const state = saleState(
        {
          status: existing.status,
          startAt: existing.startAt.toISOString(),
          endAt: existing.endAt.toISOString(),
          endedEarlyAt: existing.endedEarlyAt ? existing.endedEarlyAt.toISOString() : null,
        },
        new Date().toISOString()
      );
      if (existing._count.orderItems > 0 || (state !== "DRAFT" && state !== "SCHEDULED")) {
        return { ok: false as const, error: "SALE_EVENT_IN_USE" as const };
      }

      await tx.saleEvent.delete({ where: { id: saleEventId } });
      return { ok: true as const, name: existing.name };
    });
    if (!deleted.ok) return { success: false as const, error: deleted.error };

    await recordAudit({
      actorId: auth.user.id,
      action: "SALE_EVENT_DELETED",
      targetType: "SALE_EVENT",
      targetId: saleEventId,
      metadata: { name: deleted.name },
    });

    revalidateSaleEvents();
    return { success: true as const, data: { id: saleEventId } };
  } catch (error) {
    console.error("Lỗi deleteSaleEventAction:", error);
    return { success: false as const, error: "SALE_EVENT_DELETE_FAILED" };
  }
}
