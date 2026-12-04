"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { KeyRound, Lock, LockOpen, Scissors, ShieldCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  AdminButton,
  AdminDetailHeader,
  AdminPaginationBar,
  AdminStatusText,
  AdminSwitch,
} from "@/features/admin/core/ui";
import { STAFF_PERMISSIONS } from "../../../../core/session/permissions";
import { useStaffActions } from "../../hooks/useStaffActions";
import { type StaffDetailData } from "../../types/staff.types";
import { modulesForPermission } from "../../utils/permissionScope";
import { LockStaffDialog, StaffAvatar } from "../shared/StaffParts";

const ResetStaffPasswordDialog = dynamic(() => import("../shared/ResetStaffPasswordDialog").then((m) => m.ResetStaffPasswordDialog));

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-[#71717A]">{label}</span>
      <span className="min-w-0 text-right text-[#09090B]">{children}</span>
    </div>
  );
}

/**
 * Hồ sơ nhân viên chuẩn khu quản trị:
 * - AdminDetailHeader gọn: avatar, tên, trạng thái, email/SĐT, nút đặt lại mật khẩu / khóa.
 * - Cột chính: thẻ Quyền được cấp (công tắc bật/tắt theo từng quyền kèm danh sách màn hình mở ra)
 *   và thẻ Hoạt động gần đây (phân trang khi nhiều hơn 10 dòng).
 * - Cột phải: một thẻ thống nhất gồm Tài khoản và Truy cập & phiên, phân cách bằng nét đứt.
 */
