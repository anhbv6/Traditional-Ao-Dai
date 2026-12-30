"use server";

import { type z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { computeNextSequentialCode } from "../../../core/server/sequenceCode.server";
import { getAdminAttributeDataQuery } from "../queries/attributes.queries";
import {
  attributeGroupIdSchema,
  attributeIdSchema,
  createAttributeGroupSchema,
  createAttributeSchema,
  reorderAttributeGroupsSchema,
  reorderAttributesSchema,
  toggleAttributeGroupActiveSchema,
  updateAttributeGroupSchema,
  updateAttributeSchema,
  type AttributeFormValues,
  type AttributeGroupFormValues,
} from "../schemas/attributes.schemas";
import { isVariantGroup } from "../utils/attributeMeta";

const ACCESS = ADMIN_MODULE_ACCESS.attributes;

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

function revalidateAttributes() {
  revalidatePath("/[locale]/admin/catalog/attributes", "page");
  // Form sản phẩm hiển thị đặc tính thiết kế theo nhóm
  revalidatePath("/[locale]/admin/products", "page");
}

/** Dữ liệu ghi Prisma của một giá trị — mã màu / họ màu chỉ có nghĩa với COLOR; imageUrl chỉ dùng cho đặc tính thiết kế */
function toAttributeData(values: Omit<AttributeFormValues, "groupId" | "code">, code: string, groupCode: string) {
  const isColor = groupCode === "COLOR";
  const isSize = groupCode === "SIZE";
  return {
    code,
    name: isSize ? values.name.trim().toUpperCase() : values.name,
    nameEn: isSize ? null : values.nameEn || null,
    description: isSize ? null : values.description || null,
    descriptionEn: isSize ? null : values.descriptionEn || null,
    hex: isColor ? values.hex : null,
    family: isColor ? values.family || null : null,
    imageUrl: isColor || isSize ? null : values.imageUrl || null,
    isActive: values.isActive,
  };
}

/** Tự sinh mã kỹ thuật cho giá trị SIZE từ ký hiệu size (VD "XL" → "XL", "3-4T" → "3-4T") */
function normalizeSizeCode(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9_-]/g, "")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 40);
}

/** Màu bắt buộc có mã hex để hiện ô màu trên cửa hàng */
const missingHex = (groupCode: string, hex: string) => groupCode === "COLOR" && hex === "";

