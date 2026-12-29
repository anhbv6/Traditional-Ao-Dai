"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LOCALES, type Locale, normalizeVietnamPhone } from "@repo/shared";
import { emailSchema } from "@repo/shared/validation";
import { useAuthStore } from "@/features/auth";
import { resolveErrorMessage } from "@/lib/messages";
import { sendContactMessage } from "../api/contact.api";
import type { ContactFormValues } from "../types/contact.types";

const EMPTY_FORM: ContactFormValues = {
  name: "",
  contactInfo: "",
  requestType: "",
  message: "",
};

type ContactFieldErrors = Partial<Record<"name" | "contactInfo" | "message", string>>;

const toLocale = (value: string): Locale => ((LOCALES as readonly string[]).includes(value) ? (value as Locale) : "vi");

function isValidContactInfo(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (normalizeVietnamPhone(trimmed)) return true;
  return emailSchema.safeParse(trimmed).success;
}

export function useContact() {
  const searchParams = useSearchParams();
  const locale = toLocale(useLocale());
  const t = useTranslations("ContactPage.form");
  const user = useAuthStore((state) => state.user);

  // Điền sẵn loại nhu cầu & lời nhắn khi khách bấm "Liên hệ shop" từ Thư mục vải
  const [formData, setFormData] = useState<ContactFormValues>(() => {
    const code = searchParams.get("fabric")?.trim().slice(0, 60);
    const name = searchParams.get("fabricName")?.trim().slice(0, 120);
    const color = searchParams.get("color")?.trim().slice(0, 60);
    const prefilledName = user?.name?.trim() ?? "";
    const prefilledContact = user?.phone?.trim() || user?.email?.trim() || "";

    if (!code && !name) {
      return {
        ...EMPTY_FORM,
        name: prefilledName,
        contactInfo: prefilledContact,
      };
    }

    const label = name && code ? `${name} (${code})` : (name ?? code ?? "");
    const message = color
      ? t("fabricInquiryWithColor", { fabric: label, color })
      : t("fabricInquiry", { fabric: label });

    return {
      name: prefilledName,
      contactInfo: prefilledContact,
      requestType: "custom",
      message,
    };
  });

  // Khi phiên đăng nhập khôi phục xong mà khách chưa gõ gì -> điền sẵn họ tên & liên hệ
  const [syncedUserId, setSyncedUserId] = useState<string | null>(user?.id ?? null);
  if ((user?.id ?? null) !== syncedUserId) {
    setSyncedUserId(user?.id ?? null);
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || user.name?.trim() || "",
        contactInfo: prev.contactInfo || user.phone?.trim() || user.email?.trim() || "",
      }));
    }
  }

  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = <K extends keyof ContactFormValues>(field: K, value: ContactFormValues[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === "name" || field === "contactInfo" || field === "message") {
      const errorKey: keyof ContactFieldErrors = field;
      setFieldErrors((prev) => (prev[errorKey] ? { ...prev, [errorKey]: undefined } : prev));
    }
    if (isSuccess) setIsSuccess(false);
    if (error) setError(null);
  };

  const validate = (): ContactFieldErrors => {
    const next: ContactFieldErrors = {};
    if (formData.name.trim().length < 2) next.name = t("errors.nameRequired");
    if (!formData.contactInfo.trim()) next.contactInfo = t("errors.contactRequired");
    else if (!isValidContactInfo(formData.contactInfo)) next.contactInfo = t("errors.contactInvalid");
    if (formData.message.trim().length < 5) next.message = t("errors.messageRequired");
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setIsSuccess(false);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setIsSuccess(false);
    setError(null);

    try {
      const topicLabel = formData.requestType ? t(`options.${formData.requestType}`) : undefined;
      await sendContactMessage({ values: formData, topicLabel, locale });
      setIsSuccess(true);
      setFormData((prev) => ({
        ...EMPTY_FORM,
        name: user ? prev.name : "",
        contactInfo: user ? prev.contactInfo : "",
      }));
    } catch (err: unknown) {
      setError(resolveErrorMessage(err, "sendError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    formData,
    fieldErrors,
    isSubmitting,
    isSuccess,
    error,
    handleChange,
    handleSubmit,
  };
}
