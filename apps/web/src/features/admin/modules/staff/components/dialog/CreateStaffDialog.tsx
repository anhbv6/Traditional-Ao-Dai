"use client";

import React, { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminMultiSelect,
  AdminTextField,
} from "@/features/admin/core/ui";
import { createStaffAction } from "../../actions/staff.actions";
import { type StaffMemberItem } from "../../types/staff.types";
import { STAFF_PERMISSIONS, type Permission } from "../../../../core/session/permissions";

interface CreateStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (member: StaffMemberItem) => void;
}

const EMPTY_FORM = { name: "", email: "", phone: "", password: "" };

/** Mặc định nhân viên mới chỉ được xử lý đơn và cập nhật may đo (quyền tối thiểu cho vận hành) */
const DEFAULT_PERMISSIONS: Permission[] = ["MANAGE_ORDERS", "UPDATE_TAILORING"];

/**
 * Hộp thoại Super Admin tạo tài khoản nhân viên kèm bộ quyền chi tiết ban đầu
 */
export function CreateStaffDialog({ open, onOpenChange, onCreated }: CreateStaffDialogProps) {
  const t = useTranslations("AdminPage.staff");
  const notify = useNotify();
  const permissionsId = useId();
  const [form, setForm] = useState(EMPTY_FORM);
  const [permissions, setPermissions] = useState<Permission[]>(DEFAULT_PERMISSIONS);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const close = () => {
    setForm(EMPTY_FORM);
    setPermissions(DEFAULT_PERMISSIONS);
    onOpenChange(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await createStaffAction({ ...form, permissions });
      if (!res.success) {
        notify.error(res.error, "STAFF_CREATE_FAILED");
        return;
      }
      notify.success(t("createSuccess"));
      onCreated(res.data);
      close();
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (key: keyof typeof EMPTY_FORM, type: "text" | "tel" | "email" | "password", required = true) => (
    <AdminTextField
      type={type}
      label={t(`form.${key}`)}
      placeholder={t(`form.${key}Placeholder`)}
      value={form[key]}
      required={required}
      passwordToggle={type === "password"}
      autoComplete={type === "password" ? "new-password" : undefined}
      onValueChange={(value) => setForm((prev) => ({ ...prev, [key]: value }))}
    />
  );

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      size="lg"
      title={t("createTitle")}
      description={t("createDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={close} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={isSubmitting} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {isSubmitting ? t("creating") : t("create")}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "text")}
          {field("phone", "tel", false)}
          <div className="sm:col-span-2">{field("email", "email")}</div>
          <div className="sm:col-span-2">{field("password", "password")}</div>
        </div>

        <AdminField label={<label htmlFor={permissionsId}>{t("form.permissions")}</label>}>
          <AdminMultiSelect
            id={permissionsId}
            value={permissions}
            onChange={setPermissions}
            options={STAFF_PERMISSIONS.map((permission) => ({
              value: permission,
              label: t(`permissions.${permission}`),
            }))}
            placeholder={t("form.permissionsPlaceholder")}
            selectAllText={t("form.selectAll")}
            deselectAllText={t("form.deselectAll")}
            summaryFormatter={(count) => t("form.selectedCount", { count })}
          />
        </AdminField>
      </div>
    </AdminDialog>
  );
}
