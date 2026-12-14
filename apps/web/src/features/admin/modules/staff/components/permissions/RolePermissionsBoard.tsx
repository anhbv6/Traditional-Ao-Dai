"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  MoreHorizontal,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  UserRound,
  Wand2,
} from "lucide-react";
import { pickLocalized } from "@repo/shared";
import { useLocale, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminCheckbox,
  AdminDataTable,
  AdminDialog,
  AdminInfoTip,
  AdminListPanel,
  AdminSearchInput,
  AdminTabs,
  AdminTabsContent,
  AdminTabsList,
  AdminTabsTrigger,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { updateStaffPermissionsBatchAction } from "../../actions/staff.actions";
import { type RolePermissionsData, type StaffRow } from "../../types/staff.types";
import { modulesForPermission } from "../../utils/permissionScope";
import {
  ROLE_TEMPLATES,
  normalizePermissions,
  samePermissions,
  type RoleTemplateMatchCandidate,
} from "../../utils/roleTemplates";
import { StaffAvatar } from "../shared/StaffParts";
import { PermissionHistory } from "./PermissionHistory";
import { RoleTemplatesBoard } from "./RoleTemplatesBoard";

const CreateStaffDialog = dynamic(() => import("../dialog/CreateStaffDialog").then((m) => m.CreateStaffDialog));

const ROW_FILTERS = ["ALL", "CHANGED", "NONE", "LOCKED"] as const;
type RowFilter = (typeof ROW_FILTERS)[number];

/**
 * Cấu hình › Phân quyền:
 * - Bố cục 3 tab gọn: "Bảng phân quyền" (lọc + tìm kiếm + ma trận nhân viên × 5 quyền), "Lịch sử thay đổi" và "Vai trò mẫu".
 * - Bấm tên nhân sự hoặc chọn "Mở hồ sơ" trong menu ⋯ để chuyển sang màn chi tiết nhân sự.
 * - Tiêu đề cột quyền hiển thị 1 dòng (tên quyền + tooltip ⓘ chứa phạm vi và số người đang giữ).
 */
export function RolePermissionsBoard({ data }: { data: RolePermissionsData }) {
  const locale = useLocale();
  const contentLocale = locale === "en" ? "en" : "vi";
  const t = useTranslations("AdminPage.rolePermissions");
  const tStaff = useTranslations("AdminPage.staff");
  const tPage = useTranslations("AdminPage.pages.rolePermissions");
  const tNav = useTranslations("AdminPage.nav");
  const notify = useNotify();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"matrix" | "history" | "templates">("matrix");
  const [drafts, setDrafts] = useState<Record<string, Permission[]>>({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RowFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [creatingTemplate, setCreatingTemplate] = useState(false);

  const draftOf = (member: StaffRow) => drafts[member.id] ?? member.permissions;
  const isChanged = (member: StaffRow) => member.id in drafts && !samePermissions(drafts[member.id]!, member.permissions);
  const changed = data.staff.filter(isChanged);
  const nameOf = (member: StaffRow) => member.name || member.email || tStaff("unnamed");

  const setDraft = (member: StaffRow, permissions: Permission[]) =>
    setDrafts((current) => {
      const next = { ...current };
      if (samePermissions(permissions, member.permissions)) delete next[member.id];
      else next[member.id] = normalizePermissions(permissions);
      return next;
    });
  const toggle = (member: StaffRow, permission: Permission, checked: boolean) => {
    const current = draftOf(member);
    setDraft(member, checked ? [...current, permission] : current.filter((item) => item !== permission));
  };

  const matchesFilter = (member: StaffRow, tab: RowFilter) =>
    tab === "ALL" || (tab === "CHANGED" ? isChanged(member) : tab === "NONE" ? draftOf(member).length === 0 : member.status === "LOCKED");

  const keyword = search.trim().toLowerCase();
  const digits = keyword.replace(/\D/g, "");
  const matchesKeyword = (member: StaffRow) =>
    !keyword ||
    [member.name ?? "", member.email ?? ""].some((value) => value.toLowerCase().includes(keyword)) ||
    (digits.length >= 3 && (member.phone ?? "").replace(/\D/g, "").includes(digits));

  const keywordMatched = data.staff.filter(matchesKeyword);
  const rows = keywordMatched.filter((member) => matchesFilter(member, filter));
  const countByRowFilter = (tab: RowFilter) => keywordMatched.filter((member) => matchesFilter(member, tab)).length;

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const active = data.staff.filter((member) => member.status === "ACTIVE");
  const holders = (permission: Permission) => active.filter((member) => draftOf(member).includes(permission)).length;

  const save = useMutation({
    mutationFn: () =>
      updateStaffPermissionsBatchAction({
        changes: changed.map((member) => ({ userId: member.id, permissions: draftOf(member), expectedPermissions: member.permissions })),
      }),
    onSuccess: (res) => {
      if (!res.success) {
        if (res.error === "STAFF_PERMISSION_CONFLICT") {
          setReviewing(false);
          setConflicted(true);
        }
        return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED");
      }
      notify.success(t("toast.saved", { count: res.data.length }));
      setReviewing(false);
      setDrafts({});
      setSelected(new Set());
      router.refresh();
    },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });

  const templates: readonly (RoleTemplateMatchCandidate & { name?: string; nameEn?: string | null })[] =
    data.templates.length > 0 ? data.templates : ROLE_TEMPLATES;

  const templateLabel = (template: RoleTemplateMatchCandidate & { name?: string; nameEn?: string | null }) => {
    if (template.name) return pickLocalized({ name: template.name, nameEn: template.nameEn ?? null }, "name", contentLocale);
    return t(`template.${template.code ?? template.key}.name`);
  };

  const templateItems = (apply: (permissions: Permission[]) => void): AppMenuEntry[] =>
    templates.map((template) => ({
      key: `tpl-${template.code ?? template.key}`,
      label: templateLabel(template),
      description: template.permissions.map((permission) => tStaff(`permissionShort.${permission}`)).join(" · "),
      icon: Wand2,
      onSelect: () => apply([...template.permissions]),
    }));

  const rowMenu = (member: StaffRow): AppMenuEntry[] => [
    { key: "profile", label: t("menu.profile"), icon: UserRound, href: `/admin/staff/${member.id}` },
    { type: "label", key: "tpl-label", label: t("menu.applyTemplate") },
    ...templateItems((permissions) => setDraft(member, permissions)),
    { type: "separator", key: "sep" },
    { key: "all", label: t("menu.grantAll"), icon: ShieldPlus, onSelect: () => setDraft(member, [...STAFF_PERMISSIONS]) },
    { key: "none", label: t("menu.revokeAll"), icon: ShieldOff, tone: "danger", onSelect: () => setDraft(member, []) },
    ...(isChanged(member)
      ? [{ key: "reset", label: t("menu.reset"), icon: RotateCcw, onSelect: () => setDraft(member, member.permissions) } satisfies AppMenuEntry]
      : []),
  ];

  const scope = (permission: Permission) => {
    const modules = modulesForPermission(permission);
    return modules.length > 0 ? modules.map((module) => tNav(module)).join(", ") : tStaff("detail.opensReports");
  };

  const memberCell = (member: StaffRow) => {
    const draft = draftOf(member);
    const warnings: string[] = [];
    if (member.status === "LOCKED") warnings.push(t("row.locked"));
    if (draft.length === 0) warnings.push(t("row.none"));
    if (isChanged(member)) warnings.push(t("row.changed"));

    return (
      <div className="flex min-w-0 items-center gap-3">
        <StaffAvatar name={nameOf(member)} src={member.avatarUrl} muted={member.status === "LOCKED"} />
        <div className="flex min-w-0 items-center gap-1.5">
          <Link
            href={`/admin/staff/${member.id}`}
            className="block max-w-full truncate text-left font-medium text-[#09090B] hover:underline"
          >
            {nameOf(member)}
          </Link>
          {warnings.length > 0 && <AdminInfoTip content={warnings.join(" · ")} />}
        </div>
      </div>
    );
  };

  /** Ô quyền: nền xanh = sắp cấp thêm, nền đỏ = sắp thu hồi (chưa lưu) */
  const permissionCell = (member: StaffRow, permission: Permission) => {
    const now = draftOf(member).includes(permission);
    const was = member.permissions.includes(permission);
    return (
      <span
        className={cn(
          "mx-auto flex size-9 items-center justify-center rounded-lg",
          now && !was && "bg-emerald-50 ring-1 ring-emerald-200",
          !now && was && "bg-rose-50 ring-1 ring-rose-200"
        )}
      >
        <AdminCheckbox
          checked={now}
          disabled={save.isPending}
          onChange={(checked) => toggle(member, permission, checked)}
          label={`${tStaff(`permissions.${permission}`)} — ${nameOf(member)}`}
        />
      </span>
    );
  };

  const columns: AdminTableColumn<StaffRow>[] = [
    { key: "member", header: tStaff("columns.staff"), cell: memberCell },
    ...STAFF_PERMISSIONS.map((permission) => {
      const count = holders(permission);
      return {
        key: permission,
        header: (
          <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
            <span>{tStaff(`permissionShort.${permission}`)}</span>
            {active.length > 0 && count === 0 && <span className="size-1.5 rounded-full bg-rose-500" aria-hidden />}
            <AdminInfoTip content={`${tStaff("detail.opens")} ${scope(permission)}`} />
          </span>
        ),
        className: "w-28 text-center xl:w-32",
        cell: (member: StaffRow) => permissionCell(member, permission),
      };
    }),
  ];

  return (
    <>
      <AdminListPanel
        icon={ShieldCheck}
        title={tPage("title")}
        description={tPage("description")}
        toolbarPlacement="inline"
        actions={
          activeTab === "matrix" ? (
            <AdminButton variant="primary" onClick={() => setCreatingStaff(true)}>
              {tStaff("create")}
            </AdminButton>
          ) : activeTab === "templates" ? (
            <AdminButton variant="primary" onClick={() => setCreatingTemplate(true)}>
              {t("templates.create")}
            </AdminButton>
          ) : undefined
        }
      />

      <AdminTabs value={activeTab} onValueChange={(next) => setActiveTab(next as "matrix" | "history" | "templates")}>
        <AdminTabsList aria-label={t("tabsLabel")}>
          <AdminTabsTrigger
            value="matrix"
            badge={<span className="font-mono text-xs tabular-nums text-[#71717A]">{data.staff.length}</span>}
          >
            {t("tabs.matrix")}
          </AdminTabsTrigger>
          <AdminTabsTrigger
            value="history"
            badge={<span className="font-mono text-xs tabular-nums text-[#71717A]">{data.history.length}</span>}
          >
            {t("tabs.history")}
          </AdminTabsTrigger>
          <AdminTabsTrigger
            value="templates"
            badge={<span className="font-mono text-xs tabular-nums text-[#71717A]">{data.templates.length}</span>}
          >
            {t("templates.tab")}
          </AdminTabsTrigger>
        </AdminTabsList>

        <AdminTabsContent value="matrix" className="space-y-4">
          {conflicted && (
            <div role="alert" className={cn(ADMIN_CARD_CLASS, "flex flex-wrap items-center gap-3 border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900")}>
              <AlertTriangle size={16} aria-hidden />
              <p className="flex-1">{t("conflict.description")}</p>
              <AdminButton variant="secondary" onClick={() => { setDrafts({}); setConflicted(false); router.refresh(); }}>
                {t("conflict.reload")}
              </AdminButton>
            </div>
          )}

          <div className="space-y-5">
            <div className="min-w-0">
              <AdminDataTable
                rows={rows}
                columns={columns}
                getRowId={(member) => member.id}
                minWidth={720}
                actionsLabel={t("column.actions")}
                empty={data.staff.length === 0 ? tStaff("empty.title") : tStaff("noResults")}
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
                selection={{
                  selectedIds: selected,
                  onChange: setSelected,
                  selectAllLabel: t("bulk.selectAll"),
                  rowLabel: (member) => nameOf(member),
                  summary: (count) => t("bulk.summary", { count }),
                  actions: (
                    <>
                      <AppMenu
                        nativeButton
                        tone="admin"
                        width={260}
                        align="end"
                        items={templateItems((permissions) => {
                          data.staff.filter((member) => selected.has(member.id)).forEach((member) => setDraft(member, permissions));
                          setSelected(new Set());
                        })}
                        trigger={
                          <AdminButton variant="secondary" icon={<Wand2 size={15} aria-hidden />}>
                            {t("bulk.template")}
                          </AdminButton>
                        }
                      />
                      <AdminButton
                        variant="secondary"
                        icon={<ShieldOff size={15} aria-hidden />}
                        onClick={() => {
                          data.staff.filter((member) => selected.has(member.id)).forEach((member) => setDraft(member, []));
                          setSelected(new Set());
                        }}
                      >
                        {t("bulk.revoke")}
                      </AdminButton>
                    </>
                  ),
                }}
                rowActions={(member) => (
                  <AppMenu
                    tone="admin"
                    width={260}
                    align="end"
                    items={rowMenu(member)}
                    trigger={
                      <button type="button" aria-label={t("menu.label", { name: nameOf(member) })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                        <MoreHorizontal size={18} />
                      </button>
                    }
                  />
                )}
                mobileRow={(member) => (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">{memberCell(member)}</div>
                      <AppMenu
                        nativeButton
                        tone="admin"
                        width={260}
                        align="end"
                        items={rowMenu(member)}
                        trigger={
                          <button type="button" aria-label={t("menu.label", { name: nameOf(member) })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                            <MoreHorizontal size={18} />
                          </button>
                        }
                      />
                    </div>
                    <ul className="grid grid-cols-2 gap-1.5">
                      {STAFF_PERMISSIONS.map((permission) => {
                        const now = draftOf(member).includes(permission);
                        const was = member.permissions.includes(permission);
                        return (
                          <li key={permission}>
                            <label
                              className={cn(
                                "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs text-[#3F3F46] sm:text-sm",
                                now && !was ? "border-emerald-200 bg-emerald-50" : !now && was ? "border-rose-200 bg-rose-50" : "border-[#E4E4E7]"
                              )}
                            >
                              <AdminCheckbox
                                checked={now}
                                disabled={save.isPending}
                                onChange={(checked) => toggle(member, permission, checked)}
                                label={tStaff(`permissions.${permission}`)}
                              />
                              <span className="min-w-0 truncate leading-tight">{tStaff(`permissionShort.${permission}`)}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              />
            </div>

            <AdminRightRailSlot>
              <aside className={cn(ADMIN_CARD_CLASS, "w-full divide-y divide-dashed divide-[#E4E4E7]")}>
              <div className="p-4">
                <h3 className="text-xs font-semibold text-[#71717A]">{t("matrixPanel.searchTitle")}</h3>
                <AdminSearchInput
                  value={search}
                  onChange={(value) => {
                    setSearch(value);
                    setPage(1);
                  }}
                  placeholder={tStaff("searchPlaceholder")}
                  className="mt-2.5"
                />
              </div>

              <div className="p-4">
                <h3 className="text-xs font-semibold text-[#71717A]">{t("matrixPanel.filterTitle")}</h3>
                <ul className="mt-2.5 space-y-1">
                  {ROW_FILTERS.map((value) => {
                    const activeRow = filter === value;
                    return (
                      <li key={value}>
                        <button
                          type="button"
                          onClick={() => {
                            setFilter(value);
                            setPage(1);
                          }}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                            activeRow
                              ? "bg-[#F4F4F5] font-medium text-[#09090B]"
                              : "text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                          )}
                        >
                          <span className="truncate">{t(`filter.${value}`)}</span>
                          <span className="font-mono text-xs tabular-nums text-[#71717A]">
                            {countByRowFilter(value)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="p-4">
                <h3 className="text-xs font-semibold text-[#71717A]">{t("matrixPanel.legendTitle")}</h3>
                <ul className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52525B]">
                  <li className="flex items-center gap-1.5">
                    <span className="size-3 rounded border border-emerald-200 bg-emerald-50" aria-hidden />
                    {t("matrixPanel.legendGrant")}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="size-3 rounded border border-rose-200 bg-rose-50" aria-hidden />
                    {t("matrixPanel.legendRevoke")}
                  </li>
                </ul>
              </div>
              </aside>
            </AdminRightRailSlot>
          </div>
        </AdminTabsContent>

        <AdminTabsContent value="history">
          <PermissionHistory history={data.history} now={data.now} />
        </AdminTabsContent>

        <AdminTabsContent value="templates">
          <RoleTemplatesBoard
            templates={data.templates}
            creating={creatingTemplate}
            onCreateClose={() => setCreatingTemplate(false)}
          />
        </AdminTabsContent>
      </AdminTabs>

      {creatingStaff && <CreateStaffDialog open onOpenChange={setCreatingStaff} onCreated={() => router.refresh()} />}

      {/* Thanh lưu: chỉ hiện khi có người đổi quyền */}
      {changed.length > 0 && (
        <div className="sticky bottom-4 z-20">
          <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-2xl border border-[#E4E4E7] bg-white/95 px-4 py-3 shadow-[0_16px_40px_-20px_rgba(9,9,11,0.45)] backdrop-blur">
            <span className="mr-auto text-sm text-[#3F3F46]">{t("bar.summary", { count: changed.length })}</span>
            <AdminButton variant="secondary" disabled={save.isPending} onClick={() => setDrafts({})}>
              {t("bar.discard")}
            </AdminButton>
            <AdminButton variant="primary" disabled={save.isPending || conflicted} onClick={() => setReviewing(true)}>
              {t("bar.review")}
            </AdminButton>
          </div>
        </div>
      )}

      {reviewing && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !save.isPending && setReviewing(false)}
          title={t("review.title", { count: changed.length })}
          description={t("review.description")}
          size="lg"
          footer={
            <>
              <button type="button" disabled={save.isPending} onClick={() => setReviewing(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("review.back")}
              </button>
              <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
                {save.isPending ? t("review.saving") : t("review.confirm")}
              </button>
            </>
          }
        >
          <ul className="divide-y divide-dashed divide-[#E4E4E7]">
            {changed.map((member) => {
              const draft = draftOf(member);
              const added = draft.filter((permission) => !member.permissions.includes(permission));
              const removed = member.permissions.filter((permission) => !draft.includes(permission));
              return (
                <li key={member.id} className="flex items-start gap-3 py-3 first:pt-0">
                  <StaffAvatar name={nameOf(member)} src={member.avatarUrl} muted={member.status === "LOCKED"} />
                  <div className="min-w-0">
                    <Link href={`/admin/staff/${member.id}`} className="font-medium text-[#09090B] hover:underline">
                      {nameOf(member)}
                    </Link>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {added.map((permission) => (
                        <span key={permission} className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                          + {tStaff(`permissions.${permission}`)}
                        </span>
                      ))}
                      {removed.map((permission) => (
                        <span key={permission} className="rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-700">
                          − {tStaff(`permissions.${permission}`)}
                        </span>
                      ))}
                    </p>
                    {draft.length === 0 && <p className="mt-1 text-xs text-amber-700">{t("review.becomesEmpty")}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs leading-relaxed text-[#52525B]">{t("review.effect")}</p>
        </AdminDialog>
      )}
    </>
  );
}
