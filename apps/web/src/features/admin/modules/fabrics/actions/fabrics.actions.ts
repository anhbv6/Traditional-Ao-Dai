"use server";

import { revalidatePath, updateTag } from "next/cache";
import { type z } from "zod";
import { Prisma } from "@repo/db";
import { toVnd } from "@repo/shared";
import { canUseMaterial } from "@repo/shared/materials";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { computeNextSequentialCode } from "../../../core/server/sequenceCode.server";
import { isProductReadyToActivate } from "@/features/admin/modules/products";
import {
  recordFabricMovementSchema,
  upsertFabricRollSchema,
  toggleFabricActiveSchema,
  toggleFabricProductVisibilitySchema,
} from "../schemas/fabrics.schemas";
import { applyMovement, roundMeters } from "../utils/fabricStock";

/** Xóa cache thư mục vải storefront ngay khi tồn kho / trạng thái cây vải thay đổi */
function revalidateStorefrontFabrics() {
  updateTag("fabrics");
  revalidatePath("/vi/fabrics");
  revalidatePath("/en/fabrics");
}

function revalidateFabrics(fabricId?: string) {
  revalidatePath("/[locale]/admin/inventory/fabrics", "page");
  if (fabricId) revalidatePath("/[locale]/admin/inventory/fabrics/[id]", "page");
  revalidatePath("/[locale]/admin/inventory/history", "page");
  revalidatePath("/[locale]/admin/catalog/materials", "page");
  revalidatePath("/[locale]/admin/dashboard", "page");
  revalidateStorefrontFabrics();
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/**
 * Ghi nhận một biến động trên cây vải (cắt may, nhập thêm, hao hụt, kiểm kê)
 * và cập nhật số mét tồn kho tương ứng trong một transaction.
 */
export async function recordFabricMovementAction(raw: z.input<typeof recordFabricMovementSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_INVENTORY" });
  if (!auth.success) return auth;
  const input = parseActionInput(recordFabricMovementSchema, raw);
  if (!input.success) return input;
  const { fabricId, type, meters, orderCode, note } = input.data;

  try {
    // Khóa dòng cây vải trong transaction để chống race condition khi nhiều người cùng ghi biến động
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Fabric" WHERE "id" = ${fabricId} FOR UPDATE`;
      const fabric = await tx.fabric.findUnique({
        where: { id: fabricId },
        select: { id: true, code: true, remainingMeters: true, receivedMeters: true, material: { select: { name: true, status: true } } },
      });
      if (!fabric) {
        return { error: "FABRIC_NOT_FOUND" as const };
      }
      if (type === "RESTOCK" && fabric.material && !canUseMaterial(fabric.material.status)) {
        return { error: "MATERIAL_UNAVAILABLE" as const };
      }

      const currentRemaining = Number(fabric.remainingMeters);
      const balanceAfter = applyMovement(currentRemaining, type, meters);

      if (balanceAfter < 0) {
        return { error: "FABRIC_INSUFFICIENT_STOCK" as const };
      }

      const delta = roundMeters(balanceAfter - currentRemaining);
      const currentReceived = Number(fabric.receivedMeters ?? currentRemaining);
      const newReceived = type === "RESTOCK" ? Math.max(currentReceived, balanceAfter) : undefined;

      const updatedFabric = await tx.fabric.update({
        where: { id: fabricId },
        data: {
          remainingMeters: balanceAfter,
          ...(newReceived !== undefined ? { receivedMeters: newReceived } : {}),
        },
        select: { id: true, remainingMeters: true, receivedMeters: true, updatedAt: true },
      });
      const movement = await tx.fabricMovement.create({
        data: {
          fabricId,
          type,
          delta,
          balanceAfter,
          orderCode: orderCode || null,
          note: note || null,
          actorId: auth.user.id,
        },
        select: {
          id: true,
          type: true,
          delta: true,
          balanceAfter: true,
          orderCode: true,
          note: true,
          createdAt: true,
        },
      });

      return { fabric, updatedFabric, movement, delta, balanceAfter };
    });

    if ("error" in txResult) {
      return { success: false as const, error: txResult.error };
    }
    const { fabric, updatedFabric, movement, delta, balanceAfter } = txResult;

    await recordAudit({
      actorId: auth.user.id,
      action: `FABRIC_MOVEMENT_${type}`,
      targetType: "FABRIC",
      targetId: fabricId,
      metadata: {
        code: fabric.code,
        material: fabric.material.name,
        type,
        meters,
        delta,
        balanceAfter,
        orderCode: orderCode || null,
        note: note || null,
      },
    });

    revalidateFabrics(fabricId);

    return {
      success: true as const,
      data: {
        fabric: {
          ...updatedFabric,
          remainingMeters: Number(updatedFabric.remainingMeters),
          receivedMeters: Number(updatedFabric.receivedMeters ?? updatedFabric.remainingMeters),
          updatedAt: updatedFabric.updatedAt.toISOString(),
        },
        movement: {
          ...movement,
          delta: Number(movement.delta),
          balanceAfter: Number(movement.balanceAfter),
          actorName: auth.user.name ?? auth.user.email ?? "Admin",
          createdAt: movement.createdAt.toISOString(),
        },
      },
    };
  } catch (error) {
    console.error("Lỗi recordFabricMovementAction:", error);
    return { success: false as const, error: "FABRIC_MOVEMENT_FAILED" };
  }
}

