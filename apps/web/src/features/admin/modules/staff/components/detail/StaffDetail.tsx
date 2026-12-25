"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import {
  Activity,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  KeyRound,
  Scissors,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  AdminButton,
  AdminCheckbox,
  AdminCheckboxField,
  AdminDetailHeader,
  AdminPaginationBar,
  AdminSegmentedControl,
  AdminStatusText,
  AdminTabs,
  AdminTabsContent,
  AdminTabsList,
  AdminTabsTrigger,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { updateStaffDetailAction } from "../../actions/staff.actions";
import { type StaffDetailData } from "../../types/staff.types";
import { modulesForPermission } from "../../utils/permissionScope";
import { normalizePermissions, ROLE_TEMPLATES, samePermissions } from "../../utils/roleTemplates";
import { StaffAvatar } from "../shared/StaffParts";

const ResetStaffPasswordDialog = dynamic(() => import("../dialog/ResetStaffPasswordDialog").then((m) => m.ResetStaffPasswordDialog));

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

type ActivitySourceFilter = "ALL" | "AUDIT" | "TAILORING";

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

/** Dòng công tắc bật/tắt kèm mô tả */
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
    <AdminCheckboxField
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      label={label}
      hint={hint}
    />
  );
}

/**
 * Hồ sơ nhân sự (đồng bộ phong cách với CustomerDetail):
 * - AdminDetailHeader dính đầu trang: trạng thái, cảnh báo chưa lưu, nút Hoàn tác và Lưu thay đổi.
 * - Cột chính: thẻ Tổng quan 4 chỉ số + chọn nhanh vai trò mẫu, bên dưới là AdminTabs 2 tab gọn (Quyền được cấp · Hoạt động gần đây).
 * - Cột phải: Avatar tròn nổi + Liên hệ (copy nhanh) · Tài khoản & bảo mật (Đặt lại mật khẩu, Khóa tài khoản) · Liên kết nhanh.
 */
