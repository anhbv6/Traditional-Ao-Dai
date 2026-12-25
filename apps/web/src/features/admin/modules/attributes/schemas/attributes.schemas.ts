import { z } from "zod";
import { PRODUCT_GROUPS } from "@repo/shared/sizing";
import { COLOR_FAMILIES, GROUP_ICON_KEYS } from "../utils/attributeMeta";

/** Mã chữ in hoa: chữ số, nối bằng - hoặc _ (VD "DO-DO", "PATTERN_TECHNIQUE") */
const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]+([-_][A-Z0-9]+)*$/, "ATTRIBUTE_CODE_INVALID")
  .max(40);

// Màu bắt buộc có mã hex — kiểm tra ở server vì cần biết mã của nhóm (groupId từ client)
// Mã giá trị: chỉ nhóm SIZE nhập ký hiệu (S, M, L...); các nhóm khác server tự cấp mã trung lập (CL-0001 / AV-0001)
const attributeFields = z.object({
  groupId: z.uuid(),
  code: codeSchema.optional().or(z.literal("")),
  name: z.string().trim().min(1, "ATTRIBUTE_NAME_REQUIRED").max(80),
  nameEn: z.string().trim().max(80),
  description: z.string().trim().max(300),
  descriptionEn: z.string().trim().max(300),
  hex: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(#[0-9A-F]{6})?$/, "ATTRIBUTE_HEX_INVALID"),
  family: z.enum(COLOR_FAMILIES).or(z.literal("")),
  imageUrl: z.string().trim().url("ATTRIBUTE_IMAGE_INVALID").or(z.literal("")).optional().default(""),
  isActive: z.boolean(),
});

export const createAttributeSchema = attributeFields;
export const updateAttributeSchema = attributeFields.extend({ attributeId: z.uuid() });
export const attributeIdSchema = z.object({ attributeId: z.uuid() });
export const reorderAttributesSchema = z.object({
  groupId: z.uuid(),
  orderedIds: z.array(z.uuid()).min(1).max(300),
});

/** Nhóm thuộc tính (thuộc tính cha) — nhóm mới luôn là đặc tính thiết kế, server tự cấp mã AG-0001 */
const attributeGroupFields = z.object({
  code: codeSchema.optional().or(z.literal("")),
  name: z.string().trim().min(1, "ATTRIBUTE_GROUP_NAME_REQUIRED").max(60),
  nameEn: z.string().trim().max(60),
  description: z.string().trim().max(300),
  descriptionEn: z.string().trim().max(300),
  icon: z.enum(GROUP_ICON_KEYS).or(z.literal("")).optional().default(""),
  isActive: z.boolean().optional().default(true),
  applicableGroups: z.array(z.enum(PRODUCT_GROUPS)).optional().default([]),
  showInFilter: z.boolean().optional().default(true),
  allowMultiple: z.boolean().optional().default(true),
});

export const createAttributeGroupSchema = attributeGroupFields;
export const updateAttributeGroupSchema = attributeGroupFields.extend({ groupId: z.uuid() });
export const attributeGroupIdSchema = z.object({ groupId: z.uuid() });
export const toggleAttributeGroupActiveSchema = z.object({
  groupId: z.uuid(),
  isActive: z.boolean(),
});
export const reorderAttributeGroupsSchema = z.object({
  orderedIds: z.array(z.uuid()).min(1).max(100),
});

export type AttributeFormValues = z.infer<typeof attributeFields>;
export type AttributeGroupFormValues = z.infer<typeof attributeGroupFields>;