/**
 * Thêm mới hoặc chỉnh sửa thông tin cây vải.
 * Khi tạo mới, tự động tạo một biến động khởi đầu loại RESTOCK với số mét ban đầu.
 */
export async function upsertFabricRollAction(raw: z.input<typeof upsertFabricRollSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_INVENTORY" });
  if (!auth.success) return auth;
  const input = parseActionInput(upsertFabricRollSchema, raw);
  if (!input.success) return input;
  const { id, materialId, colorId, code, widthCm, receivedMeters, lowStockThreshold } = input.data;

  try {
    // Nếu có chọn màu thì bắt buộc tồn tại trong nhóm thuộc tính COLOR
    if (colorId) {
      const validColor = await prisma.attributeValue.findFirst({
        where: { id: colorId, group: { code: "COLOR" } },
        select: { id: true },
      });
      if (!validColor) return { success: false as const, error: "ATTRIBUTE_NOT_FOUND" };
    }

    if (id) {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Material" WHERE "id" = ${materialId} FOR SHARE`;
        const [selectedMaterial, roll, duplicate] = await Promise.all([
          tx.material.findUnique({ where: { id: materialId }, select: { status: true } }),
          tx.fabric.findUnique({ where: { id }, select: { id: true, materialId: true } }),
          tx.fabric.findFirst({ where: { code, NOT: { id } }, select: { id: true } }),
        ]);
        if (!roll) throw new Error("FABRIC_NOT_FOUND");
        if (!selectedMaterial) throw new Error("MATERIAL_NOT_FOUND");
        if (roll.materialId !== materialId && !canUseMaterial(selectedMaterial.status)) {
          throw new Error("MATERIAL_UNAVAILABLE");
        }
        if (duplicate) throw new Error("FABRIC_CODE_ALREADY_EXISTS");

        return tx.fabric.update({
          where: { id },
          data: {
            materialId,
            colorId: colorId || null,
            code,
            widthCm: widthCm ?? null,
            lowStockThreshold,
          },
          select: { id: true, code: true },
        });
      });

      await recordAudit({
        actorId: auth.user.id,
        action: "FABRIC_ROLL_UPDATED",
        targetType: "FABRIC",
        targetId: id,
        metadata: { code: updated.code, materialId, colorId, lowStockThreshold },
      });

      revalidateFabrics(id);

      return { success: true as const, data: { id: updated.id, code: updated.code } };
    }

    // Tạo mới cây vải — server tự cấp mã trung lập tuần tự CV-000001 trong transaction có khóa tuần tự
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042005)`;
      await tx.$queryRaw`SELECT "id" FROM "Material" WHERE "id" = ${materialId} FOR SHARE`;
      const selectedMaterial = await tx.material.findUnique({ where: { id: materialId }, select: { status: true } });
      if (!selectedMaterial) throw new Error("MATERIAL_NOT_FOUND");
      if (!canUseMaterial(selectedMaterial.status)) throw new Error("MATERIAL_UNAVAILABLE");

      const existingFabrics = await tx.fabric.findMany({
        where: { code: { startsWith: "CV-" } },
        select: { code: true },
      });
      const generatedCode = computeNextSequentialCode(
        existingFabrics.map((item) => item.code),
        "CV",
        6
      );

      const roll = await tx.fabric.create({
        data: {
          materialId,
          colorId: colorId || null,
          code: generatedCode,
          widthCm: widthCm ?? null,
          receivedMeters,
          remainingMeters: receivedMeters,
          lowStockThreshold,
          isActive: true,
        },
      });

      await tx.fabricMovement.create({
        data: {
          fabricId: roll.id,
          type: "RESTOCK",
          delta: receivedMeters,
          balanceAfter: receivedMeters,
          note: "Nhập cây vải mới",
          actorId: auth.user.id,
        },
      });

      return roll;
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "FABRIC_ROLL_CREATED",
      targetType: "FABRIC",
      targetId: created.id,
      metadata: { code: created.code, receivedMeters, materialId, colorId },
    });

    revalidateFabrics(created.id);

    return { success: true as const, data: { id: created.id, code: created.code } };
  } catch (error) {
    if (
      error instanceof Error &&
      ["FABRIC_NOT_FOUND", "MATERIAL_NOT_FOUND", "MATERIAL_UNAVAILABLE", "FABRIC_CODE_ALREADY_EXISTS"].includes(
        error.message
      )
    ) {
      return { success: false as const, error: error.message };
    }
    if (isUniqueViolation(error)) {
      return { success: false as const, error: "FABRIC_CODE_ALREADY_EXISTS" };
    }
    console.error("Lỗi upsertFabricRollAction:", error);
    return { success: false as const, error: "FABRIC_ROLL_SAVE_FAILED" };
  }
}

/**
 * Đổi trạng thái hoạt động của cây vải (ngưng dùng / kích hoạt lại)
 */
export async function toggleFabricActiveAction(raw: z.input<typeof toggleFabricActiveSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_INVENTORY" });
  if (!auth.success) return auth;
  const input = parseActionInput(toggleFabricActiveSchema, raw);
  if (!input.success) return input;
  const { fabricId } = input.data;

  try {
    const current = await prisma.fabric.findUnique({
      where: { id: fabricId },
      select: { id: true, code: true, isActive: true },
    });
    if (!current) {
      return { success: false as const, error: "FABRIC_NOT_FOUND" };
    }

    const updated = await prisma.fabric.update({
      where: { id: fabricId },
      data: { isActive: !current.isActive },
      select: { id: true, isActive: true },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: updated.isActive ? "FABRIC_ACTIVATED" : "FABRIC_DEACTIVATED",
      targetType: "FABRIC",
      targetId: fabricId,
      metadata: { code: current.code, isActive: updated.isActive },
    });

    revalidateFabrics(fabricId);

    return { success: true as const, data: updated };
  } catch (error) {
    console.error("Lỗi toggleFabricActiveAction:", error);
    return { success: false as const, error: "FABRIC_TOGGLE_ACTIVE_FAILED" };
  }
}

/**
 * Ẩn / hiện nhanh sản phẩm may từ cây vải (khi cây vải hết hoặc nhập thêm)
 */
export async function toggleFabricProductVisibilityAction(raw: z.input<typeof toggleFabricProductVisibilitySchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_INVENTORY" });
  if (!auth.success) return auth;
  const input = parseActionInput(toggleFabricProductVisibilitySchema, raw);
  if (!input.success) return input;
  const { productId } = input.data;

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        code: true,
        isActive: true,
        images: true,
        basePrice: true,
        saleMode: true,
        setItems: true,
        variants: { select: { size: true, color: true } },
      },
    });
    if (!product) {
      return { success: false as const, error: "PRODUCT_NOT_FOUND" };
    }

    // Khi mở bán lại sản phẩm từ màn kho vải, vẫn phải đủ điều kiện mở bán chuẩn
    if (
      !product.isActive &&
      !isProductReadyToActivate({
        images: product.images,
        basePrice: toVnd(product.basePrice),
        variants: product.variants,
        saleMode: product.saleMode,
        setItemCount: Array.isArray(product.setItems) ? product.setItems.length : 0,
      })
    ) {
      return { success: false as const, error: "PRODUCT_NOT_READY_TO_ACTIVATE" };
    }

    const updated = await prisma.product.update({
      where: { id: productId },
      data: { isActive: !product.isActive },
      select: { id: true, isActive: true },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: updated.isActive ? "PRODUCT_SHOWN_FROM_FABRIC" : "PRODUCT_HIDDEN_FROM_FABRIC",
      targetType: "PRODUCT",
      targetId: productId,
      metadata: { code: product.code, name: product.name, isVisible: updated.isActive },
    });

    revalidatePath("/[locale]/admin/inventory/fabrics", "page");
    revalidatePath("/[locale]/admin/products", "page");
    revalidatePath("/[locale]/admin/products/[id]", "page");
    updateTag("catalog");
    revalidatePath("/vi/products");
    revalidatePath("/en/products");

    return { success: true as const, data: updated };
  } catch (error) {
    console.error("Lỗi toggleFabricProductVisibilityAction:", error);
    return { success: false as const, error: "PRODUCT_VISIBILITY_FAILED" };
  }
}
