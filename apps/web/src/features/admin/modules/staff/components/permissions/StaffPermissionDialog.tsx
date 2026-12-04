"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { AdminDialog } from "@/features/admin/core/ui";
import { type StaffRow } from "../../types/staff.types";
import { StaffAvatar } from "../shared/StaffParts";

export function StaffPermissionDialog({ member, onClose }: { member: StaffRow | null; onClose: () => void }) {
  const t = useTranslations("AdminPage.rolePermissions.staffDialog");
  const tStaff = useTranslations("AdminPage.staff");
  if (!member) return null;
  const name = member.name || member.email || tStaff("unnamed");
  return (
    <AdminDialog open onOpenChange={(open) => !open && onClose()} title={t("title")} size="lg">
      <div>
        <div className="flex items-center gap-3 pb-5">
          <StaffAvatar name={name} src={member.avatarUrl} muted={member.status === "LOCKED"} />
          <div className="min-w-0"><p className="truncate text-base font-semibold text-[#09090B]">{name}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-[#71717A]"><span className={member.status === "LOCKED" ? "size-1.5 rounded-full bg-rose-500" : "size-1.5 rounded-full bg-emerald-500"} />{tStaff(member.status === "LOCKED" ? "locked" : "active")}</p></div>
        </div>
        <dl className="grid gap-x-8 gap-y-4 border-t border-dashed border-[#E4E4E7] py-5 text-sm sm:grid-cols-2">
          <div className="min-w-0"><dt className="text-xs text-[#71717A]">{t("email")}</dt><dd className="mt-1 break-all text-[#09090B]">{member.email || "-"}</dd></div>
          <div><dt className="text-xs text-[#71717A]">{t("phone")}</dt><dd className="mt-1 text-[#09090B]">{member.phone || "-"}</dd></div>
        </dl>
        <section className="border-t border-dashed border-[#E4E4E7] pt-5">
          <div className="flex items-baseline justify-between gap-3"><h3 className="text-sm font-semibold text-[#09090B]">{t("permissions")}</h3><span className="text-xs tabular-nums text-[#71717A]">{t("count", { count: member.permissions.length })}</span></div>
          {member.permissions.length ? <ul className="mt-2 divide-y divide-dashed divide-[#F4F4F5]">{member.permissions.map((permission) => <li key={permission} className="flex items-center gap-2.5 py-2.5 text-sm text-[#3F3F46]"><Check size={15} className="shrink-0 text-[#71717A]" />{tStaff(`permissions.${permission}`)}</li>)}</ul> : <p className="mt-3 text-sm text-[#71717A]">{t("empty")}</p>}
        </section>
      </div>
    </AdminDialog>
  );
}
