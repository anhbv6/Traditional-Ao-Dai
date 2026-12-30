"use server";

import { type z } from "zod";
import { revalidatePath, updateTag } from "next/cache";
import { Prisma } from "@repo/db";
import { canUseMaterial, materialReadinessIssues } from "@repo/shared/materials";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { computeNextSequentialCode } from "../../../core/server/sequenceCode.server";
import { getAdminMaterialDetailQuery } from "../queries/materials.queries";
import {
  createMaterialColorSchema,
  createMaterialSchema,
  materialIdSchema,
  updateMaterialSchema,
  type MaterialFormValues,
} from "../schemas/materials.schemas";

const ACCESS = ADMIN_MODULE_ACCESS.materials;

function revalidateMaterials(id?: string) {
  revalidatePath("/[locale]/admin/catalog/materials", "page");
  if (id) revalidatePath("/[locale]/admin/catalog/materials/[id]", "page");
  // Xóa cache thư mục vải storefront ngay lập tức sau khi admin lưu thay đổi
  updateTag("fabrics");
  revalidatePath("/vi/fabrics");
  revalidatePath("/en/fabrics");
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

function deriveColorImageUrls(values: Pick<MaterialFormValues, "colorIds" | "colorImages">): string[] {
  const urls: string[] = [];
  for (const colorId of values.colorIds) {
    const entry = values.colorImages.find((ci) => ci.colorId === colorId);
    const url = entry?.image || entry?.images?.[0];
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

function toMaterialData(values: MaterialFormValues) {
  const decimal = (value: number | null) => (value === null ? null : new Prisma.Decimal(value));
  // Đồng bộ closeupImages theo ảnh các màu đã chọn (mỗi màu 1 ảnh) để danh sách, điều kiện công khai và storefront luôn nhất quán
  const colorImageUrls = deriveColorImageUrls(values);
  const closeupImages = values.colorIds.length > 0 ? colorImageUrls : values.closeupImages;
  return {
    name: values.name,
    nameEn: values.nameEn || null,
    origin: values.origin || null,
    originEn: values.originEn || null,
    description: values.description || null,
    descriptionEn: values.descriptionEn || null,
    colorIds: values.colorIds,
    colorImages: values.colorImages,
    composition: values.composition,
    processSteps: values.processSteps,
    closeupImages,
    videoUrl: values.videoUrl || null,
    ...values.metrics,
    seasons: values.seasons,
    careCodes: values.careCodes,
    careNote: values.careNote || null,
    careNoteEn: values.careNoteEn || null,
    metersPerTop: decimal(values.metersPerTop),
    metersPerPants: decimal(values.metersPerPants),
    status: values.status,
    isActive: canUseMaterial(values.status),
  };
}

/**
 * Server Action: tạo nhanh chất liệu với mã tự sinh, xếp cuối danh sách.
 */
export async function createMaterialAction(raw: z.input<typeof createMaterialSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createMaterialSchema, raw);
  if (!input.success) return input;

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Serialize allocation so concurrent creates cannot receive the same code.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042003)`;
      const last = await tx.material.findFirst({ orderBy: { position: "desc" }, select: { position: true } });
      const codes = await tx.material.findMany({ where: { code: { startsWith: "VL-" } }, select: { code: true } });
      const history = await tx.auditLog.findMany({
        where: { targetType: "MATERIAL", action: { in: ["MATERIAL_CREATED", "MATERIAL_DELETED"] } },
        select: { metadata: true },
      });
      const historicalCodes = history.flatMap(({ metadata }) => {
        if (metadata && typeof metadata === "object" && !Array.isArray(metadata) && typeof metadata.code === "string") {
          return [{ code: metadata.code }];
        }
        return [];
      });
      const highest = [...codes, ...historicalCodes].reduce((max, { code }) => {
        const match = /^VL-(\d+)$/.exec(code);
        const number = match ? Number(match[1]) : 0;
        return Number.isSafeInteger(number) ? Math.max(max, number) : max;
      }, 0);
      const code = `VL-${String(highest + 1).padStart(6, "0")}`;
      return tx.material.create({
        data: { ...input.data, code, nameEn: input.data.nameEn || null, status: "DRAFT", isActive: false, position: (last?.position ?? -1) + 1 },
        select: { id: true, code: true },
      });
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "MATERIAL_CREATED",
      targetType: "MATERIAL",
      targetId: created.id,
      metadata: { code: created.code, name: input.data.name },
    });
    revalidateMaterials();
    return { success: true as const, data: { id: created.id } };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "MATERIAL_CODE_TAKEN" };
    console.error("Lỗi createMaterialAction:", error);
    return { success: false as const, error: "MATERIAL_CREATE_FAILED" };
  }
}

/** Server Action: lưu toàn bộ thông tin chất liệu từ màn chi tiết */
export async function updateMaterialAction(raw: z.input<typeof updateMaterialSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateMaterialSchema, raw);
  if (!input.success) return input;
  const { materialId, section, ...values } = input.data;

  try {
    // Xác minh mọi colorId được cập nhật đều thực sự thuộc nhóm thuộc tính COLOR
    const updatesColors = !section || section === "main" || section === "colors";
    if (updatesColors && values.colorIds.length > 0) {
      const uniqueColorIds = Array.from(new Set(values.colorIds));
      const validColorCount = await prisma.attributeValue.count({
        where: { id: { in: uniqueColorIds }, group: { code: "COLOR" } },
      });
      if (validColorCount !== uniqueColorIds.length) {
        return { success: false as const, error: "ATTRIBUTE_NOT_FOUND" };
      }
    }

    const data = toMaterialData(values);
    const sectionData = {
      main: {
        name: data.name, nameEn: data.nameEn, origin: data.origin, originEn: data.originEn,
        description: data.description, descriptionEn: data.descriptionEn,
        colorIds: data.colorIds, colorImages: data.colorImages,
        processSteps: data.processSteps, closeupImages: data.closeupImages,
        status: data.status, isActive: data.isActive,
      },
      composition: { composition: data.composition },
      colors: { colorIds: data.colorIds, colorImages: data.colorImages, closeupImages: data.closeupImages },
      yield: { metersPerTop: data.metersPerTop, metersPerPants: data.metersPerPants },
      care: { careCodes: data.careCodes, careNote: data.careNote, careNoteEn: data.careNoteEn },
      metrics: { ...values.metrics, seasons: data.seasons },
      advanced: { status: data.status, isActive: data.isActive },
      video: { videoUrl: data.videoUrl },
    };
    const result = await prisma.$transaction(async (tx) => {
      // Serialize changes so partial edits cannot invalidate a concurrent publication.
      await tx.$queryRaw`SELECT "id" FROM "Material" WHERE "id" = ${materialId} FOR UPDATE`;
      const existing = await tx.material.findUnique({ where: { id: materialId } });
      if (!existing) return { success: false as const, error: "MATERIAL_NOT_FOUND" };
      const patch = section ? sectionData[section] : data;
      const next = { ...existing, ...patch };
      const issues = materialReadinessIssues({
        ...next,
        metersPerTop: next.metersPerTop === null ? null : Number(next.metersPerTop),
        metersPerPants: next.metersPerPants === null ? null : Number(next.metersPerPants),
      }, next.status);
      if (issues.length) return { success: false as const, error: next.status === "PUBLISHED" ? "MATERIAL_PUBLIC_INCOMPLETE" : "MATERIAL_NOT_READY", issues };
      await tx.material.update({ where: { id: materialId }, data: { ...patch, isActive: canUseMaterial(next.status) } });
      return { success: true as const, code: existing.code, previousStatus: existing.status, status: next.status };
    });
    if (!result.success) return result;
    await recordAudit({
      actorId: auth.user.id,
      action: "MATERIAL_UPDATED",
      targetType: "MATERIAL",
      targetId: materialId,
      metadata: { code: result.code, ...(section ? { section } : {}), previousStatus: result.previousStatus, status: result.status },
    });
    revalidateMaterials(materialId);

    const detail = await getAdminMaterialDetailQuery(materialId);
    if (!detail) return { success: false as const, error: "MATERIAL_NOT_FOUND" };
    return { success: true as const, data: detail };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, error: "MATERIAL_CODE_TAKEN" };
    console.error("Lỗi updateMaterialAction:", error);
    return { success: false as const, error: "MATERIAL_UPDATE_FAILED" };
  }
}

/** Server Action: xóa chất liệu — chỉ khi chưa có cây vải nào trong kho gắn với nó */
export async function deleteMaterialAction(raw: z.input<typeof materialIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(materialIdSchema, raw);
  if (!input.success) return input;
  const { materialId } = input.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Material" WHERE "id" = ${materialId} FOR UPDATE`;
      const [existing, setReferences] = await Promise.all([
        tx.material.findUnique({ where: { id: materialId }, select: { code: true, name: true, _count: { select: { fabrics: true, products: true } } } }),
        tx.product.count({ where: { setItems: { array_contains: [{ materialId }] } } }),
      ]);
      if (!existing) return { success: false as const, error: "MATERIAL_NOT_FOUND" };
      if (existing._count.fabrics > 0 || existing._count.products > 0 || setReferences > 0) return { success: false as const, error: "MATERIAL_IN_USE" };
      await tx.material.delete({ where: { id: materialId } });
      return { success: true as const, existing };
    });
    if (!result.success) return result;
    await recordAudit({
      actorId: auth.user.id,
      action: "MATERIAL_DELETED",
      targetType: "MATERIAL",
      targetId: materialId,
      metadata: { code: result.existing.code, name: result.existing.name },
    });
    revalidateMaterials();
    return { success: true as const, data: { id: materialId } };
  } catch (error) {
    console.error("Lỗi deleteMaterialAction:", error);
    return { success: false as const, error: "MATERIAL_DELETE_FAILED" };
  }
}

