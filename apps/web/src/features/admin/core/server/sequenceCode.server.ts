/**
 * Sinh mã tuần tự trung lập ngôn ngữ (VD `BST-0001`, `AG-0001`, `AV-0001`, `AC-0001`, `FT-0001`).
 * Tách hoàn toàn mã hệ thống khỏi tên tiếng Việt / tiếng Anh để việc đổi tên hay cấu hình đa ngôn ngữ không ảnh hưởng mã.
 */
export function computeNextSequentialCode(
  existingCodes: readonly string[],
  prefix: string,
  digits = 4,
  separator = "-"
): string {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedSeparator = separator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escapedPrefix}${escapedSeparator}(\\d+)$`, "i");
  let highest = 0;
  for (const code of existingCodes) {
    const match = pattern.exec(code);
    if (!match) continue;
    const value = Number.parseInt(match[1], 10);
    if (Number.isFinite(value) && value > highest) highest = value;
  }
  return `${prefix}${separator}${String(highest + 1).padStart(digits, "0")}`;
}
