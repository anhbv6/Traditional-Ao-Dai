import { z } from "zod";
import { MATERIAL_STATUSES } from "@repo/shared/materials";
import {
  CARE_CODES,
  FIBERS,
  MAX_CLOSEUP_IMAGES,
  MAX_COMPOSITION_ITEMS,
  MAX_PROCESS_STEPS,
  SEASONS,
} from "../utils/materialMeta";

const metric = z.number().int().min(1).max(5).nullable();
const optionalText = (max: number) => z.string().trim().max(max);

export const materialCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, "MATERIAL_CODE_INVALID")
  .max(40);

export const createMaterialSchema = z.object({
  name: z.string().trim().min(1, "MATERIAL_NAME_REQUIRED").max(120),
  nameEn: optionalText(120).optional(),
});

export const materialFormSchema = z.object({
  code: materialCodeSchema,
  name: z.string().trim().min(1, "MATERIAL_NAME_REQUIRED").max(120),
  nameEn: optionalText(120),
  origin: optionalText(120),
  originEn: optionalText(120),
  description: optionalText(1000),
  descriptionEn: optionalText(1000),
  colorIds: z.array(z.string().uuid()).default([]),
  colorImages: z
    .array(
      z.object({
        colorId: z.string().uuid(),
        image: z.string().url(),
        images: z.array(z.string().url()).max(2).optional(),
      })
    )
    .default([]),
  composition: z
    .array(z.object({ fiber: z.enum(FIBERS), percent: z.number().int().min(1).max(100) }))
    .max(MAX_COMPOSITION_ITEMS)
    // Đã khai thành phần thì phải đủ 100% và không trùng sợi
    .refine(
      (items) => items.length === 0 || items.reduce((sum, item) => sum + item.percent, 0) === 100,
      "MATERIAL_COMPOSITION_INVALID"
    )
    .refine((items) => new Set(items.map((item) => item.fiber)).size === items.length, "MATERIAL_COMPOSITION_INVALID"),
  processSteps: z
    .array(
      z.object({
        title: z.string().trim().min(1, "MATERIAL_STEP_TITLE_REQUIRED").max(80),
        titleEn: optionalText(80),
        detail: optionalText(400),
        detailEn: optionalText(400),
      })
    )
    .max(MAX_PROCESS_STEPS),
  closeupImages: z.array(z.url()).max(MAX_CLOSEUP_IMAGES),
  videoUrl: z.url({ protocol: /^https?$/, error: "MATERIAL_VIDEO_URL_INVALID" }).or(z.literal("")),
  metrics: z.object({ stretch: metric, thickness: metric, drape: metric, sheerness: metric, sheen: metric }),
  seasons: z.array(z.enum(SEASONS)).max(SEASONS.length),
  careCodes: z.array(z.enum(CARE_CODES)).max(CARE_CODES.length),
  careNote: optionalText(500),
  careNoteEn: optionalText(500),
  widthCm: z.number().int().min(30).max(400).nullable(),
  metersPerTop: z.number().min(0.1).max(20).nullable(),
  metersPerPants: z.number().min(0.1).max(20).nullable(),
  status: z.enum(MATERIAL_STATUSES),
});

export const updateMaterialSchema = materialFormSchema.extend({
  materialId: z.uuid(),
  section: z.enum(["main", "colors", "yield", "care", "metrics", "advanced", "video"]).optional(),
});
export const materialIdSchema = z.object({ materialId: z.uuid() });

export const createMaterialColorSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]+([-_][A-Z0-9]+)*$/, "ATTRIBUTE_CODE_INVALID")
    .max(40)
    .optional(),
  name: z.string().trim().min(1, "ATTRIBUTE_NAME_REQUIRED").max(80),
  nameEn: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(300).nullable().optional(),
  descriptionEn: z.string().trim().max(300).nullable().optional(),
  hex: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^#[0-9A-F]{6}$/i, "ATTRIBUTE_HEX_INVALID"),
  family: z.string().trim().max(40).nullable().optional(),
});

export type MaterialFormValues = z.infer<typeof materialFormSchema>;
export type CreateMaterialColorInput = z.infer<typeof createMaterialColorSchema>;
