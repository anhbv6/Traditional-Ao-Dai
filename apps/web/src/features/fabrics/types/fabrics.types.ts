import type { MaterialSwatchDto, PublicMaterialDto } from "@repo/shared/materials";

/** Một tấm vải trong thư mục vải — dữ liệu công khai từ GET /api/materials */
export type FabricMaterial = PublicMaterialDto;

/** Màu vải công khai kèm mã hex và ảnh mẫu */
export type FabricSwatch = MaterialSwatchDto;
