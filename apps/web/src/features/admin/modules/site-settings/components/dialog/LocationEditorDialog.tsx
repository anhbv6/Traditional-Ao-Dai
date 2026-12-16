"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminSearchSelect,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { getSiteLocationWardsAction } from "../../actions/siteSettings.actions";
import { type SiteProvinceOption, type StoreLocation } from "../../types/siteSettings.types";

/** Danh sách mốc giờ cố định cấp module (07:00 → 22:00, bước 30 phút) để không tạo mới mỗi lần render */
const TIME_OPTIONS = Array.from({ length: 31 }, (_, index) => {
  const totalMinutes = 7 * 60 + index * 30;
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const m = String(totalMinutes % 60).padStart(2, "0");
  const slot = `${h}:${m}`;
  return { value: slot, label: slot };
});

/** Tách chuỗi khoảng giờ đã lưu (VD: "09:00 – 20:00" hoặc chỉ 1 mốc giờ) thành { openTime, closeTime } */
function parseTimeRange(raw: string): { openTime: string; closeTime: string } {
  const pair = raw.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
  if (pair) return { openTime: pair[1] ?? "", closeTime: pair[2] ?? "" };
  const single = raw.match(/(\d{2}:\d{2})/);
  if (single) return { openTime: single[1] ?? "", closeTime: "" };
  return { openTime: "", closeTime: "" };
}

function formatTimeRange(openTime: string, closeTime: string): string {
  if (!openTime && !closeTime) return "";
  if (openTime && closeTime) return `${openTime} – ${closeTime}`;
  return openTime || closeTime;
}

/**
 * Dialog thêm mới / chỉnh sửa thông tin 1 cơ sở / cửa hàng:
 * tên (VI/EN), hotline riêng, địa chỉ 3 bước (Tỉnh → Phường → Số nhà), khoảng giờ mở cửa và Google Maps.
 */