/** Server Action: thêm giá trị thuộc tính, xếp cuối nhóm — toàn bộ mã do server tự sinh */
export async function createAttributeAction(raw: z.input<typeof createAttributeSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createAttributeSchema, raw);
  if (!input.success) return input;
  const { groupId, code: _ignoredCode, ...values } = input.data;

  try {
    const group = await prisma.attributeGroup.findUnique({ where: { id: groupId }, select: { code: true } });
    if (!group) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };
    if (missingHex(group.code, values.hex)) return { success: false as const, error: "ATTRIBUTE_HEX_INVALID" };

    let resolvedCode = "";
    if (group.code === "SIZE") {
      resolvedCode = normalizeSizeCode(values.name);
      if (!resolvedCode) {
        const existingCodes = await prisma.attributeValue.findMany({
          where: { groupId, code: { startsWith: "SZ-" } },
          select: { code: true },
        });
        resolvedCode = computeNextSequentialCode(
          existingCodes.map((item) => item.code),
          "SZ",
          4
        );
      }
    } else {
      const prefix = group.code === "COLOR" ? "CL" : "AV";
      const existingCodes = await prisma.attributeValue.findMany({
        where: { groupId, code: { startsWith: `${prefix}-` } },
        select: { code: true },
      });
      resolvedCode = computeNextSequentialCode(
        existingCodes.map((item) => item.code),
        prefix,
        4
      );
    }

    const last = await prisma.attributeValue.findFirst({
      where: { groupId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const created = await prisma.attributeValue.create({
      data: { ...toAttributeData(values, resolvedCode, group.code), groupId, position: (last?.position ?? -1) + 1 },
      select: { id: true },
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_CREATED",
      targetType: "ATTRIBUTE",
      targetId: created.id,
      metadata: { group: group.code, code: resolvedCode },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "ATTRIBUTE_CODE_TAKEN" };
    console.error("Lỗi createAttributeAction:", error);
    return { success: false as const, error: "ATTRIBUTE_CREATE_FAILED" };
  }
}

/** Server Action: sửa giá trị thuộc tính (nhóm SIZE tự đồng bộ mã theo ký hiệu; các nhóm khác giữ mã cố định) */
export async function updateAttributeAction(raw: z.input<typeof updateAttributeSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateAttributeSchema, raw);
  if (!input.success) return input;
  const { attributeId, groupId, code: _ignoredCode, ...values } = input.data;

  try {
    const existing = await prisma.attributeValue.findUnique({
      where: { id: attributeId },
      select: { groupId: true, code: true, name: true, group: { select: { code: true } } },
    });
    if (!existing) return { success: false as const, error: "ATTRIBUTE_NOT_FOUND" };
    if (existing.groupId !== groupId) return { success: false as const, error: "VALIDATION_ERROR" };
    if (missingHex(existing.group.code, values.hex)) return { success: false as const, error: "ATTRIBUTE_HEX_INVALID" };

    const nextCode =
      existing.group.code === "SIZE" ? normalizeSizeCode(values.name) || existing.code : existing.code;
    const nextData = toAttributeData(values, nextCode, existing.group.code);

    await prisma.$transaction(async (tx) => {
      await tx.attributeValue.update({
        where: { id: attributeId },
        data: nextData,
      });
      // Đồng bộ nhãn hiển thị trên các biến thể SKU khi đổi mã SIZE hoặc tên COLOR
      if (existing.group.code === "SIZE" && nextCode !== existing.code) {
        await tx.productVariant.updateMany({
          where: { size: existing.code },
          data: { size: nextCode },
        });
      } else if (existing.group.code === "COLOR" && nextData.name !== existing.name) {
        await tx.productVariant.updateMany({
          where: { colorId: attributeId },
          data: { color: nextData.name },
        });
      }
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_UPDATED",
      targetType: "ATTRIBUTE",
      targetId: attributeId,
      metadata: { group: existing.group.code, code: nextCode, isActive: values.isActive },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "ATTRIBUTE_CODE_TAKEN" };
    console.error("Lỗi updateAttributeAction:", error);
    return { success: false as const, error: "ATTRIBUTE_UPDATE_FAILED" };
  }
}

/** Server Action: lưu thứ tự hiển thị trong một nhóm */
export async function reorderAttributesAction(raw: z.input<typeof reorderAttributesSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(reorderAttributesSchema, raw);
  if (!input.success) return input;
  const { groupId, orderedIds } = input.data;

  try {
    const allInGroup = await prisma.attributeValue.findMany({ where: { groupId }, select: { id: true } });
    const allIds = new Set(allInGroup.map((v) => v.id));
    const uniqueOrdered = new Set(orderedIds);
    if (
      allInGroup.length !== orderedIds.length ||
      uniqueOrdered.size !== allInGroup.length ||
      orderedIds.some((id) => !allIds.has(id))
    ) {
      return { success: false as const, error: "ATTRIBUTE_NOT_FOUND" };
    }
    await prisma.$transaction(
      orderedIds.map((id, position) => prisma.attributeValue.update({ where: { id }, data: { position } }))
    );
    revalidateAttributes();
    return { success: true as const, data: { groupId } };
  } catch (error) {
    console.error("Lỗi reorderAttributesAction:", error);
    return { success: false as const, error: "ATTRIBUTE_UPDATE_FAILED" };
  }
}

/** Server Action: xóa giá trị — màu / size đang có SKU dùng hoặc đặc tính đang gắn sản phẩm thì chỉ được ẩn */
export async function deleteAttributeAction(raw: z.input<typeof attributeIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(attributeIdSchema, raw);
  if (!input.success) return input;
  const { attributeId } = input.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "AttributeValue" WHERE "id" = ${attributeId} FOR UPDATE`;
      const existing = await tx.attributeValue.findUnique({
        where: { id: attributeId },
        include: { group: { select: { code: true } } },
      });
      if (!existing) return { ok: false as const, error: "ATTRIBUTE_NOT_FOUND" as const };

      let inUse = 0;
      if (existing.group.code === "COLOR") {
        // Màu có thể đang gắn ở SKU (colorId hoặc tên color), cây vải, bảng màu chất liệu hoặc màu chính sản phẩm
        const [variantCount, fabricCount, materialCount, productPrimaryCount] = await Promise.all([
          tx.productVariant.count({
            where: { OR: [{ colorId: attributeId }, { color: { equals: existing.name, mode: "insensitive" } }] },
          }),
          tx.fabric.count({ where: { colorId: attributeId } }),
          tx.material.count({ where: { colorIds: { has: attributeId } } }),
          tx.product.count({ where: { primaryColorId: attributeId } }),
        ]);
        inUse = variantCount + fabricCount + materialCount + productPrimaryCount;
      } else if (existing.group.code === "SIZE") {
        inUse = await tx.productVariant.count({ where: { size: existing.code } });
      } else {
        inUse = await tx.productAttribute.count({ where: { attributeValueId: attributeId } });
      }

      if (inUse > 0) return { ok: false as const, error: "ATTRIBUTE_IN_USE" as const };

      await tx.attributeValue.delete({ where: { id: attributeId } });
      return { ok: true as const, existing };
    });
    if (!result.ok) return { success: false as const, error: result.error };
    const { existing } = result;
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_DELETED",
      targetType: "ATTRIBUTE",
      targetId: attributeId,
      metadata: { group: existing.group.code, code: existing.code, name: existing.name },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    console.error("Lỗi deleteAttributeAction:", error);
    return { success: false as const, error: "ATTRIBUTE_DELETE_FAILED" };
  }
}

function toGroupData(values: AttributeGroupFormValues, isSystemVariant: boolean) {
  const base = {
    name: values.name,
    nameEn: values.nameEn || null,
    description: values.description || null,
    descriptionEn: values.descriptionEn || null,
  };
  // Nhóm hệ thống (COLOR / SIZE) luôn hiện, áp dụng mọi nhóm hàng và dùng icon cố định
  if (isSystemVariant) {
    return base;
  }
  return {
    ...base,
    icon: values.icon || null,
    isActive: values.isActive,
    applicableGroups: Array.from(new Set(values.applicableGroups)),
    showInFilter: values.showInFilter,
    allowMultiple: values.allowMultiple,
  };
}

/** Server Action: thêm nhóm thuộc tính (thuộc tính cha) mới — server tự cấp mã AG-0001 */
export async function createAttributeGroupAction(raw: z.input<typeof createAttributeGroupSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createAttributeGroupSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const [last, existingCodes] = await Promise.all([
      prisma.attributeGroup.findFirst({ orderBy: { position: "desc" }, select: { position: true } }),
      prisma.attributeGroup.findMany({ where: { code: { startsWith: "AG-" } }, select: { code: true } }),
    ]);
    const code = computeNextSequentialCode(
      existingCodes.map((item) => item.code),
      "AG",
      4
    );
    const created = await prisma.attributeGroup.create({
      data: { ...toGroupData(values, false), code, isSystem: false, position: (last?.position ?? -1) + 1 },
      select: { id: true },
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_GROUP_CREATED",
      targetType: "ATTRIBUTE_GROUP",
      targetId: created.id,
      metadata: {
        code,
        name: values.name,
        applicableGroups: values.applicableGroups,
        showInFilter: values.showInFilter,
        allowMultiple: values.allowMultiple,
      },
    });
    revalidateAttributes();
    return { success: true as const, data: { id: created.id, ...(await getAdminAttributeDataQuery()) } };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "ATTRIBUTE_GROUP_CODE_TAKEN" };
    console.error("Lỗi createAttributeGroupAction:", error);
    return { success: false as const, error: "ATTRIBUTE_GROUP_CREATE_FAILED" };
  }
}

/** Server Action: sửa thông tin / cấu hình nhóm (mã nhóm cố định sau khi cấp để không ảnh hưởng đồng bộ) */
export async function updateAttributeGroupAction(raw: z.input<typeof updateAttributeGroupSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateAttributeGroupSchema, raw);
  if (!input.success) return input;
  const { groupId, ...values } = input.data;

  try {
    const existing = await prisma.attributeGroup.findUnique({
      where: { id: groupId },
      select: { id: true, code: true, isSystem: true },
    });
    if (!existing) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };
    const isSystemVariant = existing.isSystem || isVariantGroup(existing.code);

    await prisma.attributeGroup.update({
      where: { id: groupId },
      data: toGroupData(values, isSystemVariant),
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_GROUP_UPDATED",
      targetType: "ATTRIBUTE_GROUP",
      targetId: groupId,
      metadata: {
        name: values.name,
        isActive: isSystemVariant ? true : values.isActive,
        applicableGroups: isSystemVariant ? [] : values.applicableGroups,
        showInFilter: isSystemVariant ? true : values.showInFilter,
        allowMultiple: isSystemVariant ? true : values.allowMultiple,
      },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "ATTRIBUTE_GROUP_CODE_TAKEN" };
    console.error("Lỗi updateAttributeGroupAction:", error);
    return { success: false as const, error: "ATTRIBUTE_GROUP_UPDATE_FAILED" };
  }
}

/** Server Action: bật / tắt hiển thị nhanh một nhóm đặc tính thiết kế */
export async function toggleAttributeGroupActiveAction(raw: z.input<typeof toggleAttributeGroupActiveSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(toggleAttributeGroupActiveSchema, raw);
  if (!input.success) return input;
  const { groupId, isActive } = input.data;

  try {
    const existing = await prisma.attributeGroup.findUnique({
      where: { id: groupId },
      select: { id: true, code: true, name: true, isSystem: true },
    });
    if (!existing) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };
    if (existing.isSystem || isVariantGroup(existing.code)) {
      return { success: false as const, error: "ATTRIBUTE_GROUP_SYSTEM_LOCKED" };
    }

    await prisma.attributeGroup.update({ where: { id: groupId }, data: { isActive } });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_GROUP_UPDATED",
      targetType: "ATTRIBUTE_GROUP",
      targetId: groupId,
      metadata: { name: existing.name, isActive },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    console.error("Lỗi toggleAttributeGroupActiveAction:", error);
    return { success: false as const, error: "ATTRIBUTE_GROUP_UPDATE_FAILED" };
  }
}

/** Server Action: đổi thứ tự hiển thị các nhóm đặc tính thiết kế (giữ COLOR, SIZE ở đầu danh sách) */
export async function reorderAttributeGroupsAction(raw: z.input<typeof reorderAttributeGroupsSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(reorderAttributeGroupsSchema, raw);
  if (!input.success) return input;
  const { orderedIds } = input.data;

  try {
    const allCustomGroups = await prisma.attributeGroup.findMany({
      where: { isSystem: false, code: { notIn: ["COLOR", "SIZE"] } },
      select: { id: true },
    });
    const customIds = new Set(allCustomGroups.map((g) => g.id));
    const uniqueOrdered = new Set(orderedIds);
    if (orderedIds.some((id) => !customIds.has(id))) {
      // Phân biệt nhóm hệ thống vs không tồn tại để trả mã lỗi chính xác
      const found = await prisma.attributeGroup.findMany({
        where: { id: { in: orderedIds } },
        select: { id: true, code: true, isSystem: true },
      });
      if (found.some((g) => g.isSystem || isVariantGroup(g.code))) {
        return { success: false as const, error: "ATTRIBUTE_GROUP_SYSTEM_LOCKED" };
      }
      return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };
    }
    if (allCustomGroups.length !== orderedIds.length || uniqueOrdered.size !== allCustomGroups.length) {
      return { success: false as const, error: "VALIDATION_ERROR" };
    }

    await prisma.$transaction(
      orderedIds.map((id, index) => prisma.attributeGroup.update({ where: { id }, data: { position: index + 2 } }))
    );
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    console.error("Lỗi reorderAttributeGroupsAction:", error);
    return { success: false as const, error: "ATTRIBUTE_GROUP_UPDATE_FAILED" };
  }
}

/** Server Action: xóa nhóm đặc tính thiết kế — chỉ COLOR/SIZE khóa hệ thống; nhóm còn giá trị phải dọn trước */
export async function deleteAttributeGroupAction(raw: z.input<typeof attributeGroupIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(attributeGroupIdSchema, raw);
  if (!input.success) return input;
  const { groupId } = input.data;

  try {
    const existing = await prisma.attributeGroup.findUnique({
      where: { id: groupId },
      select: { code: true, name: true, isSystem: true, _count: { select: { values: true } } },
    });
    if (!existing) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" };
    if (existing.isSystem || isVariantGroup(existing.code)) {
      return { success: false as const, error: "ATTRIBUTE_GROUP_SYSTEM_LOCKED" };
    }
    if (existing._count.values > 0) return { success: false as const, error: "ATTRIBUTE_GROUP_NOT_EMPTY" };

    await prisma.attributeGroup.delete({ where: { id: groupId } });
    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_GROUP_DELETED",
      targetType: "ATTRIBUTE_GROUP",
      targetId: groupId,
      metadata: { code: existing.code, name: existing.name },
    });
    revalidateAttributes();
    return { success: true as const, data: await getAdminAttributeDataQuery() };
  } catch (error) {
    console.error("Lỗi deleteAttributeGroupAction:", error);
    return { success: false as const, error: "ATTRIBUTE_GROUP_DELETE_FAILED" };
  }
}
