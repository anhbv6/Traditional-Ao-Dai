"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { pickLocalized } from "@repo/shared";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminDialog,
  AdminField,
  AdminMultiSelect,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { deleteRoleTemplateAction, saveRoleTemplateAction } from "../../actions/staff.actions";
import { type RoleTemplateItem } from "../../types/staff.types";

/** Dialog thêm / sửa vai trò mẫu theo phong cách gọn của dialog Thêm chuyên mục bài viết */
export function RoleTemplateEditorDialog({
  template,
  onClose,
}: {
  template: RoleTemplateItem | null;
  onClose: () => void;
}) {
  const t = useTranslations("AdminPage.rolePermissions.templates");
  const ts = useTranslations("AdminPage.staff");
  const notify = useNotify();
  const router = useRouter();
  const permissionsId = useId();

  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [name, setName] = useState(template?.name ?? "");
  const [nameEn, setNameEn] = useState(template?.nameEn ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [descriptionEn, setDescriptionEn] = useState(template?.descriptionEn ?? "");
  const [permissions, setPermissions] = useState<Permission[]>(template?.permissions ?? []);
  const [showErrors, setShowErrors] = useState(false);

  const isVietnamese = lang === "vi";
  const missingLanguages = ADMIN_CONTENT_LANGS.filter((code) => !(code === "vi" ? name : nameEn).trim());

  const save = useMutation({
    mutationFn: () =>
      saveRoleTemplateAction({
        id: template?.id,
        expectedUpdatedAt: template?.updatedAt,
        name: name.trim(),
        nameEn: nameEn.trim(),
        description: description.trim(),
        descriptionEn: descriptionEn.trim(),
        permissions,
      }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED");
      notify.success(t("saved"));
      onClose();
      router.refresh();
    },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!name.trim()) {
      setLang("vi");
      return;
    }
    save.mutate();
  };

  return (
    <AdminDialog
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      size="md"
      title={t(template ? "editTitle" : "create")}
      description={t(template ? "editDescription" : "createDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            onClick={onClose}
            disabled={save.isPending}
          >
            {t("cancel")}
          </button>
          <button type="submit" className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS} disabled={save.isPending}>
            {save.isPending ? t("saving") : t(template ? "save" : "create")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <AdminTextField
          autoFocus
          clearable
          required={isVietnamese}
          label={t(isVietnamese ? "nameVi" : "nameEn")}
          placeholder={t(isVietnamese ? "nameViPlaceholder" : "nameEnPlaceholder")}
          value={isVietnamese ? name : nameEn}
          maxLength={100}
          onValueChange={(value) => (isVietnamese ? setName(value) : setNameEn(value))}
          error={isVietnamese && showErrors && !name.trim() ? t("nameRequired") : undefined}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("languageLabel"),
            onChange: setLang,
            missing: { languages: missingLanguages, label: t("missing") },
          }}
        />

        <AdminTextArea
          key={lang}
          label={t(isVietnamese ? "descriptionVi" : "descriptionEn")}
          value={isVietnamese ? description : descriptionEn}
          maxLength={500}
          rows={3}
          placeholder={t(isVietnamese ? "descriptionViPlaceholder" : "descriptionEnPlaceholder")}
          onChange={(event) => (isVietnamese ? setDescription(event.target.value) : setDescriptionEn(event.target.value))}
        />

        <AdminField label={<label htmlFor={permissionsId}>{t("permissions")}</label>}>
          <AdminMultiSelect
            id={permissionsId}
            value={permissions}
            onChange={setPermissions}
            options={STAFF_PERMISSIONS.map((permission) => ({
              value: permission,
              label: ts(`permissions.${permission}`),
            }))}
            placeholder={t("permissionsPlaceholder")}
            selectAllText={t("selectAll")}
            deselectAllText={t("deselectAll")}
            summaryFormatter={(count) => t("selectedCount", { count })}
          />
        </AdminField>
      </div>
    </AdminDialog>
  );
}

/** Bảng quản lý vai trò mẫu (hiển thị dạng AdminDataTable trong tab Vai trò mẫu) */
export function RoleTemplatesBoard({
  templates,
  creating,
  onCreateClose,
}: {
  templates: RoleTemplateItem[];
  creating: boolean;
  onCreateClose: () => void;
}) {
  const t = useTranslations("AdminPage.rolePermissions.templates");
  const ts = useTranslations("AdminPage.staff");
  const locale = useLocale() === "en" ? "en" : "vi";
  const notify = useNotify();
  const router = useRouter();
  const [editing, setEditing] = useState<RoleTemplateItem | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<RoleTemplateItem | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const remove = useMutation({
    mutationFn: (template: RoleTemplateItem) =>
      deleteRoleTemplateAction({ id: template.id, expectedUpdatedAt: template.updatedAt }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED");
      notify.success(t("deleted"));
      setDeleting(null);
      router.refresh();
    },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });

  const totalPages = Math.max(1, Math.ceil(templates.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const rowMenu = (template: RoleTemplateItem): AppMenuEntry[] => [
    {
      key: "edit",
      label: t("edit"),
      icon: Pencil,
      onSelect: () => setEditing(template),
    },
    ...(!template.isSystem
      ? [
          { type: "separator", key: "sep" } satisfies AppMenuEntry,
          {
            key: "delete",
            label: t("delete"),
            icon: Trash2,
            tone: "danger",
            onSelect: () => setDeleting(template),
          } satisfies AppMenuEntry,
        ]
      : []),
  ];

  const columns: AdminTableColumn<RoleTemplateItem>[] = [
    {
      key: "name",
      header: t("columns.name"),
      cell: (template) => {
        const displayName = pickLocalized({ name: template.name, nameEn: template.nameEn }, "name", locale);
        const displayDesc = pickLocalized(
          { description: template.description ?? "", descriptionEn: template.descriptionEn ?? null },
          "description",
          locale
        );
        return (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#09090B]">{displayName}</span>
              {template.isSystem && (
                <span className="rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#71717A]">
                  {t("system")}
                </span>
              )}
            </div>
            {displayDesc && <p className="mt-0.5 line-clamp-1 text-xs text-[#71717A]">{displayDesc}</p>}
          </div>
        );
      },
    },
    {
      key: "permissions",
      header: t("columns.permissions"),
      cell: (template) =>
        template.permissions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {template.permissions.map((permission) => (
              <span
                key={permission}
                className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]"
              >
                {ts(`permissionShort.${permission}`)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-[#71717A]">{t("noPermissions")}</span>
        ),
    },
    {
      key: "type",
      header: t("columns.type"),
      className: "w-32",
      cell: (template) => (
        <span className="text-xs text-[#71717A]">{t(template.isSystem ? "system" : "custom")}</span>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        rows={templates}
        columns={columns}
        getRowId={(template) => template.id}
        empty={t("empty")}
        pagination={{
          page: safePage,
          pageSize,
          onPageChange: setPage,
          pageSizeOptions: [10, 20, 50],
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
        }}
        rowActions={(template) => (
          <AppMenu
            tone="admin"
            width={180}
            align="end"
            items={rowMenu(template)}
            trigger={
              <button
                type="button"
                aria-label={t("menuLabel", { name: template.name })}
                className={ADMIN_ROW_ICON_BUTTON_CLASS}
              >
                <MoreHorizontal size={18} aria-hidden />
              </button>
            }
          />
        )}
      />

      {editing !== undefined && (
        <RoleTemplateEditorDialog key={editing?.id ?? "new"} template={editing} onClose={() => setEditing(undefined)} />
      )}
      {creating && <RoleTemplateEditorDialog key="create" template={null} onClose={onCreateClose} />}
      {deleting && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
          title={t("deleteTitle")}
          description={t("deleteDescription", { name: deleting.name })}
          tone="danger"
          footer={
            <>
              <button
                type="button"
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
                onClick={() => setDeleting(null)}
                disabled={remove.isPending}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
                onClick={() => remove.mutate(deleting)}
                disabled={remove.isPending}
              >
                {t("delete")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#71717A]">{t("hint")}</p>
        </AdminDialog>
      )}
    </>
  );
}
