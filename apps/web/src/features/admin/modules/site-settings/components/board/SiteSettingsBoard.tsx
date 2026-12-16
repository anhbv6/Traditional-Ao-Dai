"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { SlidersHorizontal, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminPageHeader,
  AdminUnsavedChangesDialog,
} from "@/features/admin/core/ui";
import { saveSiteSettingsAction } from "../../actions/siteSettings.actions";
import { type SiteSettingsPageData, type SiteSettingsValue } from "../../types/siteSettings.types";
import { SiteSettingsPreview } from "../preview/SiteSettingsPreview";
import { BrandTab } from "../tabs/BrandTab";

/** Tách riêng các trường thuộc màn chính (BrandTab) để tính dirty & lưu độc lập với các dialog */
function pickMainFields(s: SiteSettingsValue) {
  return {
    nameVi: s.brand.nameVi,
    nameEn: s.brand.nameEn,
    taglineVi: s.brand.taglineVi,
    taglineEn: s.brand.taglineEn,
    footerSummaryVi: s.brand.footerSummaryVi,
    footerSummaryEn: s.brand.footerSummaryEn,
    seasonTheme: s.theme.seasonTheme,
    scheduleStart: s.theme.scheduleStart,
    scheduleEnd: s.theme.scheduleEnd,
    announcementEnabled: s.theme.announcementEnabled,
    tetEnabled: s.theme.tetEvent.enabled,
    christmasEnabled: s.theme.christmasEvent.enabled,
  };
}

function mergeMainFields(base: SiteSettingsValue, source: SiteSettingsValue): SiteSettingsValue {
  return {
    ...base,
    brand: {
      ...base.brand,
      nameVi: source.brand.nameVi,
      nameEn: source.brand.nameEn,
      taglineVi: source.brand.taglineVi,
      taglineEn: source.brand.taglineEn,
      footerSummaryVi: source.brand.footerSummaryVi,
      footerSummaryEn: source.brand.footerSummaryEn,
    },
    theme: {
      ...base.theme,
      seasonTheme: source.theme.seasonTheme,
      scheduleStart: source.theme.scheduleStart,
      scheduleEnd: source.theme.scheduleEnd,
      announcementEnabled: source.theme.announcementEnabled,
      tetEvent: { ...base.theme.tetEvent, enabled: source.theme.tetEvent.enabled },
      christmasEvent: { ...base.theme.christmasEvent, enabled: source.theme.christmasEvent.enabled },
    },
  };
}

/** Màn Cấu hình › Thiết lập chung & giao diện (chỉ Super Admin) */
export function SiteSettingsBoard({ data }: { data: SiteSettingsPageData }) {
  const t = useTranslations("AdminPage.siteSettings");
  const tPage = useTranslations("AdminPage.pages.siteSettings");
  const tNav = useTranslations("AdminPage.nav");
  const notify = useNotify();
  const router = useRouter();

  const [saved, setSaved] = useState<SiteSettingsValue>(data.settings);
  const [draft, setDraft] = useState<SiteSettingsValue>(data.settings);
  const [version, setVersion] = useState(data.version);
  const [updatedAt, setUpdatedAt] = useState(data.updatedAt);
  const [updatedBy, setUpdatedBy] = useState(data.updatedBy);
  const [savingDialog, setSavingDialog] = useState(false);
  const [confirmDiscardMain, setConfirmDiscardMain] = useState(false);

  const dirty = JSON.stringify(pickMainFields(draft)) !== JSON.stringify(pickMainFields(saved));

  const save = useMutation({
    mutationFn: () => {
      const next = mergeMainFields(saved, draft);
      return saveSiteSettingsAction({ version, settings: next }).then((res) => ({ res, next }));
    },
    onSuccess: ({ res, next }) => {
      if (!res.success) return notify.error(res.error, "SITE_SETTINGS_SAVE_FAILED");
      setSaved(next);
      setDraft(next);
      setVersion(res.data.version);
      setUpdatedAt(res.data.updatedAt);
      setUpdatedBy(res.data.updatedBy);
      notify.success(t("toast.saved"));
      router.refresh();
    },
    onError: () => notify.error("SITE_SETTINGS_SAVE_FAILED"),
  });

  /** Lưu độc lập phần cấu hình của từng dialog — không làm ảnh hưởng nháp chưa lưu trên màn chính */
  const handleSaveDialog = async (updater: (base: SiteSettingsValue) => SiteSettingsValue): Promise<boolean> => {
    setSavingDialog(true);
    try {
      const nextSaved = updater(saved);
      const res = await saveSiteSettingsAction({ version, settings: nextSaved });
      if (!res.success) {
        notify.error(res.error, "SITE_SETTINGS_SAVE_FAILED");
        return false;
      }
      setSaved(nextSaved);
      setDraft((prev) => updater(prev));
      setVersion(res.data.version);
      setUpdatedAt(res.data.updatedAt);
      setUpdatedBy(res.data.updatedBy);
      notify.success(t("toast.saved"));
      router.refresh();
      return true;
    } catch {
      notify.error("SITE_SETTINGS_SAVE_FAILED");
      return false;
    } finally {
      setSavingDialog(false);
    }
  };

  const handleDiscardMain = () => {
    setDraft((prev) => mergeMainFields(prev, saved));
  };

  const patchSection = <K extends keyof SiteSettingsValue>(
    section: K,
    patch: Partial<SiteSettingsValue[K]>
  ) => {
    setDraft((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...patch },
    }));
  };

  return (
    <div className="space-y-6">
      <AdminUnsavedChangesDialog isDirty={dirty} />
      <AdminConfirmDiscardDialog
        open={confirmDiscardMain}
        onOpenChange={setConfirmDiscardMain}
        onConfirm={handleDiscardMain}
      />

      <AdminPageHeader
        icon={SlidersHorizontal}
        eyebrow={tNav("groups.settings")}
        title={tPage("title")}
        description={tPage("description")}
        actions={
          dirty ? (
            <>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setConfirmDiscardMain(true)}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("discard")}
              </button>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => save.mutate()}
                className={ADMIN_PRIMARY_BUTTON_CLASS}
              >
                {save.isPending ? t("saving") : t("saveChanges")}
              </button>
            </>
          ) : undefined
        }
      />

      <div className="space-y-5">
        <div className="min-w-0">
          <BrandTab
            brand={draft.brand}
            theme={draft.theme}
            bankSummary={data.bankSummary}
            onBrandChange={(patch) => patchSection("brand", patch)}
            onThemeChange={(patch) => patchSection("theme", patch)}
          />
        </div>

        <AdminRightRailSlot>
          <aside className="w-full min-w-0">
            <SiteSettingsPreview
              settings={draft}
              savedSettings={saved}
              provinces={data.provinces}
              updatedAt={updatedAt}
              updatedBy={updatedBy}
              savingDialog={savingDialog}
              onSaveDialog={handleSaveDialog}
            />
          </aside>
        </AdminRightRailSlot>
      </div>
    </div>
  );
}