export function StaffDetail({ data, isSelf }: { data: StaffDetailData; isSelf: boolean }) {
  const t = useTranslations("AdminPage.staff");
  const tNav = useTranslations("AdminPage.nav");
  const tTailoring = useTranslations("AdminPage.tailoring");
  const format = useFormatter();
  const [prevData, setPrevData] = useState(data);
  const [member, setMember] = useState(data);
  const [resetOpen, setResetOpen] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(10);

  if (prevData !== data) {
    setPrevData(data);
    setMember(data);
  }

  const { setPermissions, setActive } = useStaffActions((patch) => {
    setMember((prev) => ({ ...prev, ...patch }));
    setLockOpen(false);
  });

  const name = member.name || member.email || t("unnamed");
  const locked = member.status === "LOCKED";
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(member.now));
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "numeric", year: "numeric", timeZone: SHOP_TIME_ZONE });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: SHOP_TIME_ZONE,
    });
  const activityLabel = (activity: StaffDetailData["activities"][number]) =>
    activity.source === "TAILORING"
      ? t("activity.tailoring", {
          stage: tTailoring.has(`stage.${activity.action}`) ? tTailoring(`stage.${activity.action}`) : activity.action,
        })
      : t.has(`activity.audit.${activity.action}`)
        ? t(`activity.audit.${activity.action}`)
        : activity.action;

  const grantedCount = STAFF_PERMISSIONS.filter((permission) => member.permissions.includes(permission)).length;
  const totalActivityPages = Math.max(1, Math.ceil(member.activities.length / activityPageSize));
  const safeActivityPage = Math.min(activityPage, totalActivityPages);
  const shownActivities = member.activities.slice(
    (safeActivityPage - 1) * activityPageSize,
    safeActivityPage * activityPageSize
  );

  return (
    <>
      <AdminDetailHeader
        backHref="/admin/staff"
        backLabel={t("detail.back")}
        title={name}
        badge={
          <div className="flex items-center gap-2">
            <AdminStatusText tone={locked ? "danger" : "success"}>{locked ? t("locked") : t("active")}</AdminStatusText>
            {isSelf && (
              <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                {t("you")}
              </span>
            )}
          </div>
        }
        actions={
          <>
            <AdminButton variant="secondary" icon={<KeyRound size={15} aria-hidden />} onClick={() => setResetOpen(true)}>
              {t("resetPassword")}
            </AdminButton>
            {!isSelf && (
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
        <div className="min-w-0 space-y-5">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#09090B]">{t("detail.permissions")}</h2>
                <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 font-mono text-xs tabular-nums text-[#52525B]">
                  {t("permissionCount", { count: grantedCount })}
                </span>
              </div>
              <Link href="/admin/settings/permissions" className="text-xs font-medium text-[#71717A] hover:text-[#09090B] hover:underline">
                {t("detail.allPermissions")}
              </Link>
            </header>

            <ul className="divide-y divide-dashed divide-[#E4E4E7]">
              {STAFF_PERMISSIONS.map((permission) => {
                const granted = member.permissions.includes(permission);
                return (
                  <li key={permission} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className={cn("text-body font-medium", granted ? "text-[#09090B]" : "text-[#71717A]")}>
                        {t(`permissions.${permission}`)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {t("detail.opens")}{" "}
                        {modulesForPermission(permission)
                          .map((module) => tNav(module))
                          .join(", ") || t("detail.opensReports")}
                      </p>
                    </div>
                    <AdminSwitch
                      checked={granted}
                      disabled={setPermissions.isPending}
                      label={t(`permissions.${permission}`)}
                      onChange={(checked) =>
                        setPermissions.mutate({
                          userId: member.id,
                          expectedPermissions: member.permissions,
                          permissions: checked
                            ? [...member.permissions, permission]
                            : member.permissions.filter((item) => item !== permission),
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>

            {locked && (
              <p className="mt-4 rounded-lg border border-rose-200/70 bg-rose-50/70 px-3 py-2 text-xs text-rose-700">
                {t("detail.lockedHint")}
              </p>
            )}
            {!locked && grantedCount === 0 && <p className="mt-4 text-xs text-amber-700">{t("detail.noPermissionsHint")}</p>}
          </section>

          <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
            <header className="flex items-center justify-between gap-3 border-b border-[#E4E4E7] px-4 py-3.5 sm:px-5">
              <h2 className="text-base font-semibold text-[#09090B]">{t("detail.activity")}</h2>
              <span className="text-xs tabular-nums text-[#71717A]">{t("activity30d", { count: member.activity30d })}</span>
            </header>

            {member.activities.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-[#A1A1AA] sm:px-5">{t("detail.noActivity")}</p>
            ) : (
              <>
                <ol className="divide-y divide-dashed divide-[#E4E4E7]">
                  {shownActivities.map((activity) => (
                    <li key={activity.id} className="flex items-start gap-3 px-4 py-3 text-sm sm:px-5">
                      <span
                        aria-hidden
                        className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-[#F4F4F5] text-[#71717A]"
                      >
                        {activity.source === "TAILORING" ? <Scissors size={12} /> : <ShieldCheck size={12} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[#09090B]">
                          {activityLabel(activity)}
                          {activity.reference && (
                            <span className="ml-2 rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#52525B]">
                              {activity.reference}
                            </span>
                          )}
                        </p>
                      </div>
                      <time
                        dateTime={activity.createdAt}
                        title={dateTime(activity.createdAt)}
                        className="shrink-0 text-xs tabular-nums text-[#A1A1AA]"
                      >
                        {relative(activity.createdAt)}
                      </time>
                    </li>
                  ))}
                </ol>
                {member.activities.length > 10 && (
                  <AdminPaginationBar
                    page={safeActivityPage}
                    pageSize={activityPageSize}
                    totalItems={member.activities.length}
                    onPageChange={setActivityPage}
                    pageSizeOptions={[10, 20, 30]}
                    onPageSizeChange={(size) => {
                      setActivityPageSize(size);
                      setActivityPage(1);
                    }}
                  />
                )}
              </>
            )}
          </section>
        </div>

        <aside className="pt-9 xl:sticky xl:top-28">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <div className="mx-auto -mt-13 mb-3 w-fit rounded-full bg-white p-1 ring-1 ring-[#E4E4E7] sm:-mt-14">
              <StaffAvatar name={name} src={member.avatarUrl} size="xl" muted={locked} />
            </div>
            <h2 className="text-base font-semibold text-[#09090B]">{t("detail.account")}</h2>
            <div className="mt-3 space-y-2.5">
              <InfoRow label={t("detail.email")}>
                <span className="break-all text-xs">{member.email ?? "—"}</span>
              </InfoRow>
              <InfoRow label={t("detail.phone")}>
                {member.phone ? (
                  <a href={`tel:${member.phone}`} className="font-mono text-xs hover:underline">
                    {member.phone}
                  </a>
                ) : (
                  "—"
                )}
              </InfoRow>
              <InfoRow label={t("detail.createdAt")}>{day(member.createdAt)}</InfoRow>
            </div>

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="text-base font-semibold text-[#09090B]">{t("detail.sessionAndStatus")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.status")}>
                  <AdminStatusText tone={locked ? "danger" : "success"}>{locked ? t("locked") : t("active")}</AdminStatusText>
                </InfoRow>
                <InfoRow label={t("detail.grantedPermissions")}>
                  <span className={cn("font-mono text-xs tabular-nums", grantedCount === 0 && "text-amber-700")}>
                    {t("permissionCount", { count: grantedCount })}
                  </span>
                </InfoRow>
                <InfoRow label={t("detail.sessions")}>
                  <span className="font-mono tabular-nums">{member.activeSessions}</span>
                </InfoRow>
                <InfoRow label={t("detail.lastLogin")}>
                  {member.lastLoginAt ? relative(member.lastLoginAt) : t("neverLoggedIn")}
                </InfoRow>
                <InfoRow label={t("detail.lastActivity")}>
                  {member.lastActivityAt ? relative(member.lastActivityAt) : "—"}
                </InfoRow>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {resetOpen && <ResetStaffPasswordDialog staff={member} onClose={() => setResetOpen(false)} />}
      {lockOpen && (
        <LockStaffDialog
          name={name}
          locking={!locked}
          pending={setActive.isPending}
          onOpenChange={setLockOpen}
          onConfirm={() => setActive.mutate({ userId: member.id, isActive: locked })}
        />
      )}
    </>
  );
}
