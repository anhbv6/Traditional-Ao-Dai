"use client";

import { useState } from "react";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminCheckbox,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminStatusText,
  AdminTextField,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { formatLocationAddress } from "../../data/siteSettings.defaults";
import {
  type SiteBrandSettings,
  type SiteProvinceOption,
  type SiteSocialSettings,
  type StoreLocation,
} from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";
import { LocationEditorDialog } from "./LocationEditorDialog";

type SocialChannelKey = "facebookUrl" | "instagramUrl" | "tiktokUrl" | "youtubeUrl" | "zaloUrl" | "messengerUrl";

const SOCIAL_CHANNELS: { key: SocialChannelKey; label: string; placeholderKey: string }[] = [
  { key: "facebookUrl", label: "Facebook", placeholderKey: "social.placeholder.facebook" },
  { key: "instagramUrl", label: "Instagram", placeholderKey: "social.placeholder.instagram" },
  { key: "tiktokUrl", label: "TikTok", placeholderKey: "social.placeholder.tiktok" },
  { key: "youtubeUrl", label: "YouTube", placeholderKey: "social.placeholder.youtube" },
  { key: "zaloUrl", label: "Zalo OA", placeholderKey: "social.placeholder.zalo" },
  { key: "messengerUrl", label: "Messenger", placeholderKey: "social.placeholder.messenger" },
];

function createEmptyLocation(isPrimary: boolean): StoreLocation {
  return {
    id: `loc-${Math.random().toString(36).slice(2, 8)}`,
    nameVi: "",
    nameEn: "",
    isPrimary,
    isActive: true,
    provinceCode: "",
    provinceName: "",
    wardCode: null,
    wardName: "",
    streetVi: "",
    streetEn: "",
    hotline: "",
    workingHoursVi: "",
    workingHoursEn: "",
    googleMapsUrl: "",
  };
}

