import { type AdminCategoryNode } from "../types/categories.types";

/**
 * Tên danh mục theo ngôn ngữ giao diện admin:
 * - Tiếng Việt (`vi`): ưu tiên `name`, lùi về `nameEn`.
 * - Tiếng Anh hoặc ngôn ngữ khác: ưu tiên `nameEn` (default), lùi về `name`.
 */
export function categoryName(node: Pick<AdminCategoryNode, "name" | "nameEn">, locale: string): string {
  if (locale === "vi") {
    return node.name || node.nameEn || "";
  }
  return node.nameEn || node.name || "";
}
