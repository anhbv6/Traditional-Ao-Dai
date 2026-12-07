"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import { ChevronRight, KeyRound, Scissors, ShieldCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDetailHeader,
  AdminPaginationBar,
  AdminStatusText,
  AdminSwitch,
} from "@/features/admin/core/ui";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { updateStaffDetailAction } from "../../actions/staff.actions";
import { type StaffDetailData } from "../../types/staff.types";
import { modulesForPermission } from "../../utils/permissionScope";
import { normalizePermissions, samePermissions } from "../../utils/roleTemplates";
import { StaffAvatar } from "../shared/StaffParts";

const ResetStaffPasswordDialog = dynamic(() => import("../dialog/ResetStaffPasswordDialog").then((m) => m.ResetStaffPasswordDialog));

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="shrink-0 text-[#71717A]">{label}</span>
      <span className="min-w-0 text-right text-[#09090B]">{children}</span>
    </div>
  );
}

/** Dòng công tắc bật/tắt kèm mô tả — đồng bộ kiểu "Bài nổi bật" ở chi tiết bài viết */
function ToggleRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[#09090B]">{label}</span>
        <span className="mt-0.5 block text-2xs leading-4 text-[#71717A]">{hint}</span>
      </span>
      <AdminSwitch
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        label={label}
        className="mt-0.5 origin-top-right scale-90"
      />
    </label>
  );
}

/**
 * Hồ sơ nhân viên chuẩn khu quản trị:
 * - AdminDetailHeader dính đầu trang: trạng thái đã lưu, cảnh báo chưa lưu, nút Hoàn tác và Lưu thay đổi.
 * - Cột chính: thẻ Quyền được cấp (chỉnh trên bản nháp, chỉ lưu khi bấm Lưu) và thẻ Hoạt động gần đây dạng timeline.
 * - Cột phải: Tài khoản, Truy cập & phiên, cùng nút Đặt lại mật khẩu (mở dialog) và công tắc Khóa tài khoản.
 */
