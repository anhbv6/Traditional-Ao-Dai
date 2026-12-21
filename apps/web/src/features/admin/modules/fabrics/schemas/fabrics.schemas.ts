import { z } from "zod";
import { FABRIC_MOVEMENT_TYPES } from "../types/fabrics.types";

export const recordFabricMovementSchema = z
  .object({
    fabricId: z.string().uuid(),
    type: z.enum(FABRIC_MOVEMENT_TYPES),
    /** CUT / RESTOCK / WASTE: số mét thay đổi (> 0); ADJUST: số mét đo thực tế (>= 0) */
    meters: z.number().min(0).max(10_000),
    orderCode: z.string().trim().max(50).nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type !== "ADJUST" && value.meters <= 0) {
      ctx.addIssue({ code: "custom", path: ["meters"], message: "FABRIC_METERS_POSITIVE" });
    }
  });

export const upsertFabricRollSchema = z.object({
  id: z.string().uuid().optional(),
  materialId: z.string().uuid(),
  colorId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(1, "FABRIC_CODE_REQUIRED").max(50),
  widthCm: z.number().int().min(30).max(400).nullable().optional(),
  receivedMeters: z.number().positive("FABRIC_METERS_POSITIVE").max(10_000),
  lowStockThreshold: z.number().min(0).max(100),
});

export const toggleFabricActiveSchema = z.object({
  fabricId: z.string().uuid(),
});

export const toggleFabricProductVisibilitySchema = z.object({
  productId: z.string().uuid(),
});