/** Dialog Cấu hình địa chỉ, liên hệ & mạng xã hội */
export function ContactShowroomDialog({
  open,
  onOpenChange,
  value,
  social,
  provinces,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteBrandSettings;
  social: SiteSocialSettings;
  provinces: SiteProvinceOption[];
  saving: boolean;
  onSave: (patch: {
    brand: Pick<
      SiteBrandSettings,
      | "hotline"
      | "supportEmail"
      | "taxCode"
      | "locations"
      | "addressVi"
      | "addressEn"
      | "workingHoursVi"
      | "workingHoursEn"
      | "googleMapsUrl"
    >;
    social: Pick<
      SiteSocialSettings,
      "facebookUrl" | "instagramUrl" | "tiktokUrl" | "youtubeUrl" | "zaloUrl" | "messengerUrl"
    >;
  }) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");

  const makeInitial = () => ({
    brand: {
      hotline: value.hotline,
      supportEmail: value.supportEmail,
      taxCode: value.taxCode,
      locations: value.locations.map((item) => ({ ...item })),
      addressVi: value.addressVi,
      addressEn: value.addressEn,
      workingHoursVi: value.workingHoursVi,
      workingHoursEn: value.workingHoursEn,
      googleMapsUrl: value.googleMapsUrl,
    },
    social: {
      facebookUrl: social.facebookUrl,
      instagramUrl: social.instagramUrl,
      tiktokUrl: social.tiktokUrl,
      youtubeUrl: social.youtubeUrl,
      zaloUrl: social.zaloUrl,
      messengerUrl: social.messengerUrl,
    },
  });

  const [prevOpen, setPrevOpen] = useState(open);
  const [draft, setDraft] = useState(makeInitial);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(
    () => value.locations.find((item) => item.isPrimary)?.id ?? value.locations[0]?.id ?? ""
  );
  const [locationDialog, setLocationDialog] = useState<{ mode: "create" | "edit"; location: StoreLocation } | null>(
    null
  );
  const [selectedSocialKey, setSelectedSocialKey] = useState<SocialChannelKey | "">("");
  const [socialUrlDraft, setSocialUrlDraft] = useState("");
  const [visibleSocialKeys, setVisibleSocialKeys] = useState<SocialChannelKey[]>(() =>
    SOCIAL_CHANNELS.filter((ch) => Boolean(social[ch.key].trim())).map((ch) => ch.key)
  );

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      const next = makeInitial();
      setDraft(next);
      setSelectedLocationId(
        next.brand.locations.find((item) => item.isPrimary)?.id ?? next.brand.locations[0]?.id ?? ""
      );
      setLocationDialog(null);
      setSelectedSocialKey("");
      setSocialUrlDraft("");
      setVisibleSocialKeys(SOCIAL_CHANNELS.filter((ch) => Boolean(next.social[ch.key].trim())).map((ch) => ch.key));
    }
  }

  const initialSnapshot = makeInitial();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialSnapshot);
  const closeGuard = useDialogCloseGuard({
    dirty,
    blocked: saving || Boolean(locationDialog),
    onClose: () => onOpenChange(false),
  });

  const locations = draft.brand.locations;
  const selectedLocation =
    locations.find((item) => item.id === selectedLocationId) ??
    locations.find((item) => item.isPrimary) ??
    locations[0] ??
    null;

  /** Đồng bộ danh sách cơ sở cùng các trường tóm tắt của cơ sở chính */
  const commitLocations = (nextLocations: StoreLocation[]) => {
    const primary = nextLocations.find((item) => item.isPrimary) ?? nextLocations[0];
    setDraft((prev) => ({
      ...prev,
      brand: {
        ...prev.brand,
        locations: nextLocations,
        ...(primary
          ? {
              addressVi: formatLocationAddress(primary, "vi"),
              addressEn: formatLocationAddress(primary, "en"),
              workingHoursVi: primary.workingHoursVi,
              workingHoursEn: primary.workingHoursEn,
              googleMapsUrl: primary.googleMapsUrl,
            }
          : {
              addressVi: "",
              addressEn: "",
              workingHoursVi: "",
              workingHoursEn: "",
              googleMapsUrl: "",
            }),
      },
    }));
  };

  const openAddLocation = () => {
    setLocationDialog({
      mode: "create",
      location: createEmptyLocation(locations.length === 0),
    });
  };

  const handleSaveLocation = (savedLocation: StoreLocation) => {
    if (locationDialog?.mode === "create") {
      commitLocations([...locations, savedLocation]);
      setSelectedLocationId(savedLocation.id);
    } else {
      commitLocations(locations.map((item) => (item.id === savedLocation.id ? savedLocation : item)));
      setSelectedLocationId(savedLocation.id);
    }
  };

  const availableSocialChannels = SOCIAL_CHANNELS.filter((ch) => !visibleSocialKeys.includes(ch.key));
  const activeChannelMeta = availableSocialChannels.find((ch) => ch.key === selectedSocialKey) ?? null;

  const handleAddSocialChannel = () => {
    if (!selectedSocialKey) return;
    const trimmed = socialUrlDraft.trim();
    setVisibleSocialKeys((prev) => (prev.includes(selectedSocialKey) ? prev : [...prev, selectedSocialKey]));
    setDraft((prev) => ({
      ...prev,
      social: { ...prev.social, [selectedSocialKey]: trimmed },
    }));
    setSelectedSocialKey("");
    setSocialUrlDraft("");
  };

  const handleRemoveSocialChannel = (key: SocialChannelKey) => {
    setVisibleSocialKeys((prev) => prev.filter((item) => item !== key));
    setDraft((prev) => ({
      ...prev,
      social: { ...prev.social, [key]: "" },
    }));
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
        title={t("brand.contactTitle")}
        description={t("brand.contactDescription")}
        size="2xl"
        footer={
          <DialogSaveFooter
            dirty={dirty}
            saving={saving}
            onDiscard={() => {
              setDraft(initialSnapshot);
              setSelectedLocationId(
                initialSnapshot.brand.locations.find((item) => item.isPrimary)?.id ??
                  initialSnapshot.brand.locations[0]?.id ??
                  ""
              );
              setSelectedSocialKey("");
              setSocialUrlDraft("");
              setVisibleSocialKeys(
                SOCIAL_CHANNELS.filter((ch) => Boolean(initialSnapshot.social[ch.key].trim())).map((ch) => ch.key)
              );
            }}
            onSave={handleSave}
          />
        }
      >
        <div className="space-y-5">
          {/* Thông tin liên hệ chung & Cơ sở cửa hàng — 2 ô / hàng */}
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              label={t("brand.hotline")}
              value={draft.brand.hotline}
              onValueChange={(hotline) => setDraft((prev) => ({ ...prev, brand: { ...prev.brand, hotline } }))}
              placeholder={t("brand.placeholder.hotline")}
              maxLength={40}
            />
            <AdminTextField
              label={t("brand.supportEmail")}
              type="email"
              value={draft.brand.supportEmail}
              onValueChange={(supportEmail) =>
                setDraft((prev) => ({ ...prev, brand: { ...prev.brand, supportEmail } }))
              }
              placeholder={t("brand.placeholder.supportEmail")}
              maxLength={120}
            />
            <AdminTextField
              label={t("brand.taxCode")}
              hint={t("brand.taxCodeHint")}
              value={draft.brand.taxCode}
              onValueChange={(taxCode) => setDraft((prev) => ({ ...prev, brand: { ...prev.brand, taxCode } }))}
              placeholder={t("brand.placeholder.taxCode")}
              maxLength={40}
            />

            <AdminField label={t("brand.locations.title")} hint={t("brand.locations.description")}>
              {locations.length === 0 ? (
                <button
                  type="button"
                  onClick={openAddLocation}
                  className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-10 w-full justify-center")}
                >
                  <Plus size={15} aria-hidden /> {t("brand.locations.add")}
                </button>
              ) : (
                <AdminFilterSelect
                  value={selectedLocation?.id ?? ""}
                  onChange={setSelectedLocationId}
                  placeholder={t("brand.locations.selectPlaceholder")}
                  keepOpen={Boolean(locationDialog)}
                  options={locations.map((item) => {
                    const name = (item.nameVi || item.nameEn).trim() || t("brand.locations.unnamed");
                    return {
                      value: item.id,
                      text: name,
                      label: (
                        <span className="flex items-center gap-2">
                          <span className="truncate">{name}</span>
                          {item.isPrimary && (
                            <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                              {t("brand.locations.primaryBadge")}
                            </span>
                          )}
                        </span>
                      ),
                    };
                  })}
                  footerAction={{
                    label: t("brand.locations.add"),
                    icon: Plus,
                    onSelect: openAddLocation,
                  }}
                  className="h-10 w-full"
                />
              )}
            </AdminField>
          </div>

          {/* Tóm tắt & thao tác nhanh cho cơ sở đang chọn */}
          {selectedLocation && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]/70 px-3.5 py-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#18181B]">
                  <MapPin size={15} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-[#09090B]">
                      {(selectedLocation.nameVi || selectedLocation.nameEn).trim() || t("brand.locations.unnamed")}
                    </span>
                    {selectedLocation.isPrimary ? (
                      <span className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 text-2xs font-medium text-[#18181B]">
                        {t("brand.locations.primaryBadge")}
                      </span>
                    ) : !selectedLocation.isActive ? (
                      <AdminStatusText tone="neutral">{t("brand.locations.inactiveBadge")}</AdminStatusText>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#71717A]">
                    {[
                      formatLocationAddress(selectedLocation, "vi") || t("brand.locations.addressEmpty"),
                      selectedLocation.workingHoursVi,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {!selectedLocation.isPrimary && (
                  <button
                    type="button"
                    onClick={() =>
                      commitLocations(
                        locations.map((item) => ({
                          ...item,
                          isPrimary: item.id === selectedLocation.id,
                          isActive: item.id === selectedLocation.id ? true : item.isActive,
                        }))
                      )
                    }
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-[#52525B] hover:bg-white hover:text-[#09090B]"
                  >
                    <Star size={12} aria-hidden />
                    <span className="hidden sm:inline">{t("brand.locations.setPrimary")}</span>
                  </button>
                )}

                {selectedLocation.isPrimary ? (
                  <AdminTooltip content={t("brand.locations.primaryAlwaysActive")}>
                    <span className="inline-flex px-1">
                      <AdminCheckbox
                        checked
                        disabled
                        onChange={() => undefined}
                        label={t("brand.locations.activeLabel")}
                      />
                    </span>
                  </AdminTooltip>
                ) : (
                  <AdminCheckbox
                    checked={selectedLocation.isActive}
                    onChange={(isActive) =>
                      commitLocations(
                        locations.map((item) => (item.id === selectedLocation.id ? { ...item, isActive } : item))
                      )
                    }
                    label={t("brand.locations.activeLabel")}
                  />
                )}

                <AdminTooltip content={t("brand.locations.edit")}>
                  <button
                    type="button"
                    onClick={() => setLocationDialog({ mode: "edit", location: selectedLocation })}
                    aria-label={t("brand.locations.edit")}
                    className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                  >
                    <Pencil size={14} />
                  </button>
                </AdminTooltip>

                <AdminTooltip content={t("brand.locations.remove")}>
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = locations.filter((item) => item.id !== selectedLocation.id);
                      if (remaining.length > 0 && !remaining.some((item) => item.isPrimary)) {
                        remaining[0] = { ...remaining[0]!, isPrimary: true, isActive: true };
                      }
                      commitLocations(remaining);
                      setSelectedLocationId(remaining[0]?.id ?? "");
                    }}
                    aria-label={t("brand.locations.remove")}
                    className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7 hover:text-rose-600")}
                  >
                    <Trash2 size={14} />
                  </button>
                </AdminTooltip>
              </div>
            </div>
          )}

          {/* Mạng xã hội & kênh tư vấn */}
          <div className="space-y-3 border-t border-dashed border-[#E4E4E7] pt-4">
            <div>
              <h3 className="text-body font-semibold text-[#09090B]">{t("social.title")}</h3>
              <p className="mt-0.5 text-xs text-[#71717A]">{t("social.description")}</p>
            </div>

            {availableSocialChannels.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
                <AdminFilterSelect<SocialChannelKey | "">
                  value={selectedSocialKey}
                  onChange={setSelectedSocialKey}
                  placeholder={t("social.placeholder.selectChannel")}
                  options={availableSocialChannels.map((ch) => ({
                    value: ch.key,
                    label: ch.label,
                  }))}
                  className="h-10 w-full"
                />
                <AdminTextField
                  value={socialUrlDraft}
                  onValueChange={setSocialUrlDraft}
                  placeholder={t(activeChannelMeta ? activeChannelMeta.placeholderKey : "social.placeholder.url")}
                  maxLength={500}
                />
                <button
                  type="button"
                  disabled={!selectedSocialKey}
                  onClick={handleAddSocialChannel}
                  className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-10 justify-center px-3.5")}
                >
                  <Plus size={15} aria-hidden /> {t("social.placeholder.add")}
                </button>
              </div>
            )}

            {visibleSocialKeys.length > 0 ? (
              <ul className="space-y-2">
                {visibleSocialKeys.map((key) => {
                  const meta = SOCIAL_CHANNELS.find((ch) => ch.key === key);
                  if (!meta) return null;
                  return (
                    <li
                      key={key}
                      className="grid items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]"
                    >
                      <span className="truncate text-sm font-medium text-[#3F3F46]">{meta.label}</span>
                      <AdminTextField
                        value={draft.social[key]}
                        onValueChange={(nextUrl) =>
                          setDraft((prev) => ({ ...prev, social: { ...prev.social, [key]: nextUrl } }))
                        }
                        placeholder={t(meta.placeholderKey)}
                        maxLength={500}
                      />
                      <AdminTooltip content={t("social.placeholder.remove")}>
                        <button
                          type="button"
                          onClick={() => handleRemoveSocialChannel(key)}
                          aria-label={t("social.placeholder.remove")}
                          className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-9 hover:text-rose-600")}
                        >
                          <Trash2 size={14} />
                        </button>
                      </AdminTooltip>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-[#71717A]">{t("social.placeholder.empty")}</p>
            )}
          </div>
        </div>
      </AdminDialog>

      {locationDialog && (
        <LocationEditorDialog
          open
          mode={locationDialog.mode}
          initialLocation={locationDialog.location}
          provinces={provinces}
          onOpenChange={(next) => {
            if (!next) setLocationDialog(null);
          }}
          onSave={handleSaveLocation}
        />
      )}

      {closeGuard.confirmCloseDialog}
    </>
  );
}
