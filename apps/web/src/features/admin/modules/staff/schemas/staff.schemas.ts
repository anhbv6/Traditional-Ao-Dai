import { z } from "zod";
import { PERMISSIONS } from "@repo/shared";
import { emailSchema, newPasswordSchema, vietnamPhoneSchema } from "@repo/shared/validation";

/** Mảng quyền không trùng lặp (thứ tự không quan trọng) */
const permissionsSchema = z
  .array(z.enum(PERMISSIONS))
  .transform((items) => Array.from(new Set(items)));

export const updateStaffPermissionSchema = z.object({
  userId: z.uuid(),
  permissions: permissionsSchema,
  expectedPermissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
});
export const roleTemplateFieldsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  nameEn: z.string().trim().max(100),
  description: z.string().trim().max(500),
  descriptionEn: z.string().trim().max(500),
  permissions: permissionsSchema,
});
export const saveRoleTemplateSchema = roleTemplateFieldsSchema.extend({
  id: z.uuid().optional(),
  expectedUpdatedAt: z.iso.datetime().optional(),
}).refine((value) => !value.id || Boolean(value.expectedUpdatedAt));
export const deleteRoleTemplateSchema = z.object({ id: z.uuid(), expectedUpdatedAt: z.iso.datetime() });
export const toggleStaffActiveSchema = z.object({ userId: z.uuid(), isActive: z.boolean() });
export const updateStaffDetailSchema = z.object({
  userId: z.uuid(),
  permissions: permissionsSchema,
  expectedPermissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
  isLocked: z.boolean(),
});
export const resetStaffPasswordSchema = z.object({ userId: z.uuid(), newPassword: newPasswordSchema });

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "NAME_MIN_LENGTH"),
  email: emailSchema,
  phone: vietnamPhoneSchema.optional().or(z.literal("")),
  password: newPasswordSchema,
  permissions: permissionsSchema,
});

/** Lưu nhiều người cùng lúc ở màn Phân quyền — mỗi người một dòng, không trùng người */
export const updateStaffPermissionsBatchSchema = z.object({
  changes: z
    .array(updateStaffPermissionSchema)
    .min(1)
    .max(100)
    .refine((items) => new Set(items.map((item) => item.userId)).size === items.length, "DUPLICATE_STAFF_IN_BATCH"),
});
