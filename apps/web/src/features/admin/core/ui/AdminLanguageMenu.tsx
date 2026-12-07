"use client";

import { ChevronDown } from "lucide-react";
import { useLocale } from "next-intl";
import { AppMenu } from "@/components/shared/AppMenu";
import { useAdminDialogDepth } from "./AdminDialog";

export interface AdminLanguageMenuProps<Language extends string> {
  value: Language;
  languages: readonly Language[];
  label: string;
  onChange: (language: Language) => void;
  disabled?: boolean;
  missing?: { languages: readonly Language[]; label: string };
}

export function AdminLanguageMenu<Language extends string>({
  value,
  languages,
  label,
  onChange,
  disabled,
  missing,
}: AdminLanguageMenuProps<Language>) {
  const names = new Intl.DisplayNames(useLocale(), { type: "language", fallback: "none" });
  const dialogDepth = useAdminDialogDepth();
  const hasMissing = Boolean(missing?.languages.length);

  return (
    <span className="inline-flex shrink-0">
      <AppMenu
        tone="admin"
        align="start"
        sideOffset={12}
        width={152}
        positionerZIndex={dialogDepth > 0 ? 50 + (dialogDepth - 1) * 10 + 5 : 40}
        className="max-h-56 overflow-y-auto border border-[#E4E4E7] shadow-[0_8px_24px_-6px_rgba(9,9,11,0.25)] [&_[role=menuitemradio]]:min-h-8"
        items={languages.map((code) => ({
          key: code,
          label: (
            <span className="inline-flex items-center gap-1">
              {names.of(code) ?? code.toUpperCase()}
              {missing?.languages.includes(code) && (
                <span role="img" aria-label={missing.label} title={missing.label} className="size-1.5 shrink-0 rounded-full bg-amber-500" />
              )}
            </span>
          ),
        }))}
        selection={{
          value,
          onValueChange: (next) => {
            const selected = languages.find((code) => code === next);
            if (selected !== undefined) onChange(selected);
          },
        }}
        trigger={
          <button
            type="button"
            disabled={disabled}
            title={hasMissing ? missing?.label : undefined}
            aria-label={`${label}: ${names.of(value) ?? value.toUpperCase()}${hasMissing ? ` (${missing?.label})` : ""}`}
            className="group/language inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-xs font-semibold text-[#52525B] hover:text-[#09090B] focus-visible:ring-2 focus-visible:ring-[#18181B]/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="transition-transform group-hover/language:scale-110">{value.toUpperCase()}</span>
            {hasMissing && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
            <ChevronDown className="size-3" aria-hidden />
          </button>
        }
      />
    </span>
  );
}
