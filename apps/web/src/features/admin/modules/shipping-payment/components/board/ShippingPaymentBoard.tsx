"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { saveShippingPaymentSettings } from "../../actions/settings.actions";
import { Truck, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminPageHeader,
  AdminUnsavedChangesDialog,
} from "@/features/admin/core/ui";
import {
  type PartnerTokenUpdates,
  type ShippingPartnerCode,
  type ShippingPaymentData,
  type ShippingPaymentSettings,
} from "../../types/shippingPayment.types";
import { settingsIssues, type SettingsIssue } from "../../utils/shippingRules";
import { PaymentTab } from "../payment/PaymentTab";
import { ShippingTab } from "../shipping/ShippingTab";
import { ShippingPaymentPreview, type ConfigurationSection } from "./ShippingPaymentPreview";

type SaveTarget = "domestic" | "international" | "dialog";

export function ShippingPaymentBoard({ data }: { data: ShippingPaymentData }) {
  const t = useTranslations("AdminPage.shippingPayment");
  const tPage = useTranslations("AdminPage.pages.shippingPayment");
  const locale = useLocale() as Locale;
  const notify = useNotify();
  const [saved, setSaved] = useState(data.settings);
  /** Bản nháp riêng cho phần Tài khoản ngân hàng & Thanh toán quốc tế ở trang chính */
  const [bankDraft, setBankDraft] = useState(data.settings.bank);
  /** Bản nháp riêng cho dialog đang mở — chỉ áp dụng khi bấm Lưu thay đổi */
  const [dialogDraft, setDialogDraft] = useState<ShippingPaymentSettings | null>(null);
  /** Token đối tác mới nhập hoặc đánh dấu xóa trong dialog (gửi 1 chiều lên server) */
  const [tokenDraft, setTokenDraft] = useState<PartnerTokenUpdates>({});
  const [version, setVersion] = useState(data.version);
  const [section, setSection] = useState<ConfigurationSection | null>(null);

  const pageSettings: ShippingPaymentSettings = { ...saved, bank: bankDraft };
  const domesticSnapshot: ShippingPaymentSettings = {
    ...saved,
    bank: { ...bankDraft, international: saved.bank.international },
  };
  const internationalSnapshot: ShippingPaymentSettings = {
    ...saved,
    bank: { ...saved.bank, international: bankDraft.international },
  };
  const updateBankSettings = (change: (current: ShippingPaymentSettings) => ShippingPaymentSettings) =>
    setBankDraft((currentBank) => change({ ...saved, bank: currentBank }).bank);
  const updateDialogSettings = (change: (current: ShippingPaymentSettings) => ShippingPaymentSettings) =>
    setDialogDraft((current) => (current ? change(current) : current));
  const updatePartnerToken = (code: ShippingPartnerCode, value: string | null | undefined) => {
    setTokenDraft((current) => {
      const next = { ...current };
      if (value === undefined) delete next[code];
      else next[code] = value;
      return next;
    });
  };

  const domesticDirty =
    bankDraft.bankBin !== saved.bank.bankBin ||
    bankDraft.bankName !== saved.bank.bankName ||
    bankDraft.accountNumber !== saved.bank.accountNumber ||
    bankDraft.accountName !== saved.bank.accountName ||
    bankDraft.branch !== saved.bank.branch;
  const internationalDirty = JSON.stringify(bankDraft.international) !== JSON.stringify(saved.bank.international);
  const hasTokenChanges = Object.keys(tokenDraft).length > 0;
  const dialogDirty = Boolean(dialogDraft && (JSON.stringify(dialogDraft) !== JSON.stringify(saved) || hasTokenChanges));
  const activeSnapshot = section && dialogDraft ? dialogDraft : pageSettings;
  const issues = settingsIssues(activeSnapshot);
  const blocking = issues.filter((issue) => issue.level === "block");
  const pageIssues = settingsIssues(pageSettings);
  const domesticBlocking = settingsIssues(domesticSnapshot).filter((issue) => issue.level === "block");
  const internationalBlocking = settingsIssues(internationalSnapshot).filter((issue) => issue.level === "block");

  const openSection = (next: ConfigurationSection) => {
    if (save.isPending) return;
    setDialogDraft(saved);
    setTokenDraft({});
    setSection(next);
  };

  const save = useMutation({
    mutationFn: ({
      snapshot,
      tokenUpdates,
    }: {
      snapshot: ShippingPaymentSettings;
      target: SaveTarget;
      tokenUpdates?: PartnerTokenUpdates;
    }) => saveShippingPaymentSettings({ settings: snapshot, version, tokenUpdates }),
    onSuccess: (result, { snapshot, target }) => {
      if (!result.success) return notify.error(result.error, "SHIPPING_PAYMENT_SAVE_FAILED");
      const syncedSnapshot: ShippingPaymentSettings = { ...snapshot, partners: result.data.partners };
      setSaved(syncedSnapshot);
      if (target === "domestic") {
        setBankDraft((current) => ({ ...syncedSnapshot.bank, international: current.international }));
      } else if (target === "international") {
        setBankDraft((current) => ({ ...current, international: syncedSnapshot.bank.international }));
      }
      setDialogDraft(null);
      setTokenDraft({});
      setVersion(result.data.version);
      setSection(null);
      notify.success(t("toast.saved"));
    },
    onError: () => notify.error("SHIPPING_PAYMENT_SAVE_FAILED"),
  });

  const closeDialog = () => {
    if (save.isPending) return;
    setDialogDraft(null);
    setTokenDraft({});
    setSection(null);
  };

  const issueText = (issue: SettingsIssue) => {
    if (issue.kind === "PARTNER_INCOMPLETE") {
      return t("issue.PARTNER_INCOMPLETE", { partner: t(`partners.name.${issue.partner}`) });
    }
    if (issue.kind === "INTL_ZONE_INVALID") {
      return t("issue.INTL_ZONE_INVALID", { zone: issue.zone });
    }
    return t(`issue.${issue.kind}`);
  };

  const showDomestic = locale === "vi" || pageSettings.domesticPaymentEnabled;
  const showInternational = locale !== "vi" || pageSettings.internationalPaymentEnabled;

  return (
    <>
      <AdminUnsavedChangesDialog isDirty={domesticDirty || internationalDirty} />
      <AdminPageHeader
        icon={Truck}
        eyebrow={t("eyebrow")}
        title={tPage("title")}
        description={tPage("description")}
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          {showDomestic && (
            <form
              noValidate
              className={`${ADMIN_CARD_CLASS} @container min-w-0 space-y-5 p-4 sm:p-5`}
              onSubmit={(event) => {
                event.preventDefault();
                if (!section && domesticDirty && !save.isPending && domesticBlocking.length === 0) {
                  save.mutate({ snapshot: domesticSnapshot, target: "domestic" });
                }
              }}
            >
              <fieldset disabled={save.isPending || section !== null} className="min-w-0">
                <PaymentTab section="bank" settings={pageSettings} data={data} update={updateBankSettings} />
              </fieldset>
              <div className="flex flex-wrap justify-end gap-2 border-t border-dashed border-[#E4E4E7] pt-4">
                {domesticDirty && (
                  <button
                    type="button"
                    onClick={() =>
                      setBankDraft((current) => ({ ...saved.bank, international: current.international }))
                    }
                    disabled={!!section || save.isPending}
                    className={ADMIN_SECONDARY_BUTTON_CLASS}
                  >
                    <Undo2 size={15} aria-hidden /> {t("configuration.undo")}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!!section || !domesticDirty || save.isPending || domesticBlocking.length > 0}
                  className={ADMIN_PRIMARY_BUTTON_CLASS}
                >
                  {t(save.isPending && save.variables?.target === "domestic" ? "configuration.saving" : "bar.save")}
                </button>
              </div>
            </form>
          )}

          {showInternational && (
            <form
              noValidate
              className={`${ADMIN_CARD_CLASS} @container min-w-0 space-y-5 p-4 sm:p-5`}
              onSubmit={(event) => {
                event.preventDefault();
                if (!section && internationalDirty && !save.isPending && internationalBlocking.length === 0) {
                  save.mutate({ snapshot: internationalSnapshot, target: "international" });
                }
              }}
            >
              <fieldset disabled={save.isPending || section !== null} className="min-w-0">
                <PaymentTab section="international" settings={pageSettings} data={data} update={updateBankSettings} />
              </fieldset>
              <div className="flex flex-wrap justify-end gap-2 border-t border-dashed border-[#E4E4E7] pt-4">
                {internationalDirty && (
                  <button
                    type="button"
                    onClick={() =>
                      setBankDraft((current) => ({ ...current, international: saved.bank.international }))
                    }
                    disabled={!!section || save.isPending}
                    className={ADMIN_SECONDARY_BUTTON_CLASS}
                  >
                    <Undo2 size={15} aria-hidden /> {t("configuration.undo")}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!!section || !internationalDirty || save.isPending || internationalBlocking.length > 0}
                  className={ADMIN_PRIMARY_BUTTON_CLASS}
                >
                  {t(save.isPending && save.variables?.target === "international" ? "configuration.saving" : "bar.save")}
                </button>
              </div>
            </form>
          )}

          <p className="px-1 text-xs text-[#71717A]">{t("policyScope")}</p>
        </div>
        <AdminRightRailSlot>
          <ShippingPaymentPreview
            savedSettings={saved}
            notices={pageIssues.map((issue) => ({
              tone: issue.level === "block" ? "warn" : "info",
              text: issueText(issue),
            }))}
            onConfigure={openSection}
          />
        </AdminRightRailSlot>
      </div>

      {section && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && closeDialog()}
          title={t(`configuration.${section}`)}
          description={t("configuration.draft")}
          size={section === "carriers" ? "3xl" : section === "methods" ? "2xl" : "lg"}
          bodyClassName="@container py-3"
          footer={
            <>
              {dialogDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDialogDraft(saved);
                    setTokenDraft({});
                  }}
                  disabled={save.isPending}
                  className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
                >
                  {t("configuration.undo")}
                </button>
              )}
              <button
                type="button"
                onClick={closeDialog}
                disabled={save.isPending}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={!dialogDirty || save.isPending || blocking.length > 0}
                onClick={() =>
                  dialogDraft &&
                  save.mutate({
                    snapshot: dialogDraft,
                    target: "dialog",
                    tokenUpdates: hasTokenChanges ? tokenDraft : undefined,
                  })
                }
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {t(save.isPending && save.variables?.target === "dialog" ? "configuration.saving" : "bar.save")}
              </button>
            </>
          }
        >
          <fieldset disabled={save.isPending} className="min-w-0">
            {section === "methods" && dialogDraft && (
              <PaymentTab section="methods" settings={dialogDraft} data={data} update={updateDialogSettings} />
            )}
            {(section === "carriers" || section === "pause" || section === "advanced") && dialogDraft && (
              <ShippingTab
                section={section}
                settings={dialogDraft}
                storeLocations={data.storeLocations}
                provinces={data.provinces}
                countries={data.countries}
                tokenDraft={tokenDraft}
                onTokenChange={updatePartnerToken}
                update={updateDialogSettings}
              />
            )}
          </fieldset>
        </AdminDialog>
      )}
    </>
  );
}