export function StaffDetail({ data, isSelf }: { data: StaffDetailData; isSelf: boolean }) {
  const t = useTranslations("AdminPage.staff");
  const tNav = useTranslations("AdminPage.nav");
  const tTailoring = useTranslations("AdminPage.tailoring");
  const tToast = useTranslations("AdminPage.toasts");
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();

  const [prevData, setPrevData] = useState(data);
  const [member, setMember] = useState(data);
  const [draftPermissions, setDraftPermissions] = useState<Permission[]>(data.permissions);
  const [draftLocked, setDraftLocked] = useState(data.status === "LOCKED");
  const [resetOpen, setResetOpen] = useState(false);
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(10);

  if (prevData !== data) {
    setPrevData(data);
    setMember(data);
    setDraftPermissions(data.permissions);
    setDraftLocked(data.status === "LOCKED");
  }

  const savedLocked = member.status === "LOCKED";
  const permissionsChanged = !samePermissions(draftPermissions, member.permissions);
  const lockChanged = !isSelf && draftLocked !== savedLocked;
  const dirty = permissionsChanged || lockChanged;

  const saveDetail = useMutation({
    mutationFn: () =>
      updateStaffDetailAction({
        userId: member.id,
        permissions: draftPermissions,
        expectedPermissions: member.permissions,
        isLocked: isSelf ? savedLocked : draftLocked,
      }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED");
      setMember((prev) => ({
        ...prev,
        permissions: res.data.permissions,
        status: res.data.status,
        activeSessions: res.data.status === "LOCKED" ? 0 : prev.activeSessions,
      }));
      setDraftPermissions(res.data.permissions);
      setDraftLocked(res.data.status === "LOCKED");
      notify.success(tToast("staffUpdateSuccess"));
      router.refresh();
    },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });

  const togglePermission = (permission: Permission, checked: boolean) => {
    setDraftPermissions((current) =>
      normalizePermissions(checked ? [...current, permission] : current.filter((item) => item !== permission))
    );
  };

  const revert = () => {
    setDraftPermissions(member.permissions);
    setDraftLocked(savedLocked);
  };

  const name = member.name || member.email || t("unnamed");
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(member.now));
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "numeric", year: "numeric", timeZone: SHOP_TIME_ZONE });
  const timelineDate = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: SHOP_TIME_ZONE,
    });
  const timelineTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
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

  const grantedCount = STAFF_PERMISSIONS.filter((permission) => draftPermissions.includes(permission)).length;
  const totalActivityPages = Math.max(1, Math.ceil(member.activities.length / activityPageSize));
  const safeActivityPage = Math.min(activityPage, totalActivityPages);
  const shownActivities = member.activities.slice(
    (safeActivityPage - 1) * activityPageSize,
    safeActivityPage * activityPageSize
  );

  return (
    <>
      <AdminDetailHeader
        isDirty={dirty}
        backHref="/admin/staff"
        backLabel={t("detail.back")}
        title={name}
        badge={
          <div className="flex items-center gap-2">
            <AdminStatusText tone={savedLocked ? "danger" : "success"}>{savedLocked ? t("locked") : t("active")}</AdminStatusText>
            {isSelf && (
              <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                {t("you")}
              </span>
            )}
          </div>
        }
        subtitle={dirty ? <span className="text-amber-700">{t("detail.unsaved")}</span> : undefined}
        actions={
          <>
            {dirty && (
              <button
                type="button"
                disabled={saveDetail.isPending}
                onClick={revert}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                {t("detail.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={saveDetail.isPending || !dirty}
              onClick={() => saveDetail.mutate()}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {saveDetail.isPending ? t("detail.saving") : t("detail.save")}
            </button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.permissions")}</h2>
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
                const granted = draftPermissions.includes(permission);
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
                      disabled={saveDetail.isPending}
                      label={t(`permissions.${permission}`)}
                      onChange={(checked) => togglePermission(permission, checked)}
                    />
                  </li>
                );
              })}
            </ul>

            {draftLocked && (
              <p className="mt-4 rounded-lg border border-rose-200/70 bg-rose-50/70 px-3 py-2 text-xs text-rose-700">
                {t("detail.lockedHint")}
              </p>
            )}
            {!draftLocked && grantedCount === 0 && <p className="mt-4 text-xs text-amber-700">{t("detail.noPermissionsHint")}</p>}
          </section>

          <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
            <header className="flex items-center justify-between gap-3 border-b border-[#E4E4E7] px-4 py-3.5 sm:px-5">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.activity")}</h2>
              <span className="text-xs tabular-nums text-[#71717A]">{t("activity30d", { count: member.activity30d })}</span>
            </header>

            {member.activities.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-[#A1A1AA] sm:px-5">{t("detail.noActivity")}</p>
            ) : (
              <>
                <ol className="px-4 py-5 sm:px-6">
                  {shownActivities.map((activity, index) => {
                    const isLast = index === shownActivities.length - 1;
                    const isLatest = safeActivityPage === 1 && index === 0;
                    return (
                      <li key={activity.id} className="flex gap-3 sm:gap-4">
                        <time dateTime={activity.createdAt} className="w-16 shrink-0 pt-px text-right sm:w-24">
                          <span className="block font-mono text-xs font-medium tabular-nums text-[#09090B]">
                            {timelineTime(activity.createdAt)}
                          </span>
                          <span className="block font-mono text-2xs tabular-nums text-[#A1A1AA]">
                            {timelineDate(activity.createdAt)}
                          </span>
                        </time>

                        {/* Đường nối timeline: chấm đậm ở hoạt động mới nhất, đường kẻ mảnh kéo tới mốc kế tiếp */}
                        <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                          {!isLast && <span className="absolute bottom-[-4px] top-3 w-px bg-[#E4E4E7]" />}
                          <span
                            className={cn(
                              "relative mt-1 size-2.5 rounded-full border-2 bg-white",
                              isLatest ? "border-[#18181B] bg-[#18181B]" : "border-[#D4D4D8]"
                            )}
                          />
                        </div>

                        <div className={cn("min-w-0 flex-1 text-sm", isLast ? "pb-0" : "pb-6")}>
                          <div className="flex items-start gap-2">
                            <span
                              aria-hidden
                              className="mt-0.5 grid size-5 shrink-0 place-items-center rounded bg-[#F4F4F5] text-[#71717A]"
                            >
                              {activity.source === "TAILORING" ? <Scissors size={11} /> : <ShieldCheck size={11} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="leading-5 text-[#09090B]">
                                {activityLabel(activity)}
                                {activity.reference && (
                                  <span className="ml-2 rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#52525B]">
                                    {activity.reference}
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-xs text-[#A1A1AA]">{relative(activity.createdAt)}</p>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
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
              <StaffAvatar name={name} src={member.avatarUrl} size="xl" muted={savedLocked} />
            </div>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.account")}</h2>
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
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.sessionAndStatus")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.status")}>
                  <AdminStatusText tone={savedLocked ? "danger" : "success"}>{savedLocked ? t("locked") : t("active")}</AdminStatusText>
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

            <div className="mt-4 space-y-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setResetOpen(true)}
                className="group -mx-1.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52525B]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] shadow-2xs">
                  <KeyRound size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[#09090B]">{t("resetPassword")}</span>
                  <span className="block text-2xs text-[#71717A]">{t("detail.resetPasswordHint")}</span>
                </span>
                <ChevronRight
                  size={15}
                  className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </button>

              {!isSelf && (
                <ToggleRow
                  label={t("menu.lock")}
                  hint={t("detail.lockAccountHint")}
                  checked={draftLocked}
                  disabled={saveDetail.isPending}
                  onChange={setDraftLocked}
                />
              )}
            </div>
          </section>
        </aside>
      </div>

      {resetOpen && <ResetStaffPasswordDialog staff={member} onClose={() => setResetOpen(false)} />}
    </>
  );
}
