"use client";

import { useState, type ReactNode } from "react";
import { Lock, LockOpen, MapPin, Phone, Ruler, Scissors, ShoppingBag, Star } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { type OrderStatus } from "@repo/shared/orders";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminButton,
  AdminDetailHeader,
  AdminPaginationBar,
  AdminStatusText,
  AdminTabs,
  AdminTabsContent,
  AdminTabsList,
  AdminTabsTrigger,
  AdminTooltip,
  type AdminStatusTone,
} from "@/features/admin/core/ui";
import { useToggleCustomer } from "../../hooks/useToggleCustomer";
import { CUSTOMER_MEASUREMENT_KEYS, type AdminCustomerDetail } from "../../types/customers.types";
import { CustomerAvatar, LockCustomerDialog, VerifiedMark } from "../shared/CustomerParts";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";
const DAY = 24 * 60 * 60 * 1000;

const ORDER_TONE: Record<OrderStatus, AdminStatusTone> = {
  PENDING: "warning",
  CONFIRMED: "neutral",
  IN_PRODUCTION: "neutral",
  READY_TO_SHIP: "neutral",
  SHIPPING: "neutral",
  DELIVERED: "success",
  CANCELLED: "danger",
  REFUNDED: "neutral",
};

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-[#71717A]">{label}</span>
      <span className="min-w-0 text-right text-[#09090B]">{children}</span>
    </div>
  );
}

function TabBadge({ count }: { count: number }) {
  return (
    <span className={cn("font-mono text-xs tabular-nums", count === 0 ? "text-[#D4D4D8]" : "text-[#71717A]")}>
      {count}
    </span>
  );
}

