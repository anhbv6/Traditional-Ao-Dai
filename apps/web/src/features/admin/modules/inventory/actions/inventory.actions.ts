"use server";

import { revalidatePath, updateTag } from "next/cache";
import { type z } from "zod";
import { Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { adjustProductStockSchema } from "../schemas/inventory.schemas";
import { MAX_SKU_STOCK } from "../types/inventory.types";
import { REASON_MODE } from "../utils/skuStock";
import { getReservedSkuQuantities } from "../queries/inventory.queries";

class StockConflictError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/**
 * Điều chỉnh tồn các SKU của một sản phẩm (nhập hàng, kiểm kê, bán tại tiệm...) trong một transaction:
 * - Cộng / trừ (`ADD` / `SUBTRACT`) dùng `increment` / `decrement` có điều kiện để tránh ghi đè đơn online đồng thời.
 * - Kiểm kê (`SET`) đối chiếu `expectedStock` trước khi đặt lại số đếm thực tế.
 * - Ghi AuditLog kèm lý do và từng thay đổi trước → sau chính xác theo DB.
 */
export async function adjustProductStockAction(raw: z.input<typeof adjustProductStockSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_INVENTORY" });
  if (!auth.success) return auth;
  const input = parseActionInput(adjustProductStockSchema, raw);
  if (!input.success) return input;
  const { productId, reason, note, changes } = input.data;

  const variantIds = [...new Set(changes.map((change) => change.variantId))];
  if (variantIds.length !== changes.length) {
    return { success: false as const, error: "VALIDATION_ERROR" };
  }

  const mode = REASON_MODE[reason];

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "ProductVariant" WHERE "id" IN (${Prisma.join(variantIds)}) ORDER BY "id" FOR UPDATE`;
      const variants = await tx.productVariant.findMany({
        where: { productId, id: { in: variantIds }, size: { not: "CUSTOM" } },
        select: { id: true, sku: true, stock: true },
      });
      if (variants.length !== variantIds.length) {
        throw new StockConflictError("INVENTORY_VARIANT_NOT_FOUND");
      }

      const existingMap = new Map(variants.map((variant) => [variant.id, variant]));
      const reserved = mode === "SET" ? await getReservedSkuQuantities(tx, variantIds) : new Map<string, number>();
      const updatedRows: { id: string; stock: number; updatedAt: string }[] = [];
      const auditChanges: { sku: string; from: number; to: number }[] = [];

      for (const change of changes) {
        const existing = existingMap.get(change.variantId)!;

        if (mode === "ADD") {
          if (change.units === 0) continue;
          const res = await tx.productVariant.updateMany({
            where: { id: change.variantId, productId, stock: { lte: MAX_SKU_STOCK - change.units } },
            data: { stock: { increment: change.units } },
          });
          if (res.count === 0) throw new StockConflictError("INVENTORY_MAX_EXCEEDED");

          const after = await tx.productVariant.findUniqueOrThrow({
            where: { id: change.variantId },
            select: { id: true, stock: true, updatedAt: true },
          });
          updatedRows.push({ id: after.id, stock: after.stock, updatedAt: after.updatedAt.toISOString() });
          auditChanges.push({ sku: existing.sku, from: after.stock - change.units, to: after.stock });
        } else if (mode === "SUBTRACT") {
          if (change.units === 0) continue;
          const res = await tx.productVariant.updateMany({
            where: { id: change.variantId, productId, stock: { gte: change.units } },
            data: { stock: { decrement: change.units } },
          });
          if (res.count === 0) throw new StockConflictError("INVENTORY_INSUFFICIENT_STOCK");

          const after = await tx.productVariant.findUniqueOrThrow({
            where: { id: change.variantId },
            select: { id: true, stock: true, updatedAt: true },
          });
          updatedRows.push({ id: after.id, stock: after.stock, updatedAt: after.updatedAt.toISOString() });
          auditChanges.push({ sku: existing.sku, from: after.stock + change.units, to: after.stock });
        } else {
          const expected = change.expectedStock;
          const held = reserved.get(change.variantId) ?? 0;
          if (expected === undefined || change.expectedReservedStock !== held || existing.stock !== expected) throw new StockConflictError("INVENTORY_STOCK_CONFLICT");
          const availableAfter = change.units - held;
          if (availableAfter < 0) throw new StockConflictError("INVENTORY_INSUFFICIENT_STOCK");
          if (availableAfter === expected) continue;
          const res = await tx.productVariant.updateMany({
            where: { id: change.variantId, productId, stock: expected },
            data: { stock: availableAfter },
          });
          if (res.count === 0) throw new StockConflictError("INVENTORY_STOCK_CONFLICT");

          const after = await tx.productVariant.findUniqueOrThrow({
            where: { id: change.variantId },
            select: { id: true, stock: true, updatedAt: true },
          });
          updatedRows.push({ id: after.id, stock: after.stock, updatedAt: after.updatedAt.toISOString() });
          auditChanges.push({ sku: existing.sku, from: expected, to: after.stock });
        }
      }

      return { updatedRows, auditChanges };
    });

    if (result.auditChanges.length > 0) {
      await recordAudit({
        actorId: auth.user.id,
        action: "INVENTORY_ADJUSTED",
        targetType: "PRODUCT",
        targetId: productId,
        metadata: {
          reason,
          note: note || null,
          changes: result.auditChanges,
        },
      });
    }

    revalidatePath("/[locale]/admin/inventory/skus", "page");
    revalidatePath("/[locale]/admin/inventory/history", "page");
    revalidatePath("/[locale]/admin/products", "page");
    revalidatePath("/[locale]/admin/products/[id]", "page");
    revalidatePath("/[locale]/admin/dashboard", "page");
    updateTag("catalog");
    revalidatePath("/vi/products");
    revalidatePath("/en/products");

    return {
      success: true as const,
      data: result.updatedRows,
    };
  } catch (error) {
    if (error instanceof StockConflictError) {
      return { success: false as const, error: error.code };
    }
    console.error("Lỗi adjustProductStockAction:", error);
    return { success: false as const, error: "INVENTORY_UPDATE_FAILED" };
  }
}
