"use client";

import { cn } from "@/lib/utils";
import { AdminInfoTip } from "./AdminInfoTip";
import { AdminLanguageMenu } from "./AdminLanguageMenu";

/** Ngôn ngữ nội dung soạn ở admin — cột gốc tiếng Việt, cột `<field>En` cho tiếng Anh (AGENTS.md §9) */
export const ADMIN_CONTENT_LANGS = ["vi", "en"] as const;
export type AdminContentLang = (typeof ADMIN_CONTENT_LANGS)[number];

interface AdminLangSwitchProps {
  value: AdminContentLang;
  onChange: (lang: AdminContentLang) => void;
  /** Nhãn đọc màn hình cho menu ngôn ngữ, ví dụ "Ngôn ngữ nội dung" */
  label: string;
  /** Phạm vi áp dụng (các trường đổi theo ngôn ngữ) — hiện trong ⓘ cạnh menu */
  hint?: string;
  /** Chấm báo trên từng ngôn ngữ: `missing` (cam) = chưa dịch, `error` (đỏ) = có lỗi cần sửa */
  status?: Partial<Record<AdminContentLang, "missing" | "error" | undefined>>;
  /** Nhãn đọc màn hình cho chấm `missing` */
  missingLabel?: string;
  className?: string;
}

/**
 * Bộ chọn ngôn ngữ nội dung dạng menu thả gọn (`VI ⌄` → Tiếng Việt / Tiếng Anh) giống màn Nội dung & FAQs.
 * Dùng cho nơi không gắn trực tiếp vào `AdminTextField.languageSelector` (đầu trang chi tiết, xem trước, khối biên tập thân bài).
 */
export function AdminLangSwitch({
  value,
  onChange,
  label,
  hint,
  status,
  missingLabel,
  className,
}: AdminLangSwitchProps) {
  const missingLanguages = ADMIN_CONTENT_LANGS.filter((lang) => Boolean(status?.[lang]));

  return (
    <div className={cn("inline-flex shrink-0 items-center gap-1.5", className)}>
      <AdminLanguageMenu
        value={value}
        languages={ADMIN_CONTENT_LANGS}
        label={label}
        onChange={onChange}
        missing={
          missingLanguages.length > 0
            ? { languages: missingLanguages, label: missingLabel ?? label }
            : undefined
        }
      />
      {hint && <AdminInfoTip content={hint} />}
    </div>
  );
}