/** Số ngày tới sinh nhật kế tiếp (theo ngày / tháng) — tiệm áo dài hay gửi lời chúc / ưu đãi dịp này */
function daysToBirthday(birthDate: string, now: string): number {
  const birth = new Date(birthDate);
  const today = new Date(now);
  const next = new Date(Date.UTC(today.getUTCFullYear(), birth.getUTCMonth(), birth.getUTCDate()));
  if (next.getTime() < Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  }
  return Math.round((next.getTime() - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / DAY);
}

/**
 * Hồ sơ khách hàng (cùng khung giao diện với StaffDetail):
 * - AdminDetailHeader gọn: tên, dấu xác minh + trạng thái, nút gọi / khóa bên phải.
 * - Cột chính: AdminTabs gồm Đơn hàng (phân trang), Hồ sơ số đo và Địa chỉ giao hàng.
 * - Cột phải: avatar tròn nằm giữa mép trên thẻ, bên dưới là Tổng quan mua hàng · Liên hệ · Tài khoản.
 */
export function CustomerDetail({ data }: { data: AdminCustomerDetail }) {
  const t = useTranslations("AdminPage.customers");
  const tOrders = useTranslations("AdminPage.orders");
  const tm = useTranslations("AdminPage.measurements");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const [prevData, setPrevData] = useState(data);
  const [customer, setCustomer] = useState(data);
  const [lockOpen, setLockOpen] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(10);

  if (prevData !== data) {
    setPrevData(data);
    setCustomer(data);
  }

  const toggle = useToggleCustomer((patch) => {
    setCustomer((prev) => ({ ...prev, ...patch }));
    setLockOpen(false);
  });

  const vnd = (amount: number) => formatVnd(amount, locale);
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "numeric", year: "numeric", timeZone: SHOP_TIME_ZONE });
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(customer.now));
  const locked = customer.status === "LOCKED";
  const birthdayIn = customer.birthDate ? daysToBirthday(customer.birthDate, customer.now) : null;
  const average = customer.activeOrders > 0 ? Math.round(customer.spent / customer.activeOrders) : 0;

  const totalOrderPages = Math.max(1, Math.ceil(customer.orders.length / ordersPageSize));
  const safeOrderPage = Math.min(ordersPage, totalOrderPages);
  const shownOrders = customer.orders.slice((safeOrderPage - 1) * ordersPageSize, safeOrderPage * ordersPageSize);

  return (
    <>
      <AdminDetailHeader
        backHref="/admin/customers"
        backLabel={t("detail.back")}
        title={customer.name}
        badge={
          <div className="flex items-center gap-2">
            <VerifiedMark verified={customer.phoneVerified || customer.emailVerified} />
            <AdminStatusText tone={locked ? "danger" : "success"}>{t(`status.${customer.status}`)}</AdminStatusText>
          </div>
        }
        actions={
          <>
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                <Phone size={15} aria-hidden /> {t("menu.call")}
              </a>
            )}
            {customer.canToggleActive && (
              <AdminButton
                variant="secondary"
                icon={locked ? <LockOpen size={15} aria-hidden /> : <Lock size={15} aria-hidden />}
                onClick={() => setLockOpen(true)}
              >
                {locked ? t("menu.unlock") : t("menu.lock")}
              </AdminButton>
            )}
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <AdminTabs defaultValue="orders">
            <AdminTabsList>
              <AdminTabsTrigger value="orders" badge={<TabBadge count={customer.ordersCount} />}>
                <ShoppingBag size={14} aria-hidden />
                {t("detail.ordersTab")}
              </AdminTabsTrigger>
              <AdminTabsTrigger value="measurements" badge={<TabBadge count={customer.measurements.length} />}>
                <Ruler size={14} aria-hidden />
                {t("detail.measurements")}
              </AdminTabsTrigger>
              <AdminTabsTrigger value="addresses" badge={<TabBadge count={customer.addresses.length} />}>
                <MapPin size={14} aria-hidden />
                {t("detail.addresses")}
              </AdminTabsTrigger>
            </AdminTabsList>

            <AdminTabsContent value="orders">
              {customer.orders.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>{t("noOrders")}</p>
              ) : (
                <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
                  <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                    {shownOrders.map((order) => {
                      const remaining = Math.max(0, order.totalAmount - order.paidAmount);
                      const closed = order.orderStatus === "CANCELLED" || order.orderStatus === "REFUNDED";
                      return (
                        <li
                          key={order.id}
                          className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <Link
                                href={`/admin/orders/${order.id}`}
                                className="font-mono text-sm font-semibold text-[#09090B] hover:underline"
                              >
                                {order.orderNumber}
                              </Link>
                              {order.isTailored && (
                                <AdminTooltip content={tOrders("tailored")}>
                                  <Link
                                    href={`/admin/tailoring/${order.id}`}
                                    aria-label={tOrders("tailored")}
                                    className="inline-flex text-[#71717A] hover:text-[#09090B]"
                                  >
                                    <Scissors size={13} aria-hidden />
                                  </Link>
                                </AdminTooltip>
                              )}
                              <AdminStatusText tone={ORDER_TONE[order.orderStatus] ?? "neutral"}>
                                {tOrders(`status.${order.orderStatus}`)}
                              </AdminStatusText>
                            </div>
                            <p className="mt-1 truncate text-xs text-[#71717A]">
                              {day(order.createdAt)}
                              {order.firstItemName && ` · ${order.firstItemName}`}
                              {order.itemCount > 1 && ` · ${tOrders("itemCount", { count: order.itemCount })}`}
                            </p>
                          </div>
                          <div className="shrink-0 sm:text-right">
                            <p
                              className={cn(
                                "font-mono text-sm font-semibold tabular-nums",
                                closed ? "text-[#A1A1AA] line-through" : "text-[#09090B]"
                              )}
                            >
                              {vnd(order.totalAmount)}
                            </p>
                            {!closed && remaining > 0 && (
                              <p className="mt-0.5 text-xs text-amber-700">{t("outstanding", { amount: vnd(remaining) })}</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {customer.orders.length > 10 && (
                    <AdminPaginationBar
                      page={safeOrderPage}
                      pageSize={ordersPageSize}
                      totalItems={customer.orders.length}
                      onPageChange={setOrdersPage}
                      pageSizeOptions={[10, 20, 50]}
                      onPageSizeChange={(size) => {
                        setOrdersPageSize(size);
                        setOrdersPage(1);
                      }}
                    />
                  )}
                </section>
              )}
            </AdminTabsContent>

            <AdminTabsContent value="measurements">
              {customer.measurements.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>{t("detail.noMeasurements")}</p>
              ) : (
                <div className="space-y-4">
                  {customer.measurements.map((profile) => {
                    const keys = CUSTOMER_MEASUREMENT_KEYS.filter((key) => profile.values[key] !== undefined);
                    return (
                      <section key={profile.id} className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
                        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-body font-semibold text-[#09090B]">{profile.profileName}</h3>
                            {profile.isDefault && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
                                <Star size={10} aria-hidden /> {t("detail.defaultProfile")}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-[#A1A1AA]">{t("detail.updated", { time: relative(profile.updatedAt) })}</span>
                        </header>

                        {keys.length > 0 ? (
                          <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#E4E4E7] sm:grid-cols-3 lg:grid-cols-4">
                            {keys.map((key) => (
                              <div key={key} className="-mb-px -mr-px border-b border-r border-[#E4E4E7] px-3 py-2.5">
                                <dt className="text-xs text-[#71717A]">{tm(key)}</dt>
                                <dd className="mt-0.5 font-mono text-body font-semibold tabular-nums text-[#09090B]">
                                  {format.number(profile.values[key] ?? 0, { maximumFractionDigits: 1 })}
                                  <span className="ml-1 font-sans text-xs font-normal text-[#71717A]">
                                    {key === "weight" ? "kg" : "cm"}
                                  </span>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : (
                          <p className="text-sm text-[#A1A1AA]">{t("detail.emptyProfile")}</p>
                        )}
                        {profile.note && (
                          <p className="mt-3 border-l-2 border-[#E4E4E7] pl-2.5 text-xs text-[#52525B]">{profile.note}</p>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </AdminTabsContent>

            <AdminTabsContent value="addresses">
              {customer.addresses.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>{t("detail.noAddresses")}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {customer.addresses.map((address) => (
                    <li key={address.id} className={cn(ADMIN_CARD_CLASS, "p-4 text-sm")}>
                      <p className="flex items-center justify-between gap-2 font-medium text-[#09090B]">
                        <span className="truncate">{address.label ?? address.receiverName}</span>
                        {address.isDefault && (
                          <span className="shrink-0 rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
                            {t("detail.defaultAddress")}
                          </span>
                        )}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-[#3F3F46]">
                        {address.receiverName} · <span className="font-mono">{address.receiverPhone}</span>
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#71717A]">{address.line}</p>
                    </li>
                  ))}
                </ul>
              )}
            </AdminTabsContent>
          </AdminTabs>
        </div>

        <aside className="pt-9 xl:sticky xl:top-28">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <div className="mx-auto -mt-13 mb-3 w-fit rounded-full bg-white p-1 ring-1 ring-[#E4E4E7] sm:-mt-14">
              <CustomerAvatar name={customer.name} src={customer.avatarUrl} size="xl" muted={locked} />
            </div>

            <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.overview")}</h2>
            <div className="mt-3 space-y-2.5">
              <InfoRow label={t("detail.spent")}>
                <span className="font-mono font-semibold tabular-nums">{vnd(customer.spent)}</span>
              </InfoRow>
              {customer.outstanding > 0 && (
                <InfoRow label={t("detail.outstanding")}>
                  <span className="font-mono tabular-nums text-amber-700">{vnd(customer.outstanding)}</span>
                </InfoRow>
              )}
              <InfoRow label={t("detail.activeOrders")}>{customer.activeOrders}</InfoRow>
              <InfoRow label={t("detail.average")}>{average > 0 ? vnd(average) : "—"}</InfoRow>
              <InfoRow label={t("detail.lastOrder")}>{customer.lastOrderAt ? relative(customer.lastOrderAt) : "—"}</InfoRow>
            </div>

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.contact")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.phone")}>
                  {customer.phone ? (
                    <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1 font-mono text-xs hover:underline">
                      {customer.phone} <VerifiedMark verified={customer.phoneVerified} />
                    </a>
                  ) : (
                    "—"
                  )}
                </InfoRow>
                <InfoRow label={t("detail.email")}>
                  {customer.email ? (
                    <span className="inline-flex items-center gap-1 break-all text-xs">
                      {customer.email} <VerifiedMark verified={customer.emailVerified} />
                    </span>
                  ) : (
                    "—"
                  )}
                </InfoRow>
                {customer.gender && <InfoRow label={t("detail.gender")}>{t(`gender.${customer.gender}`)}</InfoRow>}
                {customer.birthDate && (
                  <InfoRow label={t("detail.birthday")}>
                    <span>
                      {format.dateTime(new Date(customer.birthDate), { day: "numeric", month: "numeric", timeZone: "UTC" })}
                    </span>
                    {birthdayIn !== null && birthdayIn <= 30 && (
                      <span className="block text-xs font-medium text-emerald-700">
                        {birthdayIn === 0 ? t("detail.birthdayToday") : t("detail.birthdayIn", { days: birthdayIn })}
                      </span>
                    )}
                  </InfoRow>
                )}
              </div>
            </div>

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.account")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.login")}>
                  {customer.hasGoogle ? t("detail.loginGoogle") : t("detail.loginPassword")}
                </InfoRow>
                <InfoRow label={t("detail.lastLogin")}>{customer.lastLoginAt ? relative(customer.lastLoginAt) : "—"}</InfoRow>
                <InfoRow label={t("detail.joinedAt")}>{day(customer.createdAt)}</InfoRow>
                {locked && customer.lockedAt && <InfoRow label={t("detail.lockedAt")}>{day(customer.lockedAt)}</InfoRow>}
              </div>
              {locked && customer.lockedReason && (
                <p className="mt-3 rounded-lg border border-rose-200/70 bg-rose-50/70 px-3 py-2 text-xs leading-relaxed text-rose-700">
                  {customer.lockedReason}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>

      {lockOpen && (
        <LockCustomerDialog
          name={customer.name}
          locking={!locked}
          pending={toggle.isPending}
          onOpenChange={setLockOpen}
          onSubmit={(reason) => toggle.mutate({ userId: customer.id, isActive: locked, reason })}
        />
      )}
    </>
  );
}
