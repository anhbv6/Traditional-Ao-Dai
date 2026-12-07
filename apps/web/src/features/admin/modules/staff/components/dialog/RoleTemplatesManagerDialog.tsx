"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { pickLocalized } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDialog,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { deleteRoleTemplateAction } from "../../actions/staff.actions";
import { type RoleTemplateItem } from "../../types/staff.types";
import { RoleTemplateEditorDialog } from "../permissions/RoleTemplatesBoard";

interface RoleTemplatesManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: RoleTemplateItem[];
}

/**
 * Dialog quản lý vai trò mẫu (tương tự dialog Quản lý chuyên mục bên CMS):
 * xem danh sách mẫu, thêm mới, chỉnh sửa và xóa mẫu tùy chỉnh.
 */
export function RoleTemplatesManagerDialog({ open, onOpenChange, templates }: RoleTemplatesManagerDialogProps) {
  const t = useTranslations("AdminPage.rolePermissions.templates");
  const ts = useTranslations("AdminPage.staff");
  const locale = useLocale() === "en" ? "en" : "vi";
  const notify = useNotify();
  const router = useRouter();

  const [prevOpen, setPrevOpen] = useState(open);
  const [editing, setEditing] = useState<RoleTemplateItem | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<RoleTemplateItem | null>(null);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setEditing(undefined);
      setDeleting(null);
    }
  }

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

  const displayName = (template: RoleTemplateItem) =>
    pickLocalized({ name: template.name, nameEn: template.nameEn }, "name", locale);

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && remove.isPending) return;
          onOpenChange(next);
        }}
        size="lg"
        title={t("managerTitle")}
        description={t("managerDescription")}
        footer={
          <>
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => onOpenChange(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("close")}
            </button>
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setEditing(null)}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {t("create")}
            </button>
          </>
        }
      >
        {templates.length === 0 ? (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-6 text-center text-sm text-[#71717A]">
            {t("empty")}
          </div>
        ) : (
          <ul className="max-h-[calc(24rem+2px)] divide-y divide-dashed divide-[#E4E4E7] overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white">
            {templates.map((template) => {
              const name = displayName(template);
              const deleteBlocked = template.isSystem;
              return (
                <li key={template.id} className="p-3">
                  <div className="flex w-full items-start justify-between gap-2 sm:items-center sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="min-w-0 truncate text-sm font-medium text-[#09090B]" title={name}>
                          {name}
                        </span>
                        <span
                          className="max-w-full truncate rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#71717A]"
                          title={template.code}
                        >
                          {template.code}
                        </span>
                        {template.isSystem && (
                          <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                            {t("system")}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {template.permissions.length > 0
                          ? template.permissions.map((permission) => ts(`permissionShort.${permission}`)).join(" · ")
                          : t("noPermissions")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <AdminTooltip content={t("edit")}>
                        <button
                          type="button"
                          onClick={() => setEditing(template)}
                          aria-label={t("edit")}
                          className={ADMIN_ROW_ICON_BUTTON_CLASS}
                        >
                          <Pencil size={15} />
                        </button>
                      </AdminTooltip>
                      <AdminTooltip content={deleteBlocked ? t("deleteSystemHint") : t("delete")}>
                        <span>
                          <button
                            type="button"
                            disabled={deleteBlocked}
                            onClick={() => setDeleting(template)}
                            aria-label={t("delete")}
                            className={cn(
                              ADMIN_ROW_ICON_BUTTON_CLASS,
                              !deleteBlocked && "text-red-600 hover:bg-red-50 hover:text-red-700",
                              deleteBlocked && "cursor-not-allowed opacity-40"
                            )}
                          >
                            <Trash2 size={15} />
                          </button>
                        </span>
                      </AdminTooltip>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </AdminDialog>

      {editing !== undefined && (
        <RoleTemplateEditorDialog key={editing?.id ?? "new"} template={editing} onClose={() => setEditing(undefined)} />
      )}

      {deleting && (
        <AdminDialog
          open
          onOpenChange={(next) => !next && !remove.isPending && setDeleting(null)}
          tone="danger"
          title={t("deleteTitle")}
          description={t("deleteDescription", { name: displayName(deleting) })}
          footer={
            <>
              <button
                type="button"
                disabled={remove.isPending}
                onClick={() => setDeleting(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={remove.isPending}
                onClick={() => remove.mutate(deleting)}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
                {t("delete")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("hint")}</p>
        </AdminDialog>
      )}
    </>
  );
}
