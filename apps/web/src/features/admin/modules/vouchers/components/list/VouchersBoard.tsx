"use client";

import { useState } from "react";
import { Copy, MoreHorizontal, Pencil, Power, PowerOff, Ticket, Trash2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminDialog,
  AdminFilterSelect,
  AdminListPanel,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { useVoucherActions } from "../../hooks/useVoucherActions";
import { type AdminVoucher, type AdminVouchersData, type DiscountType } from "../../types/vouchers.types";
import { SHOP_TIME_ZONE, VOUCHER_STATES, voucherState, type VoucherState } from "../../utils/voucherRules";
import { UsageMeter, VoucherStateText, useOfferText } from "../shared/VoucherParts";

const DAY = 24 * 60 * 60 * 1000;
/** Còn bấy nhiêu ngày thì nhắc "sắp hết hạn" */
const ENDING_SOON_DAYS = 3;

type StateFilter = "ALL" | VoucherState;
type TypeFilter = "ALL" | DiscountType;
type ScopeFilter = "ALL" | "READY_ONLY" | "ALL_ORDERS";

/**
 * Màn danh sách coupon: chỉ hiển thị bảng danh sách ở vùng chính; trạng thái, kiểu giảm và phạm vi đơn
 * nằm gọn trong thanh lọc / cột phải của `AdminListPanel`. Soạn / sửa ở /admin/vouchers/new | [id].
 */
export function VouchersBoard({ data }: { data: AdminVouchersData }) {
  const t = useTranslations("AdminPage.vouchers");
  const tPage = useTranslations("AdminPage.pages.vouchers");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const router = useRouter();
  const offerText = useOfferText();
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<AdminVoucher | null>(null);
  const { toggle, duplicate, remove } = useVoucherActions(() => setDeleting(null));

  const keyword = search.trim().toLowerCase();
  const rows = data.vouchers.filter((voucher) => {
    if (stateFilter !== "ALL" && voucherState(voucher, data.now) !== stateFilter) return false;
    if (typeFilter !== "ALL" && voucher.discountType !== typeFilter) return false;
    if (scopeFilter === "READY_ONLY" && !voucher.excludeCustom) return false;
    if (scopeFilter === "ALL_ORDERS" && voucher.excludeCustom) return false;
    if (keyword && ![voucher.code, voucher.description ?? "", voucher.descriptionEn ?? ""].some((value) => value.toLowerCase().includes(keyword))) {
      return false;
    }
    return true;
  });
  const day = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "numeric", timeZone: SHOP_TIME_ZONE });

  const menuItems = (voucher: AdminVoucher): AppMenuEntry[] => [
    { key: "edit", label: t("menu.edit"), icon: Pencil, href: `/admin/vouchers/${voucher.id}` },
    { key: "duplicate", label: t("menu.duplicate"), icon: Copy, disabled: duplicate.isPending, onSelect: () => duplicate.mutate(voucher.id) },
    {
      key: "toggle",
      label: voucher.isActive ? t("menu.disable") : t("menu.enable"),
      icon: voucher.isActive ? PowerOff : Power,
      disabled: toggle.isPending,
      onSelect: () => toggle.mutate({ voucherId: voucher.id, isActive: !voucher.isActive }),
    },
    { type: "separator", key: "sep" },
    {
      key: "delete",
      label: t("menu.delete"),
      description: voucher.ordersCount > 0 ? t("menu.deleteBlocked") : undefined,
      icon: Trash2,
      tone: "danger",
      disabled: voucher.ordersCount > 0,
      onSelect: () => setDeleting(voucher),
    },
  ];

  const codeCell = (voucher: AdminVoucher) => {
    const localizedDesc = locale === "en" ? voucher.descriptionEn || voucher.description : voucher.description;
    return (
      <div className="min-w-0">
        <Link href={`/admin/vouchers/${voucher.id}`} className="font-mono text-sm font-semibold tracking-wide text-[#09090B] hover:underline">
          {voucher.code}
        </Link>
        {localizedDesc && <p className="mt-0.5 truncate text-xs text-[#71717A]">{localizedDesc}</p>}
      </div>
    );
  };

  const offerCell = (voucher: AdminVoucher) => {
    const offer = offerText(voucher);
    return (
      <div className="min-w-0">
        <p className="text-[#09090B]">
          {offer.headline}
          {offer.cap && <span className="text-[#71717A]"> · {offer.cap}</span>}
        </p>
        <p className="mt-0.5 text-xs text-[#71717A]">{offer.condition}</p>
      </div>
    );
  };

  const periodCell = (voucher: AdminVoucher) => {
    const state = voucherState(voucher, data.now);
    const daysLeft = Math.ceil((Date.parse(voucher.endDate) - Date.parse(data.now)) / DAY);
    const daysToStart = Math.ceil((Date.parse(voucher.startDate) - Date.parse(data.now)) / DAY);
    return (
      <div className="whitespace-nowrap">
        <p className="tabular-nums text-[#09090B]">
          {day(voucher.startDate)} → {day(voucher.endDate)}
        </p>
        <p className={cn("mt-0.5 text-xs", state === "RUNNING" && daysLeft <= ENDING_SOON_DAYS ? "text-amber-700" : "text-[#71717A]")}>
          {state === "RUNNING"
            ? t("period.left", { days: Math.max(daysLeft, 0) })
            : state === "SCHEDULED"
              ? t("period.startsIn", { days: Math.max(daysToStart, 0) })
              : t("period.ordersUsed", { count: voucher.ordersCount })}
        </p>
      </div>
    );
  };

  const columns: AdminTableColumn<AdminVoucher>[] = [
    { key: "code", header: t("column.code"), className: "w-52", cell: codeCell },
    { key: "offer", header: t("column.offer"), cell: offerCell },
    { key: "period", header: t("column.period"), className: "hidden w-44 @3xl:table-cell", cell: periodCell },
    { key: "usage", header: t("column.usage"), className: "hidden w-32 @4xl:table-cell", cell: (voucher) => <UsageMeter used={voucher.usedCount} limit={voucher.usageLimit} /> },
    { key: "state", header: t("column.state"), className: "hidden w-36 whitespace-nowrap @2xl:table-cell", cell: (voucher) => <VoucherStateText voucher={voucher} now={data.now} /> },
  ];

  return (
    <>
      <AdminListPanel
        icon={Ticket}
        title={tPage("title")}
        description={tPage("description")}
        search={{ value: search, onChange: setSearch, placeholder: t("searchPlaceholder") }}
        action={{ label: t("create"), onClick: () => router.push("/admin/vouchers/new") }}
        filters={
          <>
            <AdminFilterSelect
              label={t("filter.stateLabel")}
              value={stateFilter}
              onChange={(value) => setStateFilter(value as StateFilter)}
              options={[
                { value: "ALL", label: t("filter.all") },
                ...VOUCHER_STATES.map((state) => ({ value: state, label: t(`tab.${state}`) })),
              ]}
            />
            <AdminFilterSelect
              label={t("filter.typeLabel")}
              value={typeFilter}
              onChange={(value) => setTypeFilter(value as TypeFilter)}
              options={[
                { value: "ALL", label: t("filter.all") },
                { value: "PERCENTAGE", label: t("editor.type.PERCENTAGE") },
                { value: "FIXED_AMOUNT", label: t("editor.type.FIXED_AMOUNT") },
              ]}
            />
            <AdminFilterSelect
              label={t("filter.scopeLabel")}
              value={scopeFilter}
              onChange={(value) => setScopeFilter(value as ScopeFilter)}
              options={[
                { value: "ALL", label: t("filter.all") },
                { value: "ALL_ORDERS", label: t("filter.scopeAllOrders") },
                { value: "READY_ONLY", label: t("filter.scopeReadyOnly") },
              ]}
            />
          </>
        }
      />

      <AdminDataTable
        rows={rows}
        columns={columns}
        getRowId={(voucher) => voucher.id}
        rowActions={(voucher) => (
          <AppMenu
            tone="admin"
            width={232}
            align="end"
            sideOffset={4}
            items={menuItems(voucher)}
            trigger={
              <button type="button" aria-label={t("menu.label", { code: voucher.code })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                <MoreHorizontal size={18} />
              </button>
            }
          />
        )}
        actionsLabel={t("column.actions")}
        minWidth={480}
        empty={data.vouchers.length === 0 ? t("empty") : stateFilter !== "ALL" ? t(`emptyTab.${stateFilter}`) : t("emptyFiltered")}
        mobileRow={(voucher) => (
          <div className="space-y-2">
            {codeCell(voucher)}
            {offerCell(voucher)}
            <div className="flex items-start justify-between gap-3 text-xs">
              {periodCell(voucher)}
              <UsageMeter used={voucher.usedCount} limit={voucher.usageLimit} className="text-right" />
            </div>
          </div>
        )}
      />

      {deleting && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          icon={Trash2}
          tone="danger"
          title={t("deleteDialog.title", { code: deleting.code })}
          description={t("deleteDialog.description")}
          footer={
            <>
              <button type="button" onClick={() => setDeleting(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(deleting.id)} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
                {t("menu.delete")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("deleteDialog.body")}</p>
        </AdminDialog>
      )}
    </>
  );
}
