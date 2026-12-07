"use client";

import { useState } from "react";
import { Eye, Lock, LockOpen, MoreHorizontal, Phone, Receipt, Users } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminFilterSelect,
  AdminListPanel,
  AdminStatusText,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { useToggleCustomer } from "../../hooks/useToggleCustomer";
import { type AdminCustomerRow, type AdminCustomersData } from "../../types/customers.types";
import {
  CUSTOMER_SEGMENTS,
  CUSTOMER_SORTS,
  compareCustomers,
  customerSegments,
  type CustomerSegment,
  type CustomerSort,
} from "../../utils/customerSegments";
import { CustomerAvatar, LockCustomerDialog, VerifiedMark } from "../shared/CustomerParts";

type Kind = "ACCOUNT" | "GUEST";

/**
 * Màn khách hàng: dùng chung AdminListPanel, AdminTabs, AdminFilterSelect, AdminStatusText và AdminDataTable (kèm phân trang).
 * Tab khách có tài khoản / khách vãng lai (gom đơn không đăng nhập theo SĐT), lọc nhóm khách tự suy và sắp xếp.
 */
export function CustomersBoard({ data }: { data: AdminCustomersData }) {
  const t = useTranslations("AdminPage.customers");
  const tPage = useTranslations("AdminPage.pages.customers");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const [prevData, setPrevData] = useState(data);
  const [customers, setCustomers] = useState(data.customers);
  const [kind, setKind] = useState<Kind>("ACCOUNT");
  const [segment, setSegment] = useState<"ALL" | CustomerSegment>("ALL");
  const [sort, setSort] = useState<CustomerSort>("RECENT");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [locking, setLocking] = useState<AdminCustomerRow | null>(null);

  if (prevData !== data) {
    setPrevData(data);
    setCustomers(data.customers);
  }

  const toggle = useToggleCustomer((patch) => {
    setCustomers((prev) => prev.map((customer) => (customer.id === patch.id ? { ...customer, status: patch.status } : customer)));
    setLocking(null);
  });

  const keyword = search.trim().toLowerCase();
  const digits = keyword.replace(/\D/g, "");
  const ofKind = (value: Kind) => customers.filter((customer) => customer.kind === value);
  const rows = ofKind(kind)
    .filter(
      (customer) =>
        !keyword ||
        [customer.name, customer.email ?? ""].some((value) => value.toLowerCase().includes(keyword)) ||
        (digits.length >= 3 && (customer.phone ?? "").replace(/\D/g, "").includes(digits))
    )
    .filter((customer) => segment === "ALL" || customerSegments(customer, data.now).includes(segment))
    .sort(compareCustomers(sort));

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const vnd = (amount: number) => formatVnd(amount, locale);
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(data.now));
  const detailHref = (customer: AdminCustomerRow) =>
    customer.kind === "ACCOUNT" ? `/admin/customers/${customer.id}` : customer.lastOrderId ? `/admin/orders/${customer.lastOrderId}` : null;

  const menuItems = (customer: AdminCustomerRow): AppMenuEntry[] => {
    const href = detailHref(customer);
    return [
      ...(href
        ? [{ key: "view", label: customer.kind === "ACCOUNT" ? t("menu.view") : t("menu.lastOrder"), icon: customer.kind === "ACCOUNT" ? Eye : Receipt, href }]
        : []),
      ...(customer.phone
        ? [{ key: "call", label: t("menu.call"), icon: Phone, onSelect: () => window.open(`tel:${customer.phone}`, "_self") }]
        : []),
      ...(customer.kind === "ACCOUNT" && data.canToggleActive
        ? [
            { type: "separator" as const, key: "sep" },
            {
              key: "lock",
              label: customer.status === "LOCKED" ? t("menu.unlock") : t("menu.lock"),
              icon: customer.status === "LOCKED" ? LockOpen : Lock,
              tone: customer.status === "LOCKED" ? ("default" as const) : ("danger" as const),
              onSelect: () => setLocking(customer),
            },
          ]
        : []),
    ];
  };

  const customerCell = (customer: AdminCustomerRow) => {
    const href = detailHref(customer);
    const hasContact = Boolean(customer.phone || customer.email);
    return (
      <div className="flex min-w-0 items-center gap-3">
        <CustomerAvatar name={customer.name} src={customer.avatarUrl} muted={customer.status === "LOCKED"} />
        <div className="min-w-0 flex-1">
          {href && customer.kind === "ACCOUNT" ? (
            <Link href={href} className="block truncate font-medium text-[#09090B] hover:underline">
              {customer.name}
            </Link>
          ) : (
            <p className="truncate font-medium text-[#09090B]">{customer.name}</p>
          )}
          {hasContact && (
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-[#71717A]">
              {customer.phone && (
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-2xs">
                  {customer.phone}
                  <VerifiedMark verified={customer.phoneVerified} />
                </span>
              )}
              {customer.phone && customer.email && <span aria-hidden>·</span>}
              {customer.email && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <span className="truncate">{customer.email}</span>
                  <VerifiedMark verified={customer.emailVerified} />
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    );
  };

  const ordersCell = (customer: AdminCustomerRow) => (
    <div className="whitespace-nowrap">
      <p className={cn("text-sm tabular-nums", customer.ordersCount === 0 ? "text-[#A1A1AA]" : "text-[#09090B]")}>
        {t("orders", { count: customer.ordersCount })}
      </p>
      <p className="mt-0.5 text-xs text-[#71717A]">{customer.lastOrderAt ? relative(customer.lastOrderAt) : t("noOrders")}</p>
    </div>
  );

  const spentCell = (customer: AdminCustomerRow) => (
    <div className="whitespace-nowrap text-right">
      <p className={cn("font-mono text-sm font-semibold tabular-nums", customer.spent === 0 ? "text-[#A1A1AA]" : "text-[#09090B]")}>
        {vnd(customer.spent)}
      </p>
      {customer.outstanding > 0 && (
        <p className="mt-0.5 text-xs text-amber-700">{t("outstanding", { amount: vnd(customer.outstanding) })}</p>
      )}
    </div>
  );

  const statusCell = (customer: AdminCustomerRow) => {
    const segments = customerSegments(customer, data.now).filter((value) => value !== "LOCKED" && value !== "OUTSTANDING");
    return (
      <div>
        {customer.kind === "GUEST" ? (
          <AdminStatusText tone="neutral">{t("status.GUEST")}</AdminStatusText>
        ) : (
          <AdminStatusText tone={customer.status === "LOCKED" ? "danger" : "success"}>
            {t(`status.${customer.status}`)}
          </AdminStatusText>
        )}
        {segments.length > 0 && (
          <p className="mt-0.5 pl-4 text-xs text-[#71717A]">{segments.map((value) => t(`segment.${value}`)).join(" · ")}</p>
        )}
      </div>
    );
  };

  const columns: AdminTableColumn<AdminCustomerRow>[] = [
    { key: "customer", header: t("column.customer"), cell: customerCell },
    { key: "orders", header: t("column.orders"), className: "hidden w-32 @2xl:table-cell", cell: ordersCell },
    { key: "spent", header: t("column.spent"), align: "right", className: "w-36", cell: spentCell },
    { key: "status", header: t("column.status"), className: "hidden w-48 @3xl:table-cell", cell: statusCell },
  ];

  const segmentOptions = CUSTOMER_SEGMENTS.filter((value) => kind === "ACCOUNT" || (value !== "MEASURED" && value !== "LOCKED" && value !== "NEW"));

  return (
    <>
      <AdminListPanel
        icon={Users}
        title={tPage("title")}
        description={tPage("description")}
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
        filters={
          <>
            <AdminFilterSelect
              label={t("filter.segment")}
              value={segment}
              onChange={(value) => {
                setSegment(value);
                setPage(1);
              }}
              options={[
                { value: "ALL" as const, label: t("filter.all") },
                ...segmentOptions.map((value) => ({ value, label: t(`segment.${value}`) })),
              ]}
              className="w-full sm:w-52"
            />
            <AdminFilterSelect
              label={t("filter.sort")}
              value={sort}
              onChange={(value) => {
                setSort(value);
                setPage(1);
              }}
              options={CUSTOMER_SORTS.map((value) => ({ value, label: t(`sort.${value}`) }))}
              className="w-full sm:w-52"
            />
          </>
        }
      />

      <AdminTabs
        value={kind}
        onValueChange={(next) => {
          setKind(next as Kind);
          setSegment("ALL");
          setPage(1);
        }}
      >
        <AdminTabsList aria-label={t("tabsLabel")}>
          {(["ACCOUNT", "GUEST"] as const).map((value) => {
            const count = ofKind(value).length;
            return (
              <AdminTabsTrigger
                key={value}
                value={value}
                badge={
                  <span className={cn("font-mono text-xs tabular-nums", count === 0 ? "text-[#D4D4D8]" : "text-[#71717A]")}>
                    {count}
                  </span>
                }
              >
                {t(`tab.${value}`)}
              </AdminTabsTrigger>
            );
          })}
        </AdminTabsList>
      </AdminTabs>

      <AdminDataTable
        rows={rows}
        columns={columns}
        getRowId={(customer) => customer.id}
        rowActions={(customer) => (
          <AppMenu
            tone="admin"
            width={232}
            align="end"
            sideOffset={4}
            items={menuItems(customer)}
            trigger={
              <button type="button" aria-label={t("menu.label", { name: customer.name })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                <MoreHorizontal size={18} />
              </button>
            }
          />
        )}
        actionsLabel={t("column.actions")}
        minWidth={520}
        empty={ofKind(kind).length === 0 ? t(`empty.${kind}`) : t("noResults")}
        pagination={{
          page: safePage,
          pageSize,
          onPageChange: setPage,
          pageSizeOptions: [10, 20, 50],
          onPageSizeChange: (size) => {
            setPageSize(size);
            setPage(1);
          },
        }}
        mobileRow={(customer) => (
          <div className="space-y-2">
            {customerCell(customer)}
            <div className="flex flex-wrap items-start justify-between gap-2 sm:pl-12">
              {ordersCell(customer)}
              {spentCell(customer)}
            </div>
            <div className="sm:pl-12">{statusCell(customer)}</div>
          </div>
        )}
      />

      {locking && (
        <LockCustomerDialog
          name={locking.name}
          locking={locking.status !== "LOCKED"}
          pending={toggle.isPending}
          onOpenChange={(open) => !open && setLocking(null)}
          onSubmit={(reason) => toggle.mutate({ userId: locking.id, isActive: locking.status === "LOCKED", reason })}
        />
      )}
    </>
  );
}
