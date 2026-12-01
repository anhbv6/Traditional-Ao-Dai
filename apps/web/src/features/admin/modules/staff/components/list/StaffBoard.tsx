"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Eye, KeyRound, Lock, LockOpen, MoreHorizontal, ShieldCheck, UserCog } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDataTable,
  AdminFilterSelect,
  AdminListPanel,
  AdminStatusText,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { useStaffActions } from "../../hooks/useStaffActions";
import { type StaffBoardData, type StaffRow } from "../../types/staff.types";
import { LockStaffDialog, PermissionSummary, StaffAvatar } from "../shared/StaffParts";

const CreateStaffDialog = dynamic(() => import("../shared/CreateStaffDialog").then((m) => m.CreateStaffDialog));
const ResetStaffPasswordDialog = dynamic(() => import("../shared/ResetStaffPasswordDialog").then((m) => m.ResetStaffPasswordDialog));

const STATUS_TABS = ["ALL", "ACTIVE", "NO_PERMISSION", "LOCKED"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

/**
 * Màn Nhân sự: dùng chung AdminListPanel, AdminTabs (trạng thái), AdminFilterSelect (lọc quyền) và AdminDataTable (có phân trang).
 * Sửa chi tiết quyền ở hồ sơ từng người hoặc chỉnh hàng loạt tại Cấu hình › Phân quyền.
 */
export function StaffBoard({ data }: { data: StaffBoardData }) {
  const t = useTranslations("AdminPage.staff");
  const tPage = useTranslations("AdminPage.pages.staff");
  const format = useFormatter();
  const router = useRouter();
  const [prevData, setPrevData] = useState(data);
  const [staff, setStaff] = useState(data.staff);
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const [permissionFilter, setPermissionFilter] = useState<"ALL" | Permission>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [creating, setCreating] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffRow | null>(null);
  const [lockTarget, setLockTarget] = useState<StaffRow | null>(null);

  if (prevData !== data) {
    setPrevData(data);
    setStaff(data.staff);
  }

  const { setActive } = useStaffActions((patch) => {
    setStaff((prev) => prev.map((member) => (member.id === patch.id ? { ...member, ...patch } : member)));
    setLockTarget(null);
  });

  const nameOf = (member: StaffRow) => member.name || member.email || t("unnamed");
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(data.now));
  const matchesStatus = (member: StaffRow, tab: StatusTab) =>
    tab === "ALL" || (tab === "NO_PERMISSION" ? member.permissions.length === 0 : member.status === tab);

  const keyword = search.trim().toLowerCase();
  const digits = keyword.replace(/\D/g, "");
  const rows = staff.filter(
    (member) =>
      (!keyword ||
        [member.name ?? "", member.email ?? ""].some((value) => value.toLowerCase().includes(keyword)) ||
        (digits.length >= 3 && (member.phone ?? "").replace(/\D/g, "").includes(digits))) &&
      matchesStatus(member, statusTab) &&
      (permissionFilter === "ALL" || member.permissions.includes(permissionFilter))
  );

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const menuItems = (member: StaffRow): AppMenuEntry[] => [
    { key: "view", label: t("menu.view"), icon: Eye, href: `/admin/staff/${member.id}` },
    { key: "reset", label: t("resetPassword"), icon: KeyRound, onSelect: () => setResetTarget(member) },
    ...(member.id !== data.currentUserId
      ? [
          { type: "separator" as const, key: "sep" },
          {
            key: "lock",
            label: member.status === "LOCKED" ? t("menu.unlock") : t("menu.lock"),
            icon: member.status === "LOCKED" ? LockOpen : Lock,
            tone: member.status === "LOCKED" ? ("default" as const) : ("danger" as const),
            onSelect: () => setLockTarget(member),
          },
        ]
      : []),
  ];

  const memberCell = (member: StaffRow) => (
    <div className="flex min-w-0 items-center gap-3">
      <StaffAvatar name={nameOf(member)} src={member.avatarUrl} muted={member.status === "LOCKED"} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <Link href={`/admin/staff/${member.id}`} className="truncate font-medium text-[#09090B] hover:underline">
            {nameOf(member)}
          </Link>
          {member.id === data.currentUserId && (
            <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
              {t("you")}
            </span>
          )}
        </div>
        {(member.email || member.phone) && (
          <p className="mt-0.5 truncate text-xs text-[#71717A]">
            {member.email}
            {member.email && member.phone && " · "}
            {member.phone && <span className="font-mono text-2xs">{member.phone}</span>}
          </p>
        )}
      </div>
    </div>
  );

  const activityCell = (member: StaffRow) => (
    <div className="whitespace-nowrap">
      <p className={cn("text-sm", member.lastLoginAt ? "text-[#09090B]" : "text-[#A1A1AA]")}>
        {member.lastLoginAt ? t("lastLogin", { time: relative(member.lastLoginAt) }) : t("neverLoggedIn")}
      </p>
      <p className={cn("mt-0.5 text-xs tabular-nums", member.activity30d > 0 ? "text-[#71717A]" : "text-[#A1A1AA]")}>
        {t("activity30d", { count: member.activity30d })}
      </p>
    </div>
  );

  const statusCell = (member: StaffRow) => (
    <AdminStatusText tone={member.status === "LOCKED" ? "danger" : "success"}>
      {member.status === "LOCKED" ? t("locked") : t("active")}
    </AdminStatusText>
  );

  const columns: AdminTableColumn<StaffRow>[] = [
    { key: "member", header: t("columns.staff"), cell: memberCell },
    {
      key: "permissions",
      header: t("columns.permissions"),
      className: "hidden @3xl:table-cell",
      cell: (member) => <PermissionSummary permissions={member.permissions} className="text-sm" />,
    },
    { key: "activity", header: t("columns.activity"), className: "w-52", cell: activityCell },
    { key: "status", header: t("columns.status"), className: "hidden w-32 @2xl:table-cell", cell: statusCell },
  ];

  return (
    <>
      <AdminListPanel
        icon={UserCog}
        title={tPage("title")}
        description={tPage("description")}
        actions={
          <Link href="/admin/settings/permissions" className={ADMIN_SECONDARY_BUTTON_CLASS}>
            <ShieldCheck size={15} aria-hidden />
            {t("permissionsLink")}
          </Link>
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
        action={{ label: t("create"), onClick: () => setCreating(true) }}
        filters={
          <AdminFilterSelect
            label={t("filter.permission")}
            value={permissionFilter}
            onChange={(value) => {
              setPermissionFilter(value);
              setPage(1);
            }}
            options={[
              { value: "ALL" as const, label: t("filter.allPermissions") },
              ...STAFF_PERMISSIONS.map((permission) => ({ value: permission, label: t(`permissions.${permission}`) })),
            ]}
            className="w-full sm:w-64"
          />
        }
      />

      <AdminTabs
        value={statusTab}
        onValueChange={(next) => {
          setStatusTab(next as StatusTab);
          setPage(1);
        }}
      >
        <AdminTabsList aria-label={t("tabsLabel")}>
          {STATUS_TABS.map((value) => {
            const count = staff.filter((member) => matchesStatus(member, value)).length;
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
                {t(`filter.option.${value}`)}
              </AdminTabsTrigger>
            );
          })}
        </AdminTabsList>
      </AdminTabs>

      <AdminDataTable
        rows={rows}
        columns={columns}
        getRowId={(member) => member.id}
        rowActions={(member) => (
          <AppMenu
            tone="admin"
            width={232}
            align="end"
            sideOffset={4}
            items={menuItems(member)}
            trigger={
              <button type="button" aria-label={t("menu.label", { name: nameOf(member) })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                <MoreHorizontal size={18} />
              </button>
            }
          />
        )}
        actionsLabel={t("columns.actions")}
        minWidth={480}
        empty={staff.length === 0 ? t("empty.title") : t("noResults")}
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
        mobileRow={(member) => (
          <div className="space-y-2">
            {memberCell(member)}
            <div className="space-y-1.5 pl-12 text-xs">
              <PermissionSummary permissions={member.permissions} />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#71717A]">
                {statusCell(member)}
                <span>{member.lastLoginAt ? t("lastLogin", { time: relative(member.lastLoginAt) }) : t("neverLoggedIn")}</span>
                <span className="tabular-nums">{t("activity30d", { count: member.activity30d })}</span>
              </div>
            </div>
          </div>
        )}
      />

      {creating && <CreateStaffDialog open onOpenChange={setCreating} onCreated={() => router.refresh()} />}
      {resetTarget && <ResetStaffPasswordDialog staff={resetTarget} onClose={() => setResetTarget(null)} />}
      {lockTarget && (
        <LockStaffDialog
          name={nameOf(lockTarget)}
          locking={lockTarget.status !== "LOCKED"}
          pending={setActive.isPending}
          onOpenChange={(open) => !open && setLockTarget(null)}
          onConfirm={() => setActive.mutate({ userId: lockTarget.id, isActive: lockTarget.status === "LOCKED" })}
        />
      )}
    </>
  );
}
