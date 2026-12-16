"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ADMIN_CONTENT_LANGS,
  AdminDateRangePicker,
  AdminDialog,
  AdminField,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type SeasonalEventConfig } from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

const formatIsoVi = (day: string) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

/** Dialog cấu hình sự kiện lễ hội đi kèm Mùa Xuân (Tết) hoặc Mùa Đông (Giáng sinh) — bật/tắt ở màn chính */
export function SeasonalEventDialog({
  open,
  onOpenChange,
  kind,
  value,
  seasonStart,
  seasonEnd,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "tet" | "christmas";
  value: SeasonalEventConfig;
  seasonStart: string;
  seasonEnd: string;
  saving: boolean;
  onSave: (next: Omit<SeasonalEventConfig, "enabled">) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = () => ({
    startDate: value.startDate,
    endDate: value.endDate,
    badgeVi: value.badgeVi,
    badgeEn: value.badgeEn,
    bannerVi: value.bannerVi,
    bannerEn: value.bannerEn,
    bannerLink: value.bannerLink,
  });

  const [prevOpen, setPrevOpen] = useState(open);
  const [draft, setDraft] = useState(makeInitial);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setDraft(makeInitial());
  }

  const initialSnapshot = makeInitial();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialSnapshot);
  const closeGuard = useDialogCloseGuard({
    dirty,
    blocked: saving,
    onClose: () => onOpenChange(false),
  });
  const missingEn = !draft.badgeEn.trim() || !draft.bannerEn.trim();

  const outOfSeasonRange =
    (Boolean(seasonStart && draft.startDate) && draft.startDate < seasonStart) ||
    (Boolean(seasonEnd && draft.endDate) && draft.endDate > seasonEnd) ||
    (Boolean(seasonStart && draft.endDate) && draft.endDate < seasonStart) ||
    (Boolean(seasonEnd && draft.startDate) && draft.startDate > seasonEnd);
  const scheduleInvalid = Boolean(draft.startDate && draft.endDate) && draft.startDate > draft.endDate;

  const dateRangeError = scheduleInvalid
    ? t("theme.scheduleError")
    : outOfSeasonRange
      ? t(`events.${kind}.outOfSeasonRange`)
      : undefined;

  const dateRangeHint =
    seasonStart && seasonEnd
      ? t(`events.${kind}.rangeHintBounded`, {
          start: formatIsoVi(seasonStart),
          end: formatIsoVi(seasonEnd),
        })
      : t(`events.${kind}.rangeHintDefault`);

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
      title={t(`events.${kind}.title`)}
      description={t(`events.${kind}.description`)}
      size="lg"
      footer={
        <DialogSaveFooter
          dirty={dirty}
          saving={saving}
          saveDisabled={Boolean(dateRangeError)}
          onDiscard={() => setDraft(initialSnapshot)}
          onSave={handleSave}
        />
      }
    >
      <div className="space-y-4">
        <AdminTextField
          clearable
          label={t(lang === "vi" ? "events.badgeVi" : "events.badgeEn")}
          value={lang === "vi" ? draft.badgeVi : draft.badgeEn}
          onValueChange={(next) =>
            setDraft((prev) => (lang === "vi" ? { ...prev, badgeVi: next } : { ...prev, badgeEn: next }))
          }
          placeholder={t(
            lang === "vi" ? `events.${kind}.placeholderBadgeVi` : `events.${kind}.placeholderBadgeEn`
          )}
          maxLength={60}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("langLabel"),
            onChange: setLang,
            missing: missingEn ? { languages: ["en"], label: t("missingEn") } : undefined,
          }}
        />

        <AdminTextField
          clearable
          label={t(lang === "vi" ? "events.bannerVi" : "events.bannerEn")}
          value={lang === "vi" ? draft.bannerVi : draft.bannerEn}
          onValueChange={(next) =>
            setDraft((prev) => (lang === "vi" ? { ...prev, bannerVi: next } : { ...prev, bannerEn: next }))
          }
          placeholder={t(
            lang === "vi" ? `events.${kind}.placeholderBannerVi` : `events.${kind}.placeholderBannerEn`
          )}
          maxLength={240}
        />

        <AdminField label={t("events.dateRange")} hint={dateRangeHint} error={dateRangeError}>
          <AdminDateRangePicker
            start={draft.startDate}
            end={draft.endDate}
            min={seasonStart || undefined}
            max={seasonEnd || undefined}
            invalid={Boolean(dateRangeError)}
            placeholder={t("events.dateRangePlaceholder")}
            onChange={({ start, end }) => setDraft((prev) => ({ ...prev, startDate: start, endDate: end }))}
          />
        </AdminField>
      </div>
    </AdminDialog>
    {closeGuard.confirmCloseDialog}
    </>
  );
}
