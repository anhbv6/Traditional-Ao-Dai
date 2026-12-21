import { MAX_IMAGE_BYTES } from "@repo/shared";

/**
 * Tự động cắt (center-crop) ảnh minh họa đo theo đúng tỉ lệ chuẩn 3:4 của khung mẫu:
 * - Cắt căn giữa theo tỉ lệ 3:4 để ảnh vừa vặn trong khung mẫu, không bị méo hay tràn
 * - Nén sang WebP nhẹ trên trình duyệt trước khi tải lên Cloudinary
 */
export async function prepareGuideImage(
  file: File
): Promise<{ success: true; file: File } | { success: false; error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { success: false, error: "FILE_TOO_LARGE" };

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { success: false, error: "ONLY_IMAGE_FILES_ALLOWED" };
  }

  // Tỉ lệ chuẩn 3:4 của khung mẫu minh họa đo
  const TARGET_ASPECT = 3 / 4;
  const currentAspect = bitmap.width / bitmap.height;

  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;

  if (currentAspect > TARGET_ASPECT) {
    // Ảnh rộng hơn 3:4 -> cắt bớt hai bên
    sw = Math.round(bitmap.height * TARGET_ASPECT);
    sx = Math.round((bitmap.width - sw) / 2);
  } else if (currentAspect < TARGET_ASPECT) {
    // Ảnh dài hơn 3:4 -> cắt bớt trên dưới
    sh = Math.round(bitmap.width / TARGET_ASPECT);
    sy = Math.round((bitmap.height - sh) / 2);
  }

  // Giới hạn chiều cao tối đa 1600px để tải nhanh
  const MAX_HEIGHT = 1600;
  const scale = Math.min(1, MAX_HEIGHT / sh);
  const outWidth = Math.round(sw * scale);
  const outHeight = Math.round(sh * scale);

  const canvas = document.createElement("canvas");
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return { success: false, error: "IMAGE_PROCESS_FAILED" };
  }

  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, outWidth, outHeight);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob || blob.type !== "image/webp") {
    return { success: true, file };
  }

  const name = file.name.replace(/\.[^.]+$/, "") || "guide";
  return { success: true, file: new File([blob], `${name}.webp`, { type: "image/webp" }) };
}
