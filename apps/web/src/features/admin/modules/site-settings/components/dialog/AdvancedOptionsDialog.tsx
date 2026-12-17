"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AdminDialog,
  AdminLangSwitch,
  AdminSwitch,
  AdminTextArea,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  type SiteSeoOpsSettings,
  type SiteSocialSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

/**
 * Dialog Tùy chọn nâng cao:
 * ClickSpark, hiệu ứng theo mùa, chế độ tối, thông báo, nút chat nổi và chế độ bảo trì.
 */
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
    theme: Pick<SiteThemeSettings, "clickSparkEnabled" | "seasonalEffectEnabled" | "allowDarkMode" | "announcementEnabled">;
    social: Pick<SiteSocialSettings, "floatingChatEnabled">;
    seo: Pick<SiteSeoOpsSettings, "maintenanceMode" | "maintenanceMessageVi" | "maintenanceMessageEn">;
  }) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = () => ({
    clickSparkEnabled: theme.clickSparkEnabled,
    seasonalEffectEnabled: theme.seasonalEffectEnabled,
    allowDarkMode: theme.allowDarkMode,
    announcementEnabled: theme.announcementEnabled,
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
        allowDarkMode: draft.allowDarkMode,
        announcementEnabled: draft.announcementEnabled,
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

          <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("theme.seasonalEffect")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.seasonalEffectHint")}</span>
            </span>
            <AdminSwitch
              checked={draft.seasonalEffectEnabled}
              onChange={(seasonalEffectEnabled) => setDraft((prev) => ({ ...prev, seasonalEffectEnabled }))}
              label={t("theme.seasonalEffect")}
            />
          </label>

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

          {/* Thanh thông báo đầu trang */}
          <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("theme.announcementTitle")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.announcementEnableHint")}</span>
            </span>
            <AdminSwitch
              checked={draft.announcementEnabled}
              onChange={(announcementEnabled) => setDraft((prev) => ({ ...prev, announcementEnabled }))}
              label={t("theme.announcementEnable")}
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
                <p className="flex items-start gap-2 text-xs text-amber-700">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
                  <span>{t("seo.maintenanceWarning")}</span>
                </p>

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
