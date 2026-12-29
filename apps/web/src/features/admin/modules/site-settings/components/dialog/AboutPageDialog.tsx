"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ADMIN_CONTENT_LANGS,
  AdminDialog,
  AdminImageSlot,
  AdminMediaGroup,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  MAX_ABOUT_GALLERY_ITEMS,
  type SiteAboutGalleryItem,
  type SiteAboutSettings,
} from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

type GallerySlotDraft = {
  imageUrl: string;
  captionVi: string;
  captionEn: string;
};

type AboutDraft = Omit<SiteAboutSettings, "gallery"> & {
  slots: GallerySlotDraft[];
};

function toSlots(gallery: SiteAboutGalleryItem[]): GallerySlotDraft[] {
  return Array.from({ length: MAX_ABOUT_GALLERY_ITEMS }, (_, index) => {
    const item = gallery[index];
    return {
      imageUrl: item?.imageUrl ?? "",
      captionVi: item?.captionVi ?? "",
      captionEn: item?.captionEn ?? "",
    };
  });
}

function toPayload(draft: AboutDraft): SiteAboutSettings {
  return {
    imageUrl: draft.imageUrl,
    titleVi: draft.titleVi,
    titleEn: draft.titleEn,
    storyVi: draft.storyVi,
    storyEn: draft.storyEn,
    gallery: draft.slots
      .filter((slot) => Boolean(slot.imageUrl.trim()))
      .map((slot) => ({
        imageUrl: slot.imageUrl.trim(),
        captionVi: slot.captionVi.trim(),
        captionEn: slot.captionEn.trim(),
      })),
  };
}

/** Dialog chỉnh ảnh đại diện, lời giới thiệu và tối đa 4 ảnh thực tế tại tiệm / xưởng trên trang /about */
export function AboutPageDialog({
  open,
  onOpenChange,
  value,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteAboutSettings;
  saving: boolean;
  onSave: (patch: SiteAboutSettings) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = (): AboutDraft => ({
    imageUrl: value.imageUrl,
    titleVi: value.titleVi,
    titleEn: value.titleEn,
    storyVi: value.storyVi,
    storyEn: value.storyEn,
    slots: toSlots(value.gallery),
  });

  const [prevOpen, setPrevOpen] = useState(open);
  const [draft, setDraft] = useState(makeInitial);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setDraft(makeInitial());
  }

  const initialPayload = toPayload(makeInitial());
  const currentPayload = toPayload(draft);
  const dirty = JSON.stringify(currentPayload) !== JSON.stringify(initialPayload);
  const closeGuard = useDialogCloseGuard({
    dirty,
    blocked: saving,
    onClose: () => onOpenChange(false),
  });

  const missingEn =
    (Boolean(draft.titleVi.trim()) && !draft.titleEn.trim()) ||
    (Boolean(draft.storyVi.trim()) && !draft.storyEn.trim()) ||
    draft.slots.some((slot) => Boolean(slot.imageUrl.trim() && slot.captionVi.trim() && !slot.captionEn.trim()));

  const updateSlot = (index: number, patch: Partial<GallerySlotDraft>) => {
    setDraft((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    }));
  };

  const handleSave = async () => {
    const ok = await onSave(currentPayload);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
        title={t("about.title")}
        description={t("about.description")}
        size="lg"
        footer={
          <DialogSaveFooter
            dirty={dirty}
            saving={saving}
            onDiscard={() => setDraft(makeInitial())}
            onSave={handleSave}
          />
        }
      >
        <div className="space-y-5">
          <div className="space-y-1.5">
            <AdminMediaGroup title={t("about.image")}>
              <AdminImageSlot
                value={draft.imageUrl ?? ""}
                onChange={(url) => setDraft((prev) => ({ ...prev, imageUrl: url || null }))}
                aspectClass="aspect-[4/3]"
                folder="general"
                dashedPlaceholder
                placeholderText={t("about.uploadImage")}
                uploadingText={t("brand.uploading")}
                disabled={saving}
              />
            </AdminMediaGroup>
            <p className="text-xs text-[#71717A]">{t("about.imageHint")}</p>
          </div>

          <AdminTextField
            clearable
            label={t(lang === "vi" ? "about.headingVi" : "about.headingEn")}
            value={lang === "vi" ? draft.titleVi : draft.titleEn}
            onValueChange={(next) =>
              setDraft((prev) => (lang === "vi" ? { ...prev, titleVi: next } : { ...prev, titleEn: next }))
            }
            placeholder={t(lang === "vi" ? "about.placeholder.headingVi" : "about.placeholder.headingEn")}
            maxLength={120}
            languageSelector={{
              value: lang,
              languages: ADMIN_CONTENT_LANGS,
              label: t("langLabel"),
              onChange: setLang,
              missing: missingEn ? { languages: ["en"], label: t("missingEn") } : undefined,
            }}
          />

          <AdminTextArea
            label={t(lang === "vi" ? "about.storyVi" : "about.storyEn")}
            hint={t("about.storyHint")}
            rows={5}
            maxLength={2000}
            showCount
            countPosition="inside"
            value={lang === "vi" ? draft.storyVi : draft.storyEn}
            onValueChange={(next) =>
              setDraft((prev) =>
                lang === "vi"
                  ? { ...prev, storyVi: next.slice(0, 2000) }
                  : { ...prev, storyEn: next.slice(0, 2000) }
              )
            }
            placeholder={t(lang === "vi" ? "about.placeholder.storyVi" : "about.placeholder.storyEn")}
          />

          {/* Dải 1–4 ảnh thực tế tại xưởng / chi tiết đường may */}
          <div className="space-y-2.5 border-t border-dashed border-[#E4E4E7] pt-4">
            <div>
              <h4 className="text-sm font-semibold text-[#09090B]">{t("about.galleryTitle")}</h4>
              <p className="mt-0.5 text-xs text-[#71717A]">{t("about.galleryHint")}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {draft.slots.map((slot, index) => (
                <div key={index} className="space-y-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]/60 p-3">
                  <AdminMediaGroup title={t("about.gallerySlot", { index: index + 1 })}>
                    <AdminImageSlot
                      value={slot.imageUrl}
                      onChange={(url) =>
                        updateSlot(index, url ? { imageUrl: url } : { imageUrl: "", captionVi: "", captionEn: "" })
                      }
                      aspectClass="aspect-[4/3]"
                      folder="general"
                      dashedPlaceholder
                      placeholderText={t("about.uploadSlot")}
                      uploadingText={t("brand.uploading")}
                      disabled={saving}
                    />
                  </AdminMediaGroup>
                  <AdminTextField
                    clearable
                    disabled={saving || !slot.imageUrl}
                    label={t(lang === "vi" ? "about.captionVi" : "about.captionEn")}
                    value={lang === "vi" ? slot.captionVi : slot.captionEn}
                    onValueChange={(next) =>
                      updateSlot(index, lang === "vi" ? { captionVi: next } : { captionEn: next })
                    }
                    placeholder={t(lang === "vi" ? "about.placeholder.captionVi" : "about.placeholder.captionEn")}
                    maxLength={120}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </AdminDialog>
      {closeGuard.confirmCloseDialog}
    </>
  );
}