export function StaffDetail({ data, isSelf }: { data: StaffDetailData; isSelf: boolean }) {
  const t = useTranslations("AdminPage.staff");
  const tRole = useTranslations("AdminPage.rolePermissions");
  const tNav = useTranslations("AdminPage.nav");
  const tTailoring = useTranslations("AdminPage.tailoring");
  const tToast = useTranslations("AdminPage.toasts");
  const format = useFormatter();
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();

  const [prevData, setPrevData] = useState(data);
  const [member, setMember] = useState(data);
  const [draftPermissions, setDraftPermissions] = useState<Permission[]>(data.permissions);
  const [draftLocked, setDraftLocked] = useState(data.status === "LOCKED");
  const [resetOpen, setResetOpen] = useState(false);
  const [activityFilter, setActivityFilter] = useState<ActivitySourceFilter>("ALL");
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(10);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const applyTemplate = (permissions: readonly Permission[]) => {
    setDraftPermissions(normalizePermissions(permissions));
  };

  const revert = () => {
    setDraftPermissions(member.permissions);
    setDraftLocked(savedLocked);
  };

  const copyText = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1800);
  };

  const name = member.name || member.email || t("unnamed");
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(member.now));
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: SHOP_TIME_ZONE });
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

  const filteredActivities = member.activities.filter(
    (activity) => activityFilter === "ALL" || activity.source === activityFilter
  );
  const totalActivityPages = Math.max(1, Math.ceil(filteredActivities.length / activityPageSize));
  const safeActivityPage = Math.min(activityPage, totalActivityPages);
  const shownActivities = filteredActivities.slice(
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
        subtitle={
          dirty ? (
            <span className="text-amber-700">{t("detail.unsaved")}</span>
          ) : (
            <span>
              {t("detail.createdAt")} {day(member.createdAt)} ·{" "}
              {member.lastLoginAt ? `${t("detail.lastLogin")}: ${relative(member.lastLoginAt)}` : t("neverLoggedIn")}
            </span>
          )
        }
        actions={
          <>
            {dirty && (
              <AdminButton variant="secondary" disabled={saveDetail.isPending} onClick={revert}>
                {t("detail.discard")}
              </AdminButton>
            )}
            <AdminButton variant="primary" disabled={saveDetail.isPending || !dirty} onClick={() => saveDetail.mutate()}>
              {saveDetail.isPending ? t("detail.saving") : t("detail.save")}
            </AdminButton>
          </>
        }
      />

      <div className="space-y-5">
        <div className="min-w-0 space-y-5">
          {/* Dải tổng quan 4 chỉ số + áp dụng nhanh vai trò mẫu */}
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-dashed sm:divide-[#E4E4E7]">
              <div className="sm:pr-4">
                <dt className="text-xs text-[#71717A]">{t("detail.grantedPermissions")}</dt>
                <dd
                  className={cn(
                    "mt-1 font-mono text-lg font-semibold tabular-nums",
                    grantedCount === 0 ? "text-amber-700" : "text-[#09090B]"
                  )}
                >
                  {grantedCount}
                  <span className="ml-1 text-xs font-normal text-[#71717A]">/ {STAFF_PERMISSIONS.length}</span>
                </dd>
              </div>
              <div className="sm:px-4">
                <dt className="text-xs text-[#71717A]">{t("detail.activity30dLabel")}</dt>
                <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#09090B]">
                  {format.number(member.activity30d)}
                </dd>
              </div>
              <div className="sm:px-4">
                <dt className="text-xs text-[#71717A]">{t("detail.sessions")}</dt>
                <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#09090B]">
                  {member.activeSessions}
                </dd>
              </div>
              <div className="sm:pl-4">
                <dt className="text-xs text-[#71717A]">{t("detail.lastActivity")}</dt>
                <dd className="mt-1 truncate text-sm font-semibold text-[#09090B]">
                  {member.lastActivityAt ? relative(member.lastActivityAt) : "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-[#E4E4E7] pt-3.5">
              <span className="text-xs text-[#71717A]">{t("detail.quickTemplates")}:</span>
              {(member.templates.length > 0
                ? member.templates.map((template) => ({
                    key: template.id,
                    label: locale === "en" && template.nameEn ? template.nameEn : template.name,
                    permissions: template.permissions,
                  }))
                : ROLE_TEMPLATES.map((template) => ({
                    key: template.key,
                    label: tRole.has(`template.${template.key}.name`)
                      ? tRole(`template.${template.key}.name`)
                      : template.key,
                    permissions: template.permissions,
                  }))
              ).map((template) => {
                const active = samePermissions(draftPermissions, template.permissions);
                return (
                  <button
                    key={template.key}
                    type="button"
                    disabled={saveDetail.isPending}
                    onClick={() => applyTemplate(template.permissions)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-2.5 py-1 text-2xs font-medium transition-colors",
                      active
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                    )}
                  >
                    {template.label}
                  </button>
                );
              })}
              {grantedCount > 0 && (
                <button
                  type="button"
                  disabled={saveDetail.isPending}
                  onClick={() => applyTemplate([])}
                  className="cursor-pointer rounded-lg px-2 py-1 text-2xs font-medium text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  {t("detail.clearPermissions")}
                </button>
              )}
            </div>
          </section>

          {/* 2 tab gọn: Quyền được cấp · Hoạt động gần đây */}
          <AdminTabs defaultValue="permissions">
            <AdminTabsList>
              <AdminTabsTrigger value="permissions" badge={<TabBadge count={grantedCount} />}>
                <Shield size={14} aria-hidden />
                {t("detail.permissions")}
              </AdminTabsTrigger>
              <AdminTabsTrigger value="activity" badge={<TabBadge count={member.activities.length} />}>
                <Activity size={14} aria-hidden />
                {t("detail.activity")}
              </AdminTabsTrigger>
            </AdminTabsList>

            {/* Tab 1: Quyền được cấp */}
            <AdminTabsContent value="permissions">
              <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
                <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                  {STAFF_PERMISSIONS.map((permission) => {
                    const granted = draftPermissions.includes(permission);
                    const wasGranted = member.permissions.includes(permission);
                    const changed = granted !== wasGranted;
                    const modules = modulesForPermission(permission);

                    return (
                      <li key={permission} className="py-3.5 first:pt-0 last:pb-0">
                        <label
                          className={cn(
                            "flex items-start gap-3 select-none",
                            saveDetail.isPending ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                          )}
                        >
                          <AdminCheckbox
                            checked={granted}
                            disabled={saveDetail.isPending}
                            label={t(`permissions.${permission}`)}
                            onChange={(checked) => togglePermission(permission, checked)}
                            className="mt-1 shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className={cn("text-body font-medium", granted ? "text-[#09090B]" : "text-[#71717A]")}>
                                {t(`permissions.${permission}`)}
                              </p>
                              {changed && (
                                <span
                                  className={cn(
                                    "rounded-md px-1.5 py-0.5 text-2xs font-medium",
                                    granted ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                  )}
                                >
                                  {granted ? t("detail.willGrant") : t("detail.willRevoke")}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {modules.length > 0 ? (
                                modules.map((mod) => (
                                  <span
                                    key={mod}
                                    className="rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs text-[#52525B]"
                                  >
                                    {tNav(mod)}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-[#71717A]">{t("detail.opensReports")}</span>
                              )}
                            </div>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {draftLocked && (
                  <p className="mt-4 rounded-lg border border-rose-200/70 bg-rose-50/70 px-3 py-2 text-xs text-rose-700">
                    {t("detail.lockedHint")}
                  </p>
                )}
                {!draftLocked && grantedCount === 0 && (
                  <p className="mt-4 text-xs text-amber-700">{t("detail.noPermissionsHint")}</p>
                )}
              </section>
            </AdminTabsContent>

            {/* Tab 2: Hoạt động gần đây */}
            <AdminTabsContent value="activity">
              <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#E4E4E7] px-4 py-3 sm:px-5">
                  <AdminSegmentedControl<ActivitySourceFilter>
                    value={activityFilter}
                    onChange={(next) => {
                      setActivityFilter(next);
                      setActivityPage(1);
                    }}
                    options={[
                      { value: "ALL", label: t("detail.activityFilter.ALL") },
                      { value: "AUDIT", label: t("detail.activityFilter.AUDIT") },
                      { value: "TAILORING", label: t("detail.activityFilter.TAILORING") },
                    ]}
                  />
                  <span className="text-xs tabular-nums text-[#71717A]">
                    {t("activity30d", { count: member.activity30d })}
                  </span>
                </header>

                {filteredActivities.length === 0 ? (
                  <p className="px-4 py-12 text-center text-sm text-[#71717A] sm:px-5">{t("detail.noActivity")}</p>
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

                            <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                              {!isLast && <span className="absolute bottom-[-4px] top-3 w-px bg-[#E4E4E7]" />}
                              <span
                                className={cn(
                                  "relative mt-1 size-2.5 rounded-full border-2 bg-white",
                                  isLatest ? "border-[#18181B] bg-[#18181B]" : "border-[#D4D4D8]"
                                )}
                              />
                            </div>

                            <div className={cn("min-w-0 flex-1 text-sm", isLast ? "pb-0" : "pb-5")}>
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
                    {filteredActivities.length > 10 && (
                      <AdminPaginationBar
                        page={safeActivityPage}
                        pageSize={activityPageSize}
                        totalItems={filteredActivities.length}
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
            </AdminTabsContent>
          </AdminTabs>
        </div>

        {/* Cột phải: Avatar + Liên hệ + Tài khoản + Bảo mật + Liên kết nhanh */}
        <AdminRightRailSlot>
          <aside className="w-full">
          <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
            <div className="mx-auto mb-3 w-fit rounded-full bg-white p-1 ring-1 ring-[#E4E4E7]">
              <StaffAvatar name={name} src={member.avatarUrl} size="xl" muted={savedLocked} />
            </div>

            <div className="text-center">
              <p className="truncate text-body font-semibold text-[#09090B]">{name}</p>
              <p className="mt-0.5 truncate text-xs text-[#71717A]">{member.email ?? "—"}</p>
            </div>

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("detail.account")}</h2>
              <div className="mt-3 space-y-2.5">
                <InfoRow label={t("detail.email")}>
                  {member.email ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="break-all text-xs">{member.email}</span>
                      <AdminTooltip content={copiedKey === "email" ? t("detail.copied") : t("detail.copy")}>
                        <button
                          type="button"
                          onClick={() => copyText("email", member.email!)}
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
                <InfoRow label={t("detail.phone")}>
                  {member.phone ? (
                    <span className="inline-flex items-center gap-1.5">
                      <a href={`tel:${member.phone}`} className="font-mono text-xs hover:underline">
                        {member.phone}
                      </a>
                      <AdminTooltip content={copiedKey === "phone" ? t("detail.copied") : t("detail.copy")}>
                        <button
                          type="button"
                          onClick={() => copyText("phone", member.phone!)}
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
                <InfoRow label={t("detail.createdAt")}>{day(member.createdAt)}</InfoRow>
                <InfoRow label={t("detail.lastLogin")}>
                  {member.lastLoginAt ? relative(member.lastLoginAt) : t("neverLoggedIn")}
                </InfoRow>
                {member.permissionsUpdatedAt && (
                  <InfoRow label={t("detail.permissionsUpdatedAt")}>{relative(member.permissionsUpdatedAt)}</InfoRow>
                )}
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

            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-4">
              <Link
                href="/admin/settings/permissions"
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <span className="flex items-center gap-2">
                  <Shield size={14} className="text-[#71717A]" aria-hidden />
                  {t("detail.allPermissions")}
                </span>
                <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
              </Link>
            </div>
          </section>
          </aside>
        </AdminRightRailSlot>
      </div>

      {resetOpen && <ResetStaffPasswordDialog staff={member} onClose={() => setResetOpen(false)} />}
    </>
  );
}
