"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { resolveErrorMessage } from "@/lib/messages";
import { sendContactMessage } from "../api/contact.api";
import type { ContactFormValues } from "../types/contact.types";

const EMPTY_FORM: ContactFormValues = {
  name: "",
  contactInfo: "",
  requestType: "",
  message: "",
};

export function useContact() {
  const searchParams = useSearchParams();
  const t = useTranslations("ContactPage.form");

  // Điền sẵn loại nhu cầu & lời nhắn khi khách bấm "Hỏi mẫu vải" từ Thư mục vải
  const [formData, setFormData] = useState<ContactFormValues>(() => {
    const code = searchParams.get("fabric")?.trim().slice(0, 60);
    const name = searchParams.get("fabricName")?.trim().slice(0, 120);
    const color = searchParams.get("color")?.trim().slice(0, 60);
    if (!code && !name) return EMPTY_FORM;

    const label = name && code ? `${name} (${code})` : (name ?? code ?? "");
    const message = color
      ? t("fabricInquiryWithColor", { fabric: label, color })
      : t("fabricInquiry", { fabric: label });

    return {
      ...EMPTY_FORM,
      requestType: "custom",
      message,
    };
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = <K extends keyof ContactFormValues>(field: K, value: ContactFormValues[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setIsSuccess(false);
    setError(null);

    try {
      await sendContactMessage(formData);
      setIsSuccess(true);
      setFormData(EMPTY_FORM);
    } catch (err: unknown) {
      setError(resolveErrorMessage(err, "sendError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    formData,
    isSubmitting,
    isSuccess,
    error,
    handleChange,
    handleSubmit,
  };
}
