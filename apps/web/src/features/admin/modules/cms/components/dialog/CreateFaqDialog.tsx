"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
} from "@/features/admin/core/ui";
import { createFaqAction } from "../../actions/cms.actions";
import { type AdminFaq, type AdminFaqTopic, type FaqFormValues } from "../../types/cms.types";
import { FAQ_LIMITS } from "../../utils/cmsRules";
import { CreateFaqTopicDialog } from "./CreateFaqTopicDialog";

/** Dialog thêm câu hỏi FAQ mới — chọn chủ đề, nhập câu hỏi/trả lời và xem trước accordion */
export function CreateFaqDialog({
  open,
  onOpenChange,
  topics,
  defaultTopic,
  onCreated,
  onTopicCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topics: AdminFaqTopic[];
  defaultTopic: string;
  onCreated: (faq: AdminFaq) => void;
  onTopicCreated: (topic: AdminFaqTopic) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();

  const initialCategory = defaultTopic || topics[0]?.code || "sizing";
  const [prevOpen, setPrevOpen] = useState(open);
  const [values, setValues] = useState<FaqFormValues>({
    question: "",
    questionEn: "",
    answer: "",
    answerEn: "",
    category: initialCategory,
    isActive: true,
  });
  const [showErrors, setShowErrors] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [addTopicOpen, setAddTopicOpen] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setShowErrors(false);
      setPreviewOpen(true);
      setValues({
        question: "",
        questionEn: "",
        answer: "",
        answerEn: "",
        category: initialCategory,
        isActive: true,
      });
    }
  }

  const set = (key: keyof FaqFormValues, value: string | boolean) => setValues((current) => ({ ...current, [key]: value }));

  const errors = {
    topic: !topics.some((item) => item.code === values.category) ? t("faqs.field.topic") : null,
    question: !values.question.trim() ? t("faqs.errors.question") : null,
    answer: !values.answer.trim() ? t("faqs.errors.answer") : null,
  };

  const create = useMutation({
    mutationFn: () => {
      const trimmedQuestion = values.question.trim();
      const trimmedAnswer = values.answer.trim();
      const isEn = locale === "en";
      return createFaqAction({
        ...values,
        question: trimmedQuestion,
        questionEn: isEn ? trimmedQuestion : "",
        answer: trimmedAnswer,
        answerEn: isEn ? trimmedAnswer : "",
      });
    },
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "FAQ_CREATE_FAILED");
      notify.success(t("toast.faqCreated"));
      onCreated(res.data);
      onOpenChange(false);
    },
    onError: () => notify.error("FAQ_CREATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (errors.topic) return notify.error("FAQ_TOPIC_REQUIRED");
    if (errors.question || errors.answer) return;
    create.mutate();
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && create.isPending) return;
          onOpenChange(next);
        }}
        size="xl"
        title={t("faqs.newTitle")}
        description={t("faqs.createDescription")}
        onSubmit={handleSubmit}
        footer={
          <>
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => onOpenChange(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button type="submit" disabled={create.isPending} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {create.isPending ? t("saving") : t("faqs.create")}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
            <AdminField label={t("faqs.field.topic")} required error={showErrors ? (errors.topic ?? undefined) : undefined}>
              <AdminFilterSelect
                value={values.category}
                onChange={(category) => set("category", category)}
                placeholder={t("faqs.field.topic")}
                invalid={Boolean(showErrors && errors.topic)}
                options={topics.map((topic) => ({
                  value: topic.code,
                  label: locale === "en" && topic.nameEn ? topic.nameEn : topic.name,
                }))}
                keepOpen={addTopicOpen}
                footerAction={{
                  label: t("faqs.addTopic"),
                  icon: Plus,
                  onSelect: () => setAddTopicOpen(true),
                }}
                className="h-10 w-full"
              />
            </AdminField>
            <AdminTextField
              autoFocus
              required
              label={t("faqs.field.question")}
              value={values.question}
              onValueChange={(next) => set("question", next.slice(0, FAQ_LIMITS.question))}
              placeholder={t("faqs.placeholder.question")}
              error={showErrors ? (errors.question ?? undefined) : undefined}
            />
          </div>

          <div>
            <AdminTextArea
              required
              label={t("faqs.field.answer")}
              hint={t("faqs.field.answerHint")}
              rows={5}
              value={values.answer}
              onChange={(event) => set("answer", event.target.value.slice(0, FAQ_LIMITS.answer))}
              placeholder={t("faqs.placeholder.answer")}
              error={showErrors ? (errors.answer ?? undefined) : undefined}
            />
            <p className="mt-1 text-right font-mono text-2xs text-[#A1A1AA]">
              {values.answer.length}/{FAQ_LIMITS.answer}
            </p>
          </div>

          {values.question && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-[#71717A]">{t("faqs.preview")}</p>
              <div className="rounded-xl border border-[#E4E4E7] bg-(--bg-main) text-(--text-main)">
                <button
                  type="button"
                  onClick={() => setPreviewOpen((isOpen) => !isOpen)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="text-sm font-medium">{values.question}</span>
                  <ChevronDown size={16} className={cn("mt-0.5 shrink-0 transition-transform", previewOpen && "rotate-180")} aria-hidden />
                </button>
                {previewOpen && values.answer && (
                  <p className="whitespace-pre-line border-t border-[#E4E4E7] px-4 py-3 text-sm leading-relaxed text-(--text-light)">
                    {values.answer}
                  </p>
                )}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-dashed border-[#E4E4E7] pt-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("faqs.field.active")}</span>
              <span className="mt-0.5 block text-2xs text-[#71717A]">{t("faqs.field.activeHint")}</span>
            </span>
            <AdminSwitch
              checked={values.isActive}
              onChange={(isActive) => set("isActive", isActive)}
              label={t("faqs.field.active")}
              className="origin-right scale-90"
            />
          </label>
        </div>
      </AdminDialog>

      <CreateFaqTopicDialog
        open={addTopicOpen}
        onOpenChange={setAddTopicOpen}
        existingCodes={topics.map((item) => item.code)}
        onCreated={(created) => {
          set("category", created.code);
          onTopicCreated(created);
        }}
      />
    </>
  );
}
