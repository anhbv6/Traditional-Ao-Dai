"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { saveShippingPaymentSettings } from "../../actions/settings.actions";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { TAILORING_STATUSES } from "@repo/shared/orders";
import { useNotify } from "@/hooks/useNotify";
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
  const [settings, setSettings] = useState(data.settings);
  const [version, setVersion] = useState(data.version);
  const [section, setSection] = useState<ConfigurationSection | null>(null);

  const update = (change: (current: ShippingPaymentSettings) => ShippingPaymentSettings) => setSettings((current) => change(current));
  const readOnlyDialog = section === "simulator" || section === "tailoring";
  const snapshot = section ? { ...settings, bank: saved.bank } : { ...saved, bank: settings.bank };
  const dirty = JSON.stringify(snapshot) !== JSON.stringify(saved);
  const issues = settingsIssues(snapshot, data.provinces);
  const blocking = issues.filter((issue) => issue.level === "block");

  const save = useMutation({
    mutationFn: ({ snapshot }: { snapshot: ShippingPaymentSettings; fromDialog: boolean }) => saveShippingPaymentSettings({ settings: snapshot, version }),
    onSuccess: (result, { snapshot, fromDialog }) => {
      if (!result.success) return notify.error(result.error, "SHIPPING_PAYMENT_SAVE_FAILED");
      setSaved(snapshot);
      setSettings((current) => fromDialog ? { ...snapshot, bank: current.bank } : snapshot);
      setVersion(result.version);
      setSection(null);
      notify.success(t("toast.saved"));
    },
    onError: () => notify.error("SHIPPING_PAYMENT_SAVE_FAILED"),
  });

  const closeDialog = () => {
    if (save.isPending) return;
    setSettings((current) => ({ ...saved, bank: current.bank }));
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

      <div className="@container">
        <div className="admin-split @4xl:admin-split-left">
          <form
            noValidate
            className={`${ADMIN_CARD_CLASS} @container min-w-0 space-y-5 p-4 sm:p-5`}
            onSubmit={(event) => {
              event.preventDefault();
              if (!section && dirty && !save.isPending && blocking.length === 0) save.mutate({ snapshot, fromDialog: false });
            }}
          >
            <header>
              <h2 className="text-lg font-semibold text-[#09090B]">{t("configuration.bank")}</h2>
              <p className="mt-1 text-xs text-[#71717A]">{t("configuration.bankDescription")}</p>
            </header>
            <fieldset disabled={save.isPending || section !== null} className="min-w-0">
              <PaymentTab section="bank" settings={settings} data={data} update={update} />
            </fieldset>
            <p className="text-xs text-[#71717A]">{t("policyScope")}</p>
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E4E4E7] pt-4">
              <button type="button" onClick={() => setSettings(saved)} disabled={!!section || !dirty || save.isPending} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("configuration.undo")}
              </button>
              <button type="submit" disabled={!!section || !dirty || save.isPending || blocking.length > 0} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
                {t(save.isPending && !section ? "configuration.saving" : "bar.save")}
              </button>
            </div>
          </form>
          <ShippingPaymentPreview
            savedSettings={saved}
            notices={issues.map((issue) => ({
              tone: issue.level === "block" ? "warn" : "info",
              text: issueText(issue),
            }))}
            onConfigure={(next) => { if (!save.isPending) setSection(next); }}
          />
        </div>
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
              <button
                type="button"
                onClick={() => setSettings((current) => ({ ...saved, bank: current.bank }))}
                disabled={!dirty || save.isPending}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("configuration.undo")}
              </button>
              <button type="button" onClick={closeDialog} disabled={save.isPending} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={!dirty || save.isPending || blocking.length > 0}
                onClick={() => save.mutate({ snapshot, fromDialog: true })}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {t(save.isPending ? "configuration.saving" : "bar.save")}
              </button>
            </>
          }
        >
          <fieldset disabled={save.isPending} className="min-w-0">
            {section === "methods" && <PaymentTab section="methods" settings={settings} data={data} update={update} />}
            {(section === "carriers" || section === "zones" || section === "advanced") && (
              <ShippingTab section={section} settings={settings} provinces={data.provinces} update={update} />
            )}
            {section === "simulator" && <OrderSimulator settings={saved} provinces={data.provinces} now={data.now} />}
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
