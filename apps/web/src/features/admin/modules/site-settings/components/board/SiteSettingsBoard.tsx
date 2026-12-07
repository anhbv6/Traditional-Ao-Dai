"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Globe, Palette, Share2, SlidersHorizontal, Store, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminPageHeader,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  AdminUnsavedChangesDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { saveSiteSettingsAction } from "../../actions/siteSettings.actions";
import { type SiteSettingsPageData, type SiteSettingsValue } from "../../types/siteSettings.types";
import { SiteSettingsPreview } from "../preview/SiteSettingsPreview";
import { BrandTab } from "../tabs/BrandTab";
import { SeoOpsTab, SocialTab } from "../tabs/SocialSeoTabs";
import { ThemeTab } from "../tabs/ThemeTab";

type SettingsTab = "theme" | "brand" | "social" | "seo";

/** Màn Cấu hình › Thiết lập chung & giao diện (chỉ Super Admin) */
export function SiteSettingsBoard({ data }: { data: SiteSettingsPageData }) {
  const t = useTranslations("AdminPage.siteSettings");
  const tPage = useTranslations("AdminPage.pages.siteSettings");
  const tNav = useTranslations("AdminPage.nav");
  const notify = useNotify();
  const router = useRouter();

  const [tab, setTab] = useState<SettingsTab>("theme");
  const [lang, setLang] = useState<AdminContentLang>("vi");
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

      <AdminTabs value={tab} onValueChange={(next) => setTab(next as SettingsTab)}>
        <AdminTabsList aria-label={t("tabsLabel")}>
          <AdminTabsTrigger value="theme">
            <Palette size={15} aria-hidden /> {t("tabs.theme")}
          </AdminTabsTrigger>
          <AdminTabsTrigger value="brand">
            <Store size={15} aria-hidden /> {t("tabs.brand")}
          </AdminTabsTrigger>
          <AdminTabsTrigger value="social">
            <Share2 size={15} aria-hidden /> {t("tabs.social")}
          </AdminTabsTrigger>
          <AdminTabsTrigger value="seo">
            <Globe size={15} aria-hidden /> {t("tabs.seo")}
          </AdminTabsTrigger>
        </AdminTabsList>
      </AdminTabs>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          {tab === "theme" && (
            <ThemeTab
              value={draft.theme}
              lang={lang}
              onLangChange={setLang}
              onChange={(patch) => patchSection("theme", patch)}
            />
          )}
          {tab === "brand" && (
            <BrandTab
              value={draft.brand}
              bankSummary={data.bankSummary}
              lang={lang}
              onLangChange={setLang}
              onChange={(patch) => patchSection("brand", patch)}
            />
          )}
          {tab === "social" && (
            <SocialTab
              value={draft.social}
              onChange={(patch) => patchSection("social", patch)}
            />
          )}
          {tab === "seo" && (
            <SeoOpsTab
              value={draft.seo}
              lang={lang}
              onLangChange={setLang}
              onChange={(patch) => patchSection("seo", patch)}
            />
          )}
        </div>

        <aside className="min-w-0 xl:sticky xl:top-6">
          <SiteSettingsPreview
            settings={draft}
            version={version}
            updatedAt={updatedAt}
            updatedBy={updatedBy}
          />
        </aside>
      </div>
    </div>
  );
}
