"use client";

import { useState, type ReactNode } from "react";
import {
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Lock,
  LockOpen,
  MapPin,
  MessageSquareText,
  Phone,
  Ruler,
  Scissors,
  ShoppingBag,
  Star,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { type OrderStatus } from "@repo/shared/orders";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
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
import {
  CUSTOMER_MEASUREMENT_KEYS,
  type AdminCustomerDetail,
  type CustomerAppointmentItem,
  type CustomerFeedbackItem,
  type CustomerMeasurementProfile,
} from "../../types/customers.types";
import { customerSegments, type CustomerSegment } from "../../utils/customerSegments";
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

const APPOINTMENT_TONE: Record<CustomerAppointmentItem["status"], AdminStatusTone> = {
  SCHEDULED: "warning",
  DONE: "success",
  CANCELLED: "neutral",
  NO_SHOW: "danger",
};

const FEEDBACK_TONE: Record<CustomerFeedbackItem["status"], AdminStatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  HIDDEN: "neutral",
  REJECTED: "danger",
};

const SEGMENT_CLASS: Record<CustomerSegment, string> = {
  LOYAL: "bg-emerald-50 text-emerald-700",
  NEW: "bg-sky-50 text-sky-700",
  MEASURED: "bg-violet-50 text-violet-700",
  OUTSTANDING: "bg-amber-50 text-amber-700",
  DORMANT: "bg-[#F4F4F5] text-[#52525B]",
  LOCKED: "bg-rose-50 text-rose-700",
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
 * Hồ sơ khách hàng:
 * - AdminDetailHeader gọn: tên, dòng phụ tham gia / mua gần nhất, dấu xác minh + trạng thái, nút gọi / khóa.
 * - Cột chính: thẻ Tổng quan 4 chỉ số + nhóm khách + lịch hẹn sắp tới, bên dưới là AdminTabs 5 tab
 *   (Đơn hàng · Hồ sơ số đo · Địa chỉ · Lịch hẹn · Đánh giá & bình luận).
 * - Cột phải: Avatar tròn nổi + Liên hệ (có copy nhanh) · Tài khoản · Liên kết nhanh.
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (prevData !== data) {
    setPrevData(data);
    setCustomer(data);
  }

  const toggle = useToggleCustomer((patch) => {
    setCustomer((prev) => ({ ...prev, ...patch }));
    setLockOpen(false);
  });

  const copyText = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1800);
  };

  const copyMeasurementProfile = (profile: CustomerMeasurementProfile) => {
    const lines = CUSTOMER_MEASUREMENT_KEYS.filter((key) => profile.values[key] !== undefined).map(
      (key) => `${tm(key)}: ${profile.values[key]} ${key === "weight" ? "kg" : "cm"}`
    );
    if (profile.note) lines.push(profile.note);
    copyText(`m:${profile.id}`, `${customer.name} - ${profile.profileName}\n${lines.join("\n")}`);
  };

  const vnd = (amount: number) => formatVnd(amount, locale);
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: SHOP_TIME_ZONE });
  const dayTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: SHOP_TIME_ZONE,
    });
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(customer.now));

  const locked = customer.status === "LOCKED";
  const birthdayIn = customer.birthDate ? daysToBirthday(customer.birthDate, customer.now) : null;
  const average = customer.activeOrders > 0 ? Math.round(customer.spent / customer.activeOrders) : 0;
  const segments = customerSegments(customer, customer.now);
  const upcomingAppointment =
    customer.appointments
      .filter((item) => item.status === "SCHEDULED" && item.scheduledAt >= customer.now)
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null;

  const totalOrderPages = Math.max(1, Math.ceil(customer.orders.length / ordersPageSize));
  const safeOrderPage = Math.min(ordersPage, totalOrderPages);
  const shownOrders = customer.orders.slice((safeOrderPage - 1) * ordersPageSize, safeOrderPage * ordersPageSize);
  const searchIdentity = customer.email || customer.name;

  return (
    <>
      <AdminDetailHeader
        backHref="/admin/customers"
        backLabel={t("detail.back")}
        title={customer.name}
        subtitle={
          customer.lastOrderAt
            ? `${t("detail.since", { date: day(customer.createdAt) })} · ${t("detail.lastOrder")}: ${relative(customer.lastOrderAt)}`
            : t("detail.since", { date: day(customer.createdAt) })
        }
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

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          {/* Dải tổng quan mua hàng + nhãn nhóm khách + lịch hẹn sắp tới */}
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-dashed sm:divide-[#E4E4E7]">
              <div className="sm:pr-4">
                <dt className="text-xs text-[#71717A]">{t("detail.spent")}</dt>
                <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#09090B]">
                  {vnd(customer.spent)}
                </dd>
              </div>
              <div className="sm:px-4">
                <dt className="text-xs text-[#71717A]">{t("detail.outstanding")}</dt>
                <dd
                  className={cn(
                    "mt-1 font-mono text-lg font-semibold tabular-nums",
                    customer.outstanding > 0 ? "text-amber-700" : "text-[#09090B]"
                  )}
                >
                  {customer.outstanding > 0 ? vnd(customer.outstanding) : "0 ₫"}
                </dd>
              </div>
              <div className="sm:px-4">
                <dt className="text-xs text-[#71717A]">{t("detail.activeOrders")}</dt>
                <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#09090B]">
                  {customer.activeOrders}
                  {customer.ordersCount > customer.activeOrders && (
                    <span className="ml-1 text-xs font-normal text-[#71717A]">/ {customer.ordersCount}</span>
                  )}
                </dd>
              </div>
              <div className="sm:pl-4">
                <dt className="text-xs text-[#71717A]">{t("detail.average")}</dt>
                <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#09090B]">
                  {average > 0 ? vnd(average) : "—"}
                </dd>
              </div>
            </dl>

            {(segments.length > 0 || upcomingAppointment) && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#E4E4E7] pt-3.5">
                {segments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {segments.map((segment) => (
                      <span
                        key={segment}
                        className={cn("rounded-md px-2 py-0.5 text-2xs font-medium", SEGMENT_CLASS[segment])}
                      >
                        {t(`segment.${segment}`)}
                      </span>
                    ))}
                  </div>
                )}
                {upcomingAppointment && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#3F3F46]">
                    <CalendarClock size={14} className="shrink-0 text-amber-600" aria-hidden />
                    <span>
                      {t("detail.upcomingAppointment", {
                        type: t(`detail.appointmentType.${upcomingAppointment.type}`),
                        time: dayTime(upcomingAppointment.scheduledAt),
                      })}
                    </span>
                  </p>
                )}
              </div>
            )}
          </section>

          {/* 5 tab chi tiết vận hành */}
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
              <AdminTabsTrigger value="appointments" badge={<TabBadge count={customer.appointments.length} />}>
                <CalendarClock size={14} aria-hidden />
                {t("detail.appointments")}
              </AdminTabsTrigger>
              <AdminTabsTrigger value="feedbacks" badge={<TabBadge count={customer.feedbacks.length} />}>
                <MessageSquareText size={14} aria-hidden />
                {t("detail.feedbacks")}
              </AdminTabsTrigger>
            </AdminTabsList>

            {/* Tab 1: Đơn hàng */}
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
                              {order.dueDate && ` · ${t("detail.dueDate", { date: day(order.dueDate) })}`}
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
                            {!closed && remaining > 0 ? (
                              <p className="mt-0.5 text-xs text-amber-700">{t("outstanding", { amount: vnd(remaining) })}</p>
                            ) : (
                              !closed && (
                                <p className="mt-0.5 text-2xs text-emerald-700">
                                  {t(`detail.paymentStatus.${order.paymentStatus}`)}
                                </p>
                              )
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

            {/* Tab 2: Hồ sơ số đo */}
            <AdminTabsContent value="measurements">
              {customer.measurements.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>{t("detail.noMeasurements")}</p>
              ) : (
                <div className="space-y-4">
                  {customer.measurements.map((profile) => {
                    const keys = CUSTOMER_MEASUREMENT_KEYS.filter((key) => profile.values[key] !== undefined);
                    const isCopied = copiedKey === `m:${profile.id}`;
                    return (
                      <section key={profile.id} className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
                        <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-body font-semibold text-[#09090B]">{profile.profileName}</h3>
                            {profile.isDefault && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
                                <Star size={10} aria-hidden /> {t("detail.defaultProfile")}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-[#A1A1AA]">{t("detail.updated", { time: relative(profile.updatedAt) })}</span>
                            {keys.length > 0 && (
                              <button
                                type="button"
                                onClick={() => copyMeasurementProfile(profile)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E4E4E7] px-2 py-1 text-2xs font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                              >
                                {isCopied ? (
                                  <Check size={12} className="text-emerald-600" aria-hidden />
                                ) : (
                                  <Copy size={12} aria-hidden />
                                )}
                                {isCopied ? t("detail.copied") : t("detail.copyMeasurements")}
                              </button>
                            )}
                          </div>
                        </header>

                        <div className="p-4 sm:p-5">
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
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </AdminTabsContent>

            {/* Tab 3: Địa chỉ giao hàng */}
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

            {/* Tab 4: Lịch hẹn tại tiệm */}
            <AdminTabsContent value="appointments">
              {customer.appointments.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>
                  {t("detail.noAppointments")}
                </p>
              ) : (
                <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
                  <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                    {customer.appointments.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span className="text-sm font-semibold text-[#09090B]">
                              {t(`detail.appointmentType.${item.type}`)}
                            </span>
                            <AdminStatusText tone={APPOINTMENT_TONE[item.status]}>
                              {t(`detail.appointmentStatus.${item.status}`)}
                            </AdminStatusText>
                            {item.orderId && item.orderNumber && (
                              <Link
                                href={`/admin/orders/${item.orderId}`}
                                className="font-mono text-xs text-[#52525B] hover:text-[#09090B] hover:underline"
                              >
                                {item.orderNumber}
                              </Link>
                            )}
                          </div>
                          {item.note && <p className="text-xs leading-relaxed text-[#52525B]">{item.note}</p>}
                        </div>
                        <time dateTime={item.scheduledAt} className="shrink-0 text-xs text-[#71717A] tabular-nums">
                          {dayTime(item.scheduledAt)}
                        </time>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </AdminTabsContent>

            {/* Tab 5: Đánh giá & bình luận */}
            <AdminTabsContent value="feedbacks">
              {customer.feedbacks.length === 0 ? (
                <p className={cn(ADMIN_CARD_CLASS, "py-14 text-center text-sm text-[#71717A]")}>
                  {t("detail.noFeedbacks")}
                </p>
              ) : (
                <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
                  <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                    {customer.feedbacks.map((item) => {
                      const targetName = (locale === "en" && item.targetLabelEn?.trim()) || item.targetLabel;
                      return (
                        <li key={item.id} className="px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] sm:px-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                                {t(`detail.feedbackKind.${item.kind}`)}
                              </span>
                              {item.rating !== null && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-[#09090B] tabular-nums">
                                  <Star size={12} className="fill-amber-400 text-amber-500" aria-hidden />
                                  {item.rating}/5
                                </span>
                              )}
                              <AdminStatusText tone={FEEDBACK_TONE[item.status]}>
                                {t(`detail.feedbackStatus.${item.status}`)}
                              </AdminStatusText>
                            </div>
                            <time dateTime={item.createdAt} className="text-xs text-[#71717A] tabular-nums">
                              {day(item.createdAt)}
                            </time>
                          </div>
                          {item.title && <p className="mt-1.5 text-sm font-medium text-[#09090B]">{item.title}</p>}
                          {item.content && (
                            <p className="mt-1 line-clamp-2 text-sm text-[#3F3F46]">{item.content}</p>
                          )}
                          <div className="mt-2">
                            <Link
                              href={item.targetHref}
                              className="inline-flex items-center gap-1 text-2xs font-medium text-[#52525B] hover:text-[#09090B] hover:underline"
                            >
                              {targetName}
                              <ExternalLink size={11} aria-hidden />
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </AdminTabsContent>
          </AdminTabs>
        </div>

        {/* Cột phải: Avatar + Liên hệ + Tài khoản + Liên kết nhanh */}
        <AdminRightRailSlot>
          <aside className="w-full">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <div className="mx-auto mb-3 w-fit rounded-full bg-white p-1 ring-1 ring-[#E4E4E7]">
              <CustomerAvatar name={customer.name} src={customer.avatarUrl} size="xl" muted={locked} />
            </div>

            <div className="text-center">
              <p className="truncate text-body font-semibold text-[#09090B]">{customer.name}</p>
              <p className="mt-0.5 truncate text-xs text-[#71717A]">{customer.email ?? customer.phone ?? "—"}</p>
            </div>

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.contact")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.phone")}>
                  {customer.phone ? (
                    <span className="inline-flex items-center gap-1.5">
                      <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1 font-mono text-xs hover:underline">
                        {customer.phone} <VerifiedMark verified={customer.phoneVerified} />
                      </a>
                      <AdminTooltip content={copiedKey === "phone" ? t("detail.copied") : t("detail.copy")}>
                        <button
                          type="button"
                          onClick={() => copyText("phone", customer.phone!)}
                          aria-label={t("detail.copy")}
                          className="cursor-pointer text-[#A1A1AA] hover:text-[#09090B]"
                        >
                          {copiedKey === "phone" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </AdminTooltip>
                    </span>
                  ) : (
                    "—"
                  )}
                </InfoRow>
                <InfoRow label={t("detail.email")}>
                  {customer.email ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 break-all text-xs">
                        {customer.email} <VerifiedMark verified={customer.emailVerified} />
                      </span>
                      <AdminTooltip content={copiedKey === "email" ? t("detail.copied") : t("detail.copy")}>
                        <button
                          type="button"
                          onClick={() => copyText("email", customer.email!)}
                          aria-label={t("detail.copy")}
                          className="shrink-0 cursor-pointer text-[#A1A1AA] hover:text-[#09090B]"
                        >
                          {copiedKey === "email" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </AdminTooltip>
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

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <span className="mb-2 block text-xs font-medium text-[#71717A]">{t("detail.quickLinks")}</span>
              <div className="space-y-1">
                <Link
                  href={`/admin/reviews/products?search=${encodeURIComponent(searchIdentity)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  <span className="flex items-center gap-2">
                    <Star size={14} className="text-[#71717A]" aria-hidden />
                    {t("detail.linkProductReviews")}
                  </span>
                  <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
                </Link>
                <Link
                  href={`/admin/reviews/articles?search=${encodeURIComponent(searchIdentity)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  <span className="flex items-center gap-2">
                    <MessageSquareText size={14} className="text-[#71717A]" aria-hidden />
                    {t("detail.linkArticleComments")}
                  </span>
                  <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
                </Link>
              </div>
            </div>
          </section>
          </aside>
        </AdminRightRailSlot>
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
