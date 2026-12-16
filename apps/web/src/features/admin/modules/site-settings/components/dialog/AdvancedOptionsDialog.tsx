"use client";

import { useState } from "react";
import { AlertTriangle, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminLangSwitch,
  AdminSwitch,
  AdminTextArea,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  EFFECT_INTENSITIES,
  type EffectIntensity,
  type SiteSeoOpsSettings,
  type SiteSocialSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

/** Dialog Tùy chọn nâng cao: ClickSpark, Hiệu ứng rơi theo mùa, Dark Mode, Nút chat nổi, Chế độ bảo trì */
export function AdvancedOptionsDialog({
  open,
  onOpenChange,
  theme,
  social,
  seo,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: SiteThemeSettings;
  social: SiteSocialSettings;
  seo: SiteSeoOpsSettings;
  saving: boolean;
  onSave: (patch: {
    theme: Pick<SiteThemeSettings, "clickSparkEnabled" | "seasonalEffectEnabled" | "effectIntensity" | "allowDarkMode">;
    social: Pick<SiteSocialSettings, "floatingChatEnabled">;
    seo: Pick<SiteSeoOpsSettings, "maintenanceMode" | "maintenanceMessageVi" | "maintenanceMessageEn">;
  }) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = () => ({
    clickSparkEnabled: theme.clickSparkEnabled,
    seasonalEffectEnabled: theme.seasonalEffectEnabled,
    effectIntensity: theme.effectIntensity,
    allowDarkMode: theme.allowDarkMode,
    floatingChatEnabled: social.floatingChatEnabled,
    maintenanceMode: seo.maintenanceMode,
    maintenanceMessageVi: seo.maintenanceMessageVi,
    maintenanceMessageEn: seo.maintenanceMessageEn,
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

  const handleSave = async () => {
    const ok = await onSave({
      theme: {
        clickSparkEnabled: draft.clickSparkEnabled,
        seasonalEffectEnabled: draft.seasonalEffectEnabled,
        effectIntensity: draft.effectIntensity,
        allowDarkMode: draft.allowDarkMode,
      },
      social: { floatingChatEnabled: draft.floatingChatEnabled },
      seo: {
        maintenanceMode: draft.maintenanceMode,
        maintenanceMessageVi: draft.maintenanceMessageVi,
        maintenanceMessageEn: draft.maintenanceMessageEn,
      },
    });
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
      title={t("options.advancedTitle")}
      description={t("options.advancedDescription")}
      size="lg"
      footer={
        <DialogSaveFooter
          dirty={dirty}
          saving={saving}
          onDiscard={() => setDraft(initialSnapshot)}
          onSave={handleSave}
        />
      }
    >
      <div className="divide-y divide-dashed divide-[#E4E4E7]">
        <label className="flex cursor-pointer items-start justify-between gap-4 pb-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("theme.clickSpark")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.clickSparkHint")}</span>
          </span>
          <AdminSwitch
            checked={draft.clickSparkEnabled}
            onChange={(clickSparkEnabled) => setDraft((prev) => ({ ...prev, clickSparkEnabled }))}
            label={t("theme.clickSpark")}
          />
        </label>

        <div className="space-y-3 py-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#09090B]">
                <Sparkles size={14} className="text-[#52525B]" aria-hidden />
                {t("theme.seasonalEffect")}
              </span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.seasonalEffectHint")}</span>
            </span>
            <AdminSwitch
              checked={draft.seasonalEffectEnabled}
              onChange={(seasonalEffectEnabled) => setDraft((prev) => ({ ...prev, seasonalEffectEnabled }))}
              label={t("theme.seasonalEffect")}
            />
          </label>

          {draft.seasonalEffectEnabled && (
            <AdminField label={t("theme.effectIntensity")} hint={t("theme.effectIntensityHint")}>
              <AdminFilterSelect<EffectIntensity>
                value={draft.effectIntensity}
                onChange={(effectIntensity) => setDraft((prev) => ({ ...prev, effectIntensity }))}
                options={EFFECT_INTENSITIES.map((level) => ({
                  value: level,
                  label: t(`theme.intensities.${level}`),
                }))}
                className="w-full"
              />
            </AdminField>
          )}
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("theme.allowDarkMode")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.allowDarkModeHint")}</span>
          </span>
          <AdminSwitch
            checked={draft.allowDarkMode}
            onChange={(allowDarkMode) => setDraft((prev) => ({ ...prev, allowDarkMode }))}
            label={t("theme.allowDarkMode")}
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("social.floatingChat")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("social.floatingChatHint")}</span>
          </span>
          <AdminSwitch
            checked={draft.floatingChatEnabled}
            onChange={(floatingChatEnabled) => setDraft((prev) => ({ ...prev, floatingChatEnabled }))}
            label={t("social.floatingChat")}
          />
        </label>

        {/* Chế độ bảo trì cửa hàng */}
        <div className="space-y-3 pt-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("seo.maintenanceToggle")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("seo.maintenanceToggleHint")}</span>
            </span>
            <AdminSwitch
              checked={draft.maintenanceMode}
              onChange={(maintenanceMode) => setDraft((prev) => ({ ...prev, maintenanceMode }))}
              label={t("seo.maintenanceToggle")}
            />
          </label>

          {draft.maintenanceMode && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
                <span>{t("seo.maintenanceWarning")}</span>
              </div>

              <div className="flex items-center justify-end">
                <AdminLangSwitch
                  value={lang}
                  onChange={setLang}
                  label={t("langLabel")}
                  status={!draft.maintenanceMessageEn.trim() ? { en: "missing" } : undefined}
                  missingLabel={t("missingEn")}
                />
              </div>

              <AdminTextArea
                label={t(lang === "vi" ? "seo.maintenanceMessageVi" : "seo.maintenanceMessageEn")}
                rows={3}
                maxLength={400}
                value={lang === "vi" ? draft.maintenanceMessageVi : draft.maintenanceMessageEn}
                onValueChange={(next) =>
                  setDraft((prev) =>
                    lang === "vi"
                      ? { ...prev, maintenanceMessageVi: next.slice(0, 400) }
                      : { ...prev, maintenanceMessageEn: next.slice(0, 400) }
                  )
                }
                placeholder={t(
                  lang === "vi" ? "seo.placeholder.maintenanceMessageVi" : "seo.placeholder.maintenanceMessageEn"
                )}
              />
            </div>
          )}
        </div>
      </div>
    </AdminDialog>
    {closeGuard.confirmCloseDialog}
    </>
  );
}
