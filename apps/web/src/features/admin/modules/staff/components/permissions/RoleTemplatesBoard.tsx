"use client";

import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Shield, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { pickLocalized } from "@repo/shared";
import { AdminButton, AdminDialog, AdminField, AdminLangSwitch, AdminMultiSelect, AdminTextArea, AdminTextField, ADMIN_CARD_CLASS, ADMIN_DIALOG_PRIMARY_BUTTON_CLASS, ADMIN_DIALOG_SECONDARY_BUTTON_CLASS, type AdminContentLang } from "@/features/admin/core/ui";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";
import { deleteRoleTemplateAction, saveRoleTemplateAction } from "../../actions/staff.actions";
import { type RoleTemplateItem } from "../../types/staff.types";

export function RoleTemplateEditorDialog({ template, onClose }: { template: RoleTemplateItem | null; onClose: () => void }) {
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
  const save = useMutation({
    mutationFn: () => saveRoleTemplateAction({ id: template?.id, expectedUpdatedAt: template?.updatedAt, name, nameEn, description, descriptionEn, permissions }),
    onSuccess: (res) => { if (!res.success) return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED"); notify.success(t("saved")); onClose(); router.refresh(); },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });
  return <AdminDialog open onOpenChange={(open) => !open && !save.isPending && onClose()} title={t(template ? "edit" : "create")} size="lg" headerAside={<AdminLangSwitch value={lang} onChange={setLang} label={t("languageLabel")} />} footer={<><button type="button" className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS} onClick={onClose} disabled={save.isPending}>{t("cancel")}</button><button type="button" className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS} disabled={save.isPending || !name.trim()} onClick={() => save.mutate()}>{t("save")}</button></>}>
    <div className="space-y-4">
      <AdminTextField label={t(lang === "vi" ? "nameVi" : "nameEn")} required={lang === "vi"} value={lang === "vi" ? name : nameEn} maxLength={100} placeholder={t(lang === "vi" ? "nameViPlaceholder" : "nameEnPlaceholder")} onChange={(e) => lang === "vi" ? setName(e.target.value) : setNameEn(e.target.value)} />
      <AdminTextArea label={t(lang === "vi" ? "descriptionVi" : "descriptionEn")} value={lang === "vi" ? description : descriptionEn} maxLength={500} rows={4} placeholder={t(lang === "vi" ? "descriptionViPlaceholder" : "descriptionEnPlaceholder")} onChange={(e) => lang === "vi" ? setDescription(e.target.value) : setDescriptionEn(e.target.value)} />
      <AdminField label={<label htmlFor={permissionsId}>{t("permissions")}</label>}>
        <AdminMultiSelect id={permissionsId} value={permissions} onChange={setPermissions} options={STAFF_PERMISSIONS.map((permission) => ({ value: permission, label: ts(`permissions.${permission}`) }))} placeholder={t("permissionsPlaceholder")} selectAllText={t("selectAll")} deselectAllText={t("deselectAll")} summaryFormatter={(count) => t("selectedCount", { count })} />
      </AdminField>
    </div>
  </AdminDialog>;
}

export function RoleTemplatesBoard({ templates, creating, onCreateClose }: { templates: RoleTemplateItem[]; creating: boolean; onCreateClose: () => void }) {
  const t = useTranslations("AdminPage.rolePermissions.templates");
  const ts = useTranslations("AdminPage.staff");
  const locale = useLocale() === "en" ? "en" : "vi";
  const notify = useNotify();
  const router = useRouter();
  const [editing, setEditing] = useState<RoleTemplateItem | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<RoleTemplateItem | null>(null);
  const remove = useMutation({
    mutationFn: (template: RoleTemplateItem) => deleteRoleTemplateAction({ id: template.id, expectedUpdatedAt: template.updatedAt }),
    onSuccess: (res) => { if (!res.success) return notify.error(res.error, "STAFF_PERMISSION_UPDATE_FAILED"); notify.success(t("deleted")); setDeleting(null); router.refresh(); },
    onError: () => notify.error("STAFF_PERMISSION_UPDATE_FAILED"),
  });
  return <div className="space-y-3">
    <div className={`${ADMIN_CARD_CLASS} overflow-hidden`}>
      {templates.length === 0 ? <p className="p-6 text-center text-sm text-[#71717A]">{t("empty")}</p> : <ul className="divide-y divide-dashed divide-[#E4E4E7]">{templates.map((template) => <li key={template.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#F4F4F5] text-[#52525B]"><Shield size={18} /></span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{pickLocalized({ name: template.name, nameEn: template.nameEn }, "name", locale)}</span>{template.isSystem && <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-xs text-[#71717A]">{t("system")}</span>}</div><p className="mt-1 text-xs text-[#71717A]">{template.permissions.length ? template.permissions.map((permission) => ts(`permissionShort.${permission}`)).join(" · ") : t("noPermissions")}</p></div>
        <div className="flex items-center gap-1"><AdminButton variant="secondary" icon={<Pencil size={14} />} onClick={() => setEditing(template)}>{t("edit")}</AdminButton>{!template.isSystem && <AdminButton variant="secondary" icon={<Trash2 size={14} />} onClick={() => setDeleting(template)}>{t("delete")}</AdminButton>}</div>
      </li>)}</ul>}
    </div>
    {editing !== undefined && <RoleTemplateEditorDialog key={editing?.id ?? "new"} template={editing} onClose={() => setEditing(undefined)} />}
    {creating && <RoleTemplateEditorDialog key="create" template={null} onClose={onCreateClose} />}
    {deleting && <AdminDialog open onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)} title={t("deleteTitle")} description={t("deleteDescription", { name: deleting.name })} tone="danger" footer={<><button type="button" className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS} onClick={() => setDeleting(null)} disabled={remove.isPending}>{t("cancel")}</button><button type="button" className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS} onClick={() => remove.mutate(deleting)} disabled={remove.isPending}>{t("delete")}</button></>}><p className="text-sm text-[#71717A]">{t("hint")}</p></AdminDialog>}
  </div>;
}