export function LocationEditorDialog({
  open,
  mode,
  initialLocation,
  provinces,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  mode: "create" | "edit";
  initialLocation: StoreLocation;
  provinces: SiteProvinceOption[];
  onOpenChange: (open: boolean) => void;
  onSave: (location: StoreLocation) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const [prevOpen, setPrevOpen] = useState(open);
  const [draft, setDraft] = useState<StoreLocation>(() => ({ ...initialLocation }));
  const [openTime, setOpenTime] = useState<string>(
    () => parseTimeRange(initialLocation.workingHoursVi || initialLocation.workingHoursEn).openTime
  );
  const [closeTime, setCloseTime] = useState<string>(
    () => parseTimeRange(initialLocation.workingHoursVi || initialLocation.workingHoursEn).closeTime
  );
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDraft({ ...initialLocation });
      const parsed = parseTimeRange(initialLocation.workingHoursVi || initialLocation.workingHoursEn);
      setOpenTime(parsed.openTime);
      setCloseTime(parsed.closeTime);
    }
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(initialLocation);
  const selectedProvince = useMemo(
    () => provinces.find((item) => item.code === draft.provinceCode) ?? null,
    [provinces, draft.provinceCode]
  );

  const wardsQuery = useQuery({
    queryKey: ["admin-site-location-wards", selectedProvince?.apiCode ?? 0],
    enabled: open && Boolean(selectedProvince?.apiCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      if (!selectedProvince) return [];
      const res = await getSiteLocationWardsAction({ apiCode: selectedProvince.apiCode });
      return res.success ? res.data : [];
    },
  });

  const provinceOptions = useMemo(
    () =>
      provinces.map((province) => ({
        value: province.code,
        label: province.name,
        sublabel: province.fullName !== province.name ? province.fullName : undefined,
        keywords: `${province.name} ${province.fullName} ${province.code}`,
      })),
    [provinces]
  );

  const wards = useMemo(() => wardsQuery.data ?? [], [wardsQuery.data]);
  const wardOptions = useMemo(
    () =>
      wards.map((ward) => ({
        value: String(ward.code),
        label: ward.name,
        keywords: `${ward.name} ${ward.divisionType}`,
      })),
    [wards]
  );

  const closeTimeOptions = useMemo(
    () => (openTime ? TIME_OPTIONS.filter((opt) => opt.value > openTime) : TIME_OPTIONS),
    [openTime]
  );

  const missingEn = !draft.nameEn.trim() || !draft.streetEn.trim();
  const languageSelector = {
    value: lang,
    languages: ADMIN_CONTENT_LANGS,
    label: t("langLabel"),
    onChange: setLang,
    missing: missingEn ? { languages: ["en"] as const, label: t("missingEn") } : undefined,
  };

  const handleOpenTimeChange = (nextOpen: string) => {
    const nextClose = closeTime && closeTime <= nextOpen ? "" : closeTime;
    setOpenTime(nextOpen);
    setCloseTime(nextClose);
    const formatted = formatTimeRange(nextOpen, nextClose);
    setDraft((prev) => ({ ...prev, workingHoursVi: formatted, workingHoursEn: formatted }));
  };

  const handleCloseTimeChange = (nextClose: string) => {
    setCloseTime(nextClose);
    const formatted = formatTimeRange(openTime, nextClose);
    setDraft((prev) => ({ ...prev, workingHoursVi: formatted, workingHoursEn: formatted }));
  };

  const handleDiscard = () => {
    setDraft({ ...initialLocation });
    const parsed = parseTimeRange(initialLocation.workingHoursVi || initialLocation.workingHoursEn);
    setOpenTime(parsed.openTime);
    setCloseTime(parsed.closeTime);
  };

  const canSubmit = Boolean(draft.nameVi.trim() && draft.provinceCode);

  const handleOpenChange = (next: boolean) => {
    if (next) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleApply = () => {
    if (!canSubmit) return;
    onSave(draft);
    onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={MapPin}
        title={t(mode === "create" ? "brand.locations.addTitle" : "brand.locations.editTitle")}
        description={t("brand.locations.description")}
        size="xl"
        footer={
          <>
            {dirty && (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("discard")}
              </button>
            )}
            <button
              type="button"
              disabled={!canSubmit || (mode === "edit" && !dirty)}
              onClick={handleApply}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {t("brand.locations.saveLocation")}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminTextField
              autoFocus
              clearable
              required={lang === "vi"}
              label={t(lang === "vi" ? "brand.locations.nameVi" : "brand.locations.nameEn")}
              value={lang === "vi" ? draft.nameVi : draft.nameEn}
              onValueChange={(next) =>
                setDraft((prev) => (lang === "vi" ? { ...prev, nameVi: next } : { ...prev, nameEn: next }))
              }
              placeholder={t(
                lang === "vi" ? "brand.locations.namePlaceholderVi" : "brand.locations.namePlaceholderEn"
              )}
              maxLength={120}
              languageSelector={languageSelector}
            />
            <AdminTextField
              label={t("brand.locations.branchHotline")}
              value={draft.hotline}
              onValueChange={(hotline) => setDraft((prev) => ({ ...prev, hotline }))}
              placeholder={t("brand.locations.branchHotlinePlaceholder")}
              maxLength={40}
            />
          </div>

          {/* Địa chỉ theo 2 cấp hành chính mới */}
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField required label={t("brand.locations.province")}>
              <AdminSearchSelect
                value={draft.provinceCode}
                onChange={(provinceCode) => {
                  const found = provinces.find((item) => item.code === provinceCode);
                  setDraft((prev) => ({
                    ...prev,
                    provinceCode,
                    provinceName: found?.name ?? "",
                    wardCode: null,
                    wardName: "",
                  }));
                }}
                placeholder={t("brand.locations.provincePlaceholder")}
                searchPlaceholder={t("brand.locations.provinceSearch")}
                emptyText={t("brand.locations.noMatch")}
                options={provinceOptions}
                className="h-10 w-full"
              />
            </AdminField>

            <AdminField label={t("brand.locations.ward")}>
              <AdminSearchSelect
                value={draft.wardCode ? String(draft.wardCode) : ""}
                clearable
                loading={wardsQuery.isLoading}
                disabled={!selectedProvince || wardsQuery.isLoading}
                onChange={(rawCode) => {
                  if (!rawCode) {
                    setDraft((prev) => ({ ...prev, wardCode: null, wardName: "" }));
                    return;
                  }
                  const wardCode = Number(rawCode);
                  const found = wards.find((item) => item.code === wardCode);
                  setDraft((prev) => ({ ...prev, wardCode, wardName: found?.name ?? "" }));
                }}
                placeholder={
                  wardsQuery.isLoading
                    ? t("brand.locations.wardLoading")
                    : !selectedProvince
                      ? t("brand.locations.wardSelectProvinceFirst")
                      : t("brand.locations.wardPlaceholder")
                }
                searchPlaceholder={t("brand.locations.wardSearch")}
                emptyText={t("brand.locations.noMatch")}
                options={wardOptions}
                className="h-10 w-full"
              />
            </AdminField>
          </div>

          <AdminTextField
            clearable
            label={t(lang === "vi" ? "brand.locations.streetVi" : "brand.locations.streetEn")}
            value={lang === "vi" ? draft.streetVi : draft.streetEn}
            onValueChange={(next) =>
              setDraft((prev) => (lang === "vi" ? { ...prev, streetVi: next } : { ...prev, streetEn: next }))
            }
            placeholder={t(
              lang === "vi" ? "brand.locations.streetPlaceholderVi" : "brand.locations.streetPlaceholderEn"
            )}
            maxLength={200}
            languageSelector={languageSelector}
          />

          {/* Chọn khoảng giờ mở cửa & liên kết Google Maps */}
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField label={t("brand.locations.openTime")}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <AdminFilterSelect
                  value={openTime}
                  onChange={handleOpenTimeChange}
                  options={TIME_OPTIONS}
                  placeholder={t("brand.locations.timePlaceholder")}
                  maxVisibleOptions={6}
                  className="h-10 w-full"
                />
                <span className="text-xs text-[#71717A]" aria-hidden>
                  →
                </span>
                <AdminFilterSelect
                  value={closeTime}
                  onChange={handleCloseTimeChange}
                  options={closeTimeOptions}
                  placeholder={t("brand.locations.timePlaceholder")}
                  maxVisibleOptions={6}
                  className="h-10 w-full"
                />
              </div>
            </AdminField>

            <AdminTextField
              label={t("brand.googleMapsUrl")}
              hint={t("brand.googleMapsHint")}
              value={draft.googleMapsUrl}
              onValueChange={(googleMapsUrl) => setDraft((prev) => ({ ...prev, googleMapsUrl }))}
              placeholder={t("brand.placeholder.googleMapsUrl")}
              maxLength={500}
            />
          </div>
        </div>
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={handleDiscard}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}
