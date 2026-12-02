"use client";

import { Eye, LayoutDashboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AdminDialog, AdminFilterSelect } from "@/features/admin/core/ui";
import { getAdminNavEntries, type AdminNavLink } from "@/features/admin/core/layout";
import { ADMIN_ACTION_ACCESS, canAccess, type Permission } from "../../../../core/session/permissions";
import { type StaffRow } from "../../types/staff.types";

/** Khối ở màn Tổng quan và quyền mở nó (AGENTS.md §8 — mỗi khối theo quyền) */
const DASHBOARD_BLOCKS = [
  { key: "revenue", rule: ADMIN_ACTION_ACCESS.viewReports },
  { key: "inventory", rule: ADMIN_ACTION_ACCESS.manageInventory },
  { key: "tailoring", rule: ADMIN_ACTION_ACCESS.updateTailoring },
  { key: "orders", rule: ADMIN_ACTION_ACCESS.viewDashboardOrders },
] as const;

interface PermissionPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: StaffRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Bộ quyền đang soạn của một người */
  draftOf: (member: StaffRow) => Permission[];
}

/**
 * Dialog "Xem như nhân viên": xem nhanh các màn hình và khối Tổng quan mà nhân viên được chọn sẽ thấy
 * với bộ quyền nháp hiện tại (chỉ mở khi cần kiểm tra, giúp bảng phân quyền chính gọn gàng).
 */
export function PermissionPreviewDialog({
  open,
  onOpenChange,
  staff,
  selectedId,
  onSelect,
  draftOf,
}: PermissionPreviewDialogProps) {
  const t = useTranslations("AdminPage.rolePermissions");
  const tStaff = useTranslations("AdminPage.staff");
  const tNav = useTranslations("AdminPage.nav");
  const member = staff.find((item) => item.id === selectedId) ?? staff[0];

  if (!member) return null;

  const nameOf = (item: StaffRow) => item.name || item.email || tStaff("unnamed");
  const draft = { role: "STAFF", permissions: draftOf(member) };
  const current = { role: "STAFF", permissions: member.permissions };
  const entries = getAdminNavEntries(null, draft, (key) => tNav(key));
  const currentKeys = new Set(
    getAdminNavEntries(null, current, (key) => tNav(key)).flatMap((entry) =>
      entry.type === "group" ? entry.children.map((child) => child.key) : [entry.key]
    )
  );
  const draftKeys = new Set(
    entries.flatMap((entry) => (entry.type === "group" ? entry.children.map((child) => child.key) : [entry.key]))
  );
  const lost = [...currentKeys].filter((key) => !draftKeys.has(key));

  const pillClass = (link: AdminNavLink) =>
    !currentKeys.has(link.key)
      ? "border-emerald-200 bg-emerald-50 font-medium text-emerald-700"
      : "border-[#E4E4E7] bg-white text-[#3F3F46]";

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={Eye}
      title={t("preview.title")}
      description={t("preview.description")}
      size="lg"
    >
      <div className="space-y-4">
        <AdminFilterSelect
          label={t("preview.as")}
          value={member.id}
          onChange={onSelect}
          options={staff.map((item) => ({ value: item.id, label: nameOf(item) }))}
          className="w-full"
        />

        {member.status === "LOCKED" && (
          <p className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-700">
            {t("preview.locked")}
          </p>
        )}

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-[#71717A]">{t("preview.menu", { count: draftKeys.size })}</p>
          <nav aria-label={t("preview.menuLabel", { name: nameOf(member) })} className="space-y-3">
            {entries.some((entry) => entry.type === "link") && (
              <div className="flex flex-wrap gap-1.5">
                {entries
                  .filter((entry) => entry.type === "link")
                  .map((entry) => {
                    const Icon = entry.icon ?? LayoutDashboard;
                    return (
                      <span
                        key={entry.key}
                        className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs", pillClass(entry))}
                      >
                        <Icon size={12} aria-hidden />
                        {entry.label}
                      </span>
                    );
                  })}
              </div>
            )}

            <div className="space-y-2.5">
              {entries
                .filter((entry) => entry.type === "group")
                .map((group) => {
                  const Icon = group.icon ?? LayoutDashboard;
                  return (
                    <div key={group.key} className="border-t border-dashed border-[#E4E4E7] pt-2.5">
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                        <Icon size={12} aria-hidden />
                        {group.label}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {group.children.map((child) => (
                          <span
                            key={child.key}
                            className={cn("rounded-md border px-2 py-0.5 text-xs", pillClass(child))}
                          >
                            {!currentKeys.has(child.key) && "+ "}
                            {child.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          </nav>

          {lost.length > 0 && (
            <p className="text-xs text-rose-700">{t("preview.lost", { names: lost.map((key) => tNav(key)).join(", ") })}</p>
          )}
        </div>

        <div className="border-t border-dashed border-[#E4E4E7] pt-4">
          <p className="mb-2 text-xs font-medium text-[#71717A]">{t("preview.dashboard")}</p>
          <ul className="grid grid-cols-2 gap-2">
            {DASHBOARD_BLOCKS.map((block) => {
              const visible = canAccess(draft, block.rule);
              const wasVisible = canAccess(current, block.rule);
              return (
                <li
                  key={block.key}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs",
                    visible && !wasVisible
                      ? "border-emerald-200 bg-emerald-50 font-medium text-emerald-700"
                      : !visible && wasVisible
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : visible
                          ? "border-[#E4E4E7] bg-white text-[#09090B]"
                          : "border-[#F4F4F5] bg-[#FAFAFA] text-[#A1A1AA]"
                  )}
                >
                  {t(`preview.block.${block.key}`)}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </AdminDialog>
  );
}
