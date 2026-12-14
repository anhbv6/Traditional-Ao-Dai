"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { saveShippingPaymentSettings } from "../../actions/settings.actions";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { TAILORING_STATUSES } from "@repo/shared/orders";
import { useNotify } from "@/hooks/useNotify";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_CARD_CLASS,
  AdminDialog,
  AdminInfoTip,
  AdminPageHeader,
  AdminSwitch,
} from "@/features/admin/core/ui";
import { type ShippingPaymentData, type ShippingPaymentSettings } from "../../types/shippingPayment.types";
import { settingsIssues, type SettingsIssue } from "../../utils/shippingRules";
import { PaymentTab } from "../payment/PaymentTab";
import { ShippingTab } from "../shipping/ShippingTab";
import { OrderSimulator } from "../simulator/OrderSimulator";
import { ShippingPaymentPreview, type ConfigurationSection } from "./ShippingPaymentPreview";

const TAILORING_STAGES = TAILORING_STATUSES.filter((stage) => stage !== "NOT_APPLICABLE");

export function ShippingPaymentBoard({ data }: { data: ShippingPaymentData }) {
  const t = useTranslations("AdminPage.shippingPayment");
  const tPage = useTranslations("AdminPage.pages.shippingPayment");
  const tTailoring = useTranslations("AdminPage.tailoring.stage");
  const notify = useNotify();
  const [saved, setSaved] = useState(data.settings);
  /** Bản nháp riêng cho phần Tài khoản ngân hàng ở trang chính */
  const [bankDraft, setBankDraft] = useState(data.settings.bank);
  /** Bản nháp riêng cho dialog đang mở — chỉ áp dụng khi bấm Lưu thay đổi */
  const [dialogDraft, setDialogDraft] = useState<ShippingPaymentSettings | null>(null);
  const [version, setVersion] = useState(data.version);
  const [section, setSection] = useState<ConfigurationSection | null>(null);

  const pageSettings: ShippingPaymentSettings = { ...saved, bank: bankDraft };
  const updateBankSettings = (change: (current: ShippingPaymentSettings) => ShippingPaymentSettings) =>
    setBankDraft((currentBank) => change({ ...saved, bank: currentBank }).bank);
  const updateDialogSettings = (change: (current: ShippingPaymentSettings) => ShippingPaymentSettings) =>
    setDialogDraft((current) => (current ? change(current) : current));

  const readOnlyDialog = section === "simulator" || section === "tailoring";
  const pageDirty = JSON.stringify(bankDraft) !== JSON.stringify(saved.bank);
  const dialogDirty = Boolean(dialogDraft && JSON.stringify(dialogDraft) !== JSON.stringify(saved));
  const activeSnapshot = section && dialogDraft ? dialogDraft : pageSettings;
  const issues = settingsIssues(activeSnapshot, data.provinces);
  const blocking = issues.filter((issue) => issue.level === "block");
  const pageIssues = settingsIssues(pageSettings, data.provinces);
  const pageBlocking = pageIssues.filter((issue) => issue.level === "block");

  const openSection = (next: ConfigurationSection) => {
    if (save.isPending) return;
    setDialogDraft(saved);
    setSection(next);
  };

  const save = useMutation({
    mutationFn: ({ snapshot }: { snapshot: ShippingPaymentSettings; fromDialog: boolean }) => saveShippingPaymentSettings({ settings: snapshot, version }),
    onSuccess: (result, { snapshot, fromDialog }) => {
      if (!result.success) return notify.error(result.error, "SHIPPING_PAYMENT_SAVE_FAILED");
      setSaved(snapshot);
      if (!fromDialog) setBankDraft(snapshot.bank);
      setDialogDraft(null);
      setVersion(result.version);
      setSection(null);
      notify.success(t("toast.saved"));
    },
    onError: () => notify.error("SHIPPING_PAYMENT_SAVE_FAILED"),
  });

  const closeDialog = () => {
    if (save.isPending) return;
    setDialogDraft(null);
    setSection(null);
  };

  const issueText = (issue: SettingsIssue) => {
    switch (issue.kind) {
      case "UNASSIGNED":
        return t("issue.UNASSIGNED", { count: issue.provinces.length, names: issue.provinces.map((province) => province.name).join(", ") });
      case "DUPLICATE":
        return t("issue.DUPLICATE", { province: issue.province.name, zones: issue.zones.join(", ") });
      case "ZONE_EMPTY":
      case "ETA_INVALID":
        return t(`issue.${issue.kind}`, { zone: issue.zone.name });
      case "ZONE_CARRIER_OFF":
        return t("issue.ZONE_CARRIER_OFF", { zone: issue.zone.name, carrier: issue.carrier });
      default:
        return t(`issue.${issue.kind}`);
    }
  };

  return (
    <>
      <AdminPageHeader
        icon={Truck}
        eyebrow={t("eyebrow")}
        title={tPage("title")}
        description={tPage("description")}
      />

      <div className="space-y-5">
        <form
          noValidate
          className={`${ADMIN_CARD_CLASS} @container min-w-0 space-y-5 p-4 sm:p-5`}
          onSubmit={(event) => {
            event.preventDefault();
            if (!section && pageDirty && !save.isPending && pageBlocking.length === 0) {
              save.mutate({ snapshot: pageSettings, fromDialog: false });
            }
          }}
        >
          <header>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("configuration.bank")}</h2>
            <p className="mt-1 text-xs text-[#71717A]">{t("configuration.bankDescription")}</p>
          </header>
          <fieldset disabled={save.isPending || section !== null} className="min-w-0">
            <PaymentTab section="bank" settings={pageSettings} data={data} update={updateBankSettings} />
          </fieldset>
          <p className="text-xs text-[#71717A]">{t("policyScope")}</p>
          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E4E4E7] pt-4">
            {pageDirty && (
              <button type="button" onClick={() => setBankDraft(saved.bank)} disabled={!!section || save.isPending} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("configuration.undo")}
              </button>
            )}
            <button type="submit" disabled={!!section || !pageDirty || save.isPending || pageBlocking.length > 0} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {t(save.isPending && !section ? "configuration.saving" : "bar.save")}
            </button>
          </div>
        </form>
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
          description={t(section === "tailoring" ? "configuration.tailoringDescription" : section === "simulator" ? "policyScope" : "configuration.draft")}
          size={section === "advanced" || section === "zones" || section === "simulator" ? "3xl" : "2xl"}
          bodyClassName="@container py-3"
          footer={
            readOnlyDialog ? (
              <button type="button" onClick={closeDialog} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>{t("configuration.close")}</button>
            ) : <>
              {section === "methods" && (
                <div className="mr-auto flex items-center gap-2 text-sm">
                  <AdminSwitch checked={false} disabled onChange={() => undefined} label={t("reconcile.title")} />
                  <span>{t("reconcile.title")}</span>
                  <AdminInfoTip content={t("reconcile.webhookHint")} />
                </div>
              )}
              {dialogDirty && (
                <button
                  type="button"
                  onClick={() => setDialogDraft(saved)}
                  disabled={save.isPending}
                  className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
                >
                  {t("configuration.undo")}
                </button>
              )}
              <button type="button" onClick={closeDialog} disabled={save.isPending} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={!dialogDirty || save.isPending || blocking.length > 0}
                onClick={() => dialogDraft && save.mutate({ snapshot: dialogDraft, fromDialog: true })}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {t(save.isPending ? "configuration.saving" : "bar.save")}
              </button>
            </>
          }
        >
          <fieldset disabled={save.isPending} className="min-w-0">
            {section === "methods" && dialogDraft && (
              <PaymentTab section="methods" settings={dialogDraft} data={data} update={updateDialogSettings} />
            )}
            {(section === "carriers" || section === "zones" || section === "advanced") && dialogDraft && (
              <ShippingTab section={section} settings={dialogDraft} provinces={data.provinces} countries={data.countries} update={updateDialogSettings} />
            )}
            {section === "simulator" && (
              <OrderSimulator settings={saved} provinces={data.provinces} countries={data.countries} now={data.now} />
            )}
            {section === "tailoring" && (
              <ol className="divide-y divide-[#E4E4E7]">
                {TAILORING_STAGES.map((stage, index) => (
                  <li key={stage} className="flex items-center gap-3 py-3 text-sm text-[#09090B]">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-[#E4E4E7] text-xs tabular-nums text-[#71717A]" aria-hidden>{index + 1}</span>
                    {tTailoring(stage)}
                  </li>
                ))}
              </ol>
            )}
          </fieldset>
        </AdminDialog>
      )}

    </>
  );
}
