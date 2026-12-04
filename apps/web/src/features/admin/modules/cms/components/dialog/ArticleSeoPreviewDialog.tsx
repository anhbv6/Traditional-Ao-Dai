"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminLanguageMenu,
  type AdminContentLang,
  type AdminLanguageMenuProps,
} from "@/features/admin/core/ui";

export function ArticleSeoPreviewDialog({
  title,
  excerpt,
  slug,
  languageSelector,
  onOpenChange,
}: {
  title: string;
  excerpt: string;
  slug: string;
  languageSelector: AdminLanguageMenuProps<AdminContentLang>;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.cms");

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      size="2xl"
      title={t("editor.sections.google")}
      bodyClassName="space-y-7 px-6 sm:px-11"
      footer={
        <>
          <AdminLanguageMenu {...languageSelector} />
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("previewDialog.close")}
          </button>
        </>
      }
    >
      <div aria-hidden className="space-y-2">
        <div className="h-2.5 w-11/12 rounded-full bg-[#F4F4F5]" />
        <div className="h-2.5 w-2/3 rounded-full bg-[#E4E4E7]" />
      </div>

      <div className="font-[Arial,sans-serif]">
        <div className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border border-[#DADCE0] bg-[#F1F3F4]">
            <Image src="/logo.png" alt="" width={24} height={24} className="size-6 object-contain" />
          </span>
          <div className="min-w-0">
            <p className="text-sm leading-5 text-[#202124]">Thiên Canh</p>
            <p className="truncate text-xs text-[#4d5156]">/{languageSelector.value}/news/{slug || "…"}</p>
          </div>
        </div>
        <p className="mt-1.5 line-clamp-2 wrap-anywhere text-xl leading-snug text-[#1a0dab]">
          {title.trim() || t("editor.placeholder.title")}
        </p>
        <p className="mt-1 line-clamp-2 wrap-anywhere text-sm leading-relaxed text-[#4d5156]">
          {excerpt.trim() || t("editor.googleEmpty")}
        </p>
      </div>

      <div aria-hidden className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="size-8 shrink-0 rounded-full bg-[#E4E4E7]" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-2.5 w-28 max-w-full rounded-full bg-[#E4E4E7]" />
            <div className="h-2 w-52 max-w-full rounded-full bg-[#F4F4F5]" />
          </div>
        </div>
        <div className="h-3.5 w-3/5 rounded-full bg-[#F4F4F5]" />
      </div>
    </AdminDialog>
  );
}
