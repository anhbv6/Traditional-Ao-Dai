"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  Eye,
  MoreHorizontal,
  Plus,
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
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminCheckbox,
  AdminDataTable,
  AdminDialog,
  AdminFilterSelect,
  AdminInfoTip,
  AdminListPanel,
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
  matchTemplate,
  normalizePermissions,
  samePermissions,
  type RoleTemplateMatchCandidate,
} from "../../utils/roleTemplates";
import { StaffAvatar } from "../shared/StaffParts";
import { PermissionHistory } from "./PermissionHistory";
import { StaffPermissionDialog } from "./StaffPermissionDialog";

const CreateStaffDialog = dynamic(() => import("../shared/CreateStaffDialog").then((m) => m.CreateStaffDialog));
const RoleTemplatesManagerDialog = dynamic(() =>
  import("./RoleTemplatesManagerDialog").then((m) => m.RoleTemplatesManagerDialog)
);

const ROW_FILTERS = ["ALL", "CHANGED", "NONE", "LOCKED"] as const;
type RowFilter = (typeof ROW_FILTERS)[number];

/**
 * Cấu hình › Phân quyền:
 * - Bố cục 2 tab sạch gọn: "Bảng phân quyền" (lọc + tìm kiếm + ma trận nhân viên × 5 quyền) và "Lịch sử thay đổi".
 * - "Xem như nhân viên" mở trong dialog khi bấm tên nhân viên, chọn trong menu ⋯ hoặc bấm "Xem thử menu".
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

  const [activeTab, setActiveTab] = useState<"matrix" | "history">("matrix");
  const [drafts, setDrafts] = useState<Record<string, Permission[]>>({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RowFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [previewId, setPreviewId] = useState<string | null>(data.staff[0]?.id ?? null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [manageTemplatesOpen, setManageTemplatesOpen] = useState(false);

  const draftOf = (member: StaffRow) => drafts[member.id] ?? member.permissions;
  const isChanged = (member: StaffRow) => member.id in drafts && !samePermissions(drafts[member.id]!, member.permissions);
  const changed = data.staff.filter(isChanged);
  const nameOf = (member: StaffRow) => member.name || member.email || tStaff("unnamed");

  const openPreview = (memberId?: string) => {
    if (memberId) setPreviewId(memberId);
    setPreviewOpen(true);
  };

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
  const rows = data.staff.filter((member) => {
    const matchesKeyword =
      !keyword ||
      [member.name ?? "", member.email ?? ""].some((value) => value.toLowerCase().includes(keyword)) ||
      (digits.length >= 3 && (member.phone ?? "").replace(/\D/g, "").includes(digits));
    return matchesKeyword && matchesFilter(member, filter);
  });

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  // Quyền không còn ai (đang hoạt động) giữ theo bản nháp → việc đó sẽ dồn hết về Super Admin
  const active = data.staff.filter((member) => member.status === "ACTIVE");
  const holders = (permission: Permission) => active.filter((member) => draftOf(member).includes(permission)).length;
  const orphaned = active.length > 0 ? STAFF_PERMISSIONS.filter((permission) => holders(permission) === 0) : [];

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
    { key: "preview", label: t("staffDialog.title"), icon: Eye, onSelect: () => openPreview(member.id) },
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
    const matchedTemplate = matchTemplate(draft, templates);
    return (
      <div className="flex min-w-0 items-center gap-3">
        <StaffAvatar name={nameOf(member)} src={member.avatarUrl} muted={member.status === "LOCKED"} />
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => openPreview(member.id)}
            className="block max-w-full cursor-pointer truncate text-left font-medium text-[#09090B] hover:underline"
          >
            {nameOf(member)}
          </button>
          <p className="mt-0.5 truncate text-xs text-[#71717A]">
            {member.status === "LOCKED" && <span className="text-rose-600">{t("row.locked")} · </span>}
            {draft.length === 0 ? (
              <span className="text-amber-700">{t("row.none")}</span>
            ) : matchedTemplate ? (
              t("row.template", { name: templateLabel(matchedTemplate) })
            ) : (
              t("row.custom", { count: draft.length })
            )}
            {isChanged(member) && <span className="font-medium text-[#09090B]"> · {t("row.changed")}</span>}
          </p>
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
            <AdminInfoTip
              content={`${tStaff("detail.opens")} ${scope(permission)} · ${t("column.holders", { count, total: active.length })}`}
            />
          </span>
        ),
        className: "w-32 text-center sm:w-36",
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
        actions={
          activeTab === "matrix" ? (
            <>
              <AdminButton variant="secondary" onClick={() => setManageTemplatesOpen(true)}>
                {t("templates.manage")}
              </AdminButton>
              <AdminButton variant="primary" icon={<Plus size={16} />} onClick={() => setCreatingStaff(true)}>
                {tStaff("create")}
              </AdminButton>
            </>
          ) : undefined
        }
        filters={
          activeTab === "matrix" ? (
            <AdminFilterSelect
              label={t("filter.label")}
              value={filter}
              onChange={(next) => {
                setFilter(next as RowFilter);
                setPage(1);
              }}
              options={ROW_FILTERS.map((value) => ({
                value,
                label: t(`filter.${value}`),
              }))}
            />
          ) : undefined
        }
        search={
          activeTab === "matrix"
            ? {
                value: search,
                onChange: (value) => {
                  setSearch(value);
                  setPage(1);
                },
                placeholder: tStaff("searchPlaceholder"),
              }
            : undefined
        }
      />

      <AdminTabs value={activeTab} onValueChange={(next) => setActiveTab(next as "matrix" | "history")}>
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
          {orphaned.length > 0 && (
            <div className={cn(ADMIN_CARD_CLASS, "flex items-start gap-2.5 border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-900 sm:text-sm")}>
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
              <p>{t("orphaned", { names: orphaned.map((permission) => tStaff(`permissionShort.${permission}`)).join(", ") })}</p>
            </div>
          )}

          <AdminDataTable
            rows={rows}
            columns={columns}
            getRowId={(member) => member.id}
            minWidth={840}
            activeRowId={previewOpen ? previewId : null}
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
                            "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm text-[#3F3F46]",
                            now && !was ? "border-emerald-200 bg-emerald-50" : !now && was ? "border-rose-200 bg-rose-50" : "border-[#E4E4E7]"
                          )}
                        >
                          <AdminCheckbox
                            checked={now}
                            disabled={save.isPending}
                            onChange={(checked) => toggle(member, permission, checked)}
                            label={tStaff(`permissions.${permission}`)}
                          />
                          <span className="leading-tight">{tStaff(`permissionShort.${permission}`)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          />
        </AdminTabsContent>

        <AdminTabsContent value="history">
          <PermissionHistory history={data.history} />
        </AdminTabsContent>
      </AdminTabs>

      {creatingStaff && <CreateStaffDialog open onOpenChange={setCreatingStaff} onCreated={() => router.refresh()} />}
      {manageTemplatesOpen && (
        <RoleTemplatesManagerDialog open onOpenChange={setManageTemplatesOpen} templates={data.templates} />
      )}
      <StaffPermissionDialog member={previewOpen ? data.staff.find((member) => member.id === previewId) ?? null : null} onClose={() => setPreviewOpen(false)} />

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
          icon={ShieldCheck}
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