/**
 * Server Action: Thêm màu mới vào hệ thống (nhóm COLOR của Attributes) để gắn ngay cho chất liệu.
 * Đảm bảo đồng bộ 100% với phân hệ Thuộc tính sản phẩm (code, family, audit, revalidation).
 */
export async function createMaterialColorAction(raw: z.input<typeof createMaterialColorSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  const input = parseActionInput(createMaterialColorSchema, raw);
  if (!input.success) return input;

  const { name, nameEn, description, descriptionEn, hex, family } = input.data;

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Khóa tuần tự khi cấp mã CL-XXXX để tránh xung đột nếu tạo đồng thời
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042004)`;
      const colorGroup = await tx.attributeGroup.findUnique({
        where: { code: "COLOR" },
        select: { id: true },
      });
      if (!colorGroup) {
        return { ok: false as const, error: "ATTRIBUTE_GROUP_NOT_FOUND" as const };
      }

      const [last, existingCodes] = await Promise.all([
        tx.attributeValue.findFirst({
          where: { groupId: colorGroup.id },
          orderBy: { position: "desc" },
          select: { position: true },
        }),
        tx.attributeValue.findMany({
          where: { groupId: colorGroup.id, code: { startsWith: "CL-" } },
          select: { code: true },
        }),
      ]);
      const effectiveCode = computeNextSequentialCode(
        existingCodes.map((item) => item.code),
        "CL",
        4
      );

      const color = await tx.attributeValue.create({
        data: {
          groupId: colorGroup.id,
          code: effectiveCode,
          name: name.trim(),
          nameEn: nameEn?.trim() || null,
          description: description?.trim() || null,
          descriptionEn: descriptionEn?.trim() || null,
          hex: hex.toUpperCase(),
          family: family?.trim() || null,
          isActive: true,
          position: (last?.position ?? -1) + 1,
        },
        select: {
          id: true,
          name: true,
          nameEn: true,
          hex: true,
        },
      });
      return { ok: true as const, color, effectiveCode };
    });

    if (!created.ok) {
      return { success: false as const, error: created.error };
    }
    const { color, effectiveCode } = created;

    await recordAudit({
      actorId: auth.user.id,
      action: "ATTRIBUTE_CREATED",
      targetType: "ATTRIBUTE",
      targetId: color.id,
      metadata: { group: "COLOR", code: effectiveCode },
    });

    revalidatePath("/[locale]/admin/catalog/materials", "page");
    revalidatePath("/[locale]/admin/catalog/attributes", "page");
    updateTag("fabrics");
    revalidatePath("/vi/fabrics");
    revalidatePath("/en/fabrics");

    return {
      success: true as const,
      data: {
        id: color.id,
        name: color.name,
        nameEn: color.nameEn,
        hex: color.hex ?? hex,
      },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { success: false as const, error: "ATTRIBUTE_CODE_TAKEN" };
    }
    console.error("Lỗi createMaterialColorAction:", error);
    return { success: false as const, error: "ATTRIBUTE_CREATE_FAILED" };
  }
}
