import { z } from "zod";
import { MAX_SKU_STOCK, STOCK_ADJUST_REASONS } from "../types/inventory.types";

/**
 * Điều chỉnh tồn nhiều SKU của MỘT sản phẩm trong một lần lưu (ma trận màu × size).
 * - ADD / SUBTRACT: `units` là số lượng cộng thêm hoặc trừ đi, server cộng/trừ nguyên tử.
 * - SET (kiểm kê): `units` là số đếm thực tế, kèm `expectedStock` để phát hiện xung đột.
 */
export const adjustProductStockSchema = z.object({
  productId: z.uuid(),
  reason: z.enum(STOCK_ADJUST_REASONS),
  note: z.string().trim().max(200).optional(),
  changes: z
    .array(
      z.object({
        variantId: z.uuid(),
        units: z.number().int().min(0).max(MAX_SKU_STOCK),
        expectedStock: z.number().int().min(0).max(MAX_SKU_STOCK).optional(),
        expectedReservedStock: z.number().int().min(0).optional(),
      })
    )
    .min(1)
    .max(200),
});
