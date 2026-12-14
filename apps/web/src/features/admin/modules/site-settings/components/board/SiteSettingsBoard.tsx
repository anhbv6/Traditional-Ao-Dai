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
  AdminPageHeader,
  AdminUnsavedChangesDialog,
} from "@/features/admin/core/ui";
import { saveSiteSettingsAction } from "../../actions/siteSettings.actions";
import { type SiteSettingsPageData, type SiteSettingsValue } from "../../types/siteSettings.types";
import { SiteSettingsPreview } from "../preview/SiteSettingsPreview";
import { BrandTab } from "../tabs/BrandTab";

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

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const save = useMutation({
    mutationFn: () => saveSiteSettingsAction({ version, settings: draft }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "SITE_SETTINGS_SAVE_FAILED");
      setSaved(draft);
      setVersion(res.data.version);
      setUpdatedAt(res.data.updatedAt);
      setUpdatedBy(res.data.updatedBy);
      notify.success(t("toast.saved"));
      router.refresh();
    },
    onError: () => notify.error("SITE_SETTINGS_SAVE_FAILED"),
  });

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
                onClick={() => setDraft(saved)}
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
              provinces={data.provinces}
              version={version}
              updatedAt={updatedAt}
              updatedBy={updatedBy}
              onBrandChange={(patch) => patchSection("brand", patch)}
              onThemeChange={(patch) => patchSection("theme", patch)}
              onSocialChange={(patch) => patchSection("social", patch)}
              onSeoChange={(patch) => patchSection("seo", patch)}
            />
          </aside>
        </AdminRightRailSlot>
      </div>
    </div>
  );
}
