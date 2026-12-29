"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminCheckboxField,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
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
  const tLang = useTranslations("AdminPage.langSuffix");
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
    isFeatured: false,
  });
  const [showErrors, setShowErrors] = useState(false);
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [previewOpen, setPreviewOpen] = useState(true);
  const [addTopicOpen, setAddTopicOpen] = useState(false);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setShowErrors(false);
      setLang("vi");
      setPreviewOpen(true);
      setValues({
        question: "",
        questionEn: "",
        answer: "",
        answerEn: "",
        category: initialCategory,
        isActive: true,
        isFeatured: false,
      });
    }
  }

  const set = <Key extends keyof FaqFormValues>(key: Key, value: FaqFormValues[Key]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const questionKey = lang === "vi" ? "question" : "questionEn";
  const answerKey = lang === "vi" ? "answer" : "answerEn";

  const errors = {
    topic: !topics.some((item) => item.code === values.category) ? t("faqs.field.topic") : null,
    question: !values.question.trim() ? t("faqs.errors.question") : null,
    answer: !values.answer.trim() ? t("faqs.errors.answer") : null,
  };

  const create = useMutation({
    mutationFn: () =>
      createFaqAction({
        ...values,
        question: values.question.trim(),
        questionEn: values.questionEn.trim(),
        answer: values.answer.trim(),
        answerEn: values.answerEn.trim(),
      }),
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
    if (errors.question || errors.answer) {
      setLang("vi");
      return;
    }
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
              clearable
              required={lang === "vi"}
              label={`${t("faqs.field.question")} ${tLang(lang)}`}
              value={values[questionKey]}
              onValueChange={(next) => set(questionKey, next.slice(0, FAQ_LIMITS.question))}
              placeholder={t(lang === "vi" ? "faqs.placeholder.question" : "faqs.placeholder.questionEn")}
              error={lang === "vi" && showErrors ? (errors.question ?? undefined) : undefined}
              languageSelector={{ value: lang, languages: ADMIN_CONTENT_LANGS, label: t("lang"), onChange: setLang }}
            />
          </div>

          <div>
            <AdminTextArea
              required={lang === "vi"}
              label={`${t("faqs.field.answer")} ${tLang(lang)}`}
              hint={t("faqs.field.answerHint")}
              rows={5}
              value={values[answerKey]}
              onChange={(event) => set(answerKey, event.target.value.slice(0, FAQ_LIMITS.answer))}
              placeholder={t(lang === "vi" ? "faqs.placeholder.answer" : "faqs.placeholder.answerEn")}
              error={lang === "vi" && showErrors ? (errors.answer ?? undefined) : undefined}
            />
            <p className="mt-1 text-right font-mono text-2xs text-[#A1A1AA]">
              {values[answerKey].length}/{FAQ_LIMITS.answer}
            </p>
          </div>

          {values[questionKey] && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-[#71717A]">{t("faqs.preview")}</p>
              <div className="rounded-xl border border-[#E4E4E7] bg-(--bg-main) text-(--text-main)">
                <button
                  type="button"
                  onClick={() => setPreviewOpen((isOpen) => !isOpen)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="text-sm font-medium">{values[questionKey]}</span>
                  <ChevronDown size={16} className={cn("mt-0.5 shrink-0 transition-transform", previewOpen && "rotate-180")} aria-hidden />
                </button>
                {previewOpen && values[answerKey] && (
                  <p className="whitespace-pre-line border-t border-[#E4E4E7] px-4 py-3 text-sm leading-relaxed text-(--text-light)">
                    {values[answerKey]}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-3 border-t border-dashed border-[#E4E4E7] pt-3 sm:grid-cols-2">
            <AdminCheckboxField
              checked={values.isActive}
              onChange={(isActive) => set("isActive", isActive)}
              label={t("faqs.field.active")}
              hint={t("faqs.field.activeHint")}
            />
            <AdminCheckboxField
              checked={values.isFeatured}
              onChange={(isFeatured) => set("isFeatured", isFeatured)}
              label={t("faqs.field.featured")}
              hint={t("faqs.field.featuredHint")}
            />
          </div>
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
