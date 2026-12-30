"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, FileText, RotateCcw, Scale, ShieldCheck } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  LEGAL_DOCUMENT_LIMITS,
  parseLegalContent,
  type LegalDocumentSlug,
} from "@repo/shared/legal";
import { Link, useRouter } from "@/i18n/routing";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDatePicker,
  AdminDialog,
  AdminDialogFooter,
  AdminField,
  AdminLangSwitch,
  AdminSegmentedControl,
  AdminStatusText,
  AdminTextArea,
  AdminTextField,
  AdminUnsavedChangesDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { saveLegalDocumentAction } from "../../actions/cms.actions";
import { type AdminLegalDocument, type LegalDocumentFormValues } from "../../types/cms.types";
import { countWords } from "../../utils/cmsRules";

function toFormValues(doc: AdminLegalDocument): LegalDocumentFormValues {
  return {
    slug: doc.slug,
    title: doc.title,
    titleEn: doc.titleEn ?? "",
    subtitle: doc.subtitle ?? "",
    subtitleEn: doc.subtitleEn ?? "",
    content: doc.content,
    contentEn: doc.contentEn ?? "",
    effectiveDate: doc.effectiveDate,
  };
}

/**
 * Bàn biên tập Trang pháp lý (Điều khoản sử dụng `/terms` và Chính sách bảo mật `/privacy`):
 * - Cột trái: chọn văn bản, xem trạng thái đã lưu / phiên bản / ngày hiệu lực và mở trang trực tiếp.
 * - Cột phải: soạn thảo song ngữ VI / EN theo định dạng `## Tiêu đề mục` + `- Gạch đầu dòng`, kèm xem trước cấu trúc mục lục.
 */
export function LegalDesk({ documents }: { documents: AdminLegalDocument[] }) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const notify = useNotify();
  const router = useRouter();

  const [syncedDocs, setSyncedDocs] = useState(documents);
  const [docs, setDocs] = useState(documents);
  const [selectedSlug, setSelectedSlug] = useState<LegalDocumentSlug>("terms");
  const [pendingSlug, setPendingSlug] = useState<LegalDocumentSlug | null>(null);
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [showErrors, setShowErrors] = useState(false);

  const selectedDoc = docs.find((item) => item.slug === selectedSlug) ?? docs[0];
  const [values, setValues] = useState<LegalDocumentFormValues>(() => toFormValues(selectedDoc));
  const [saved, setSaved] = useState<LegalDocumentFormValues>(() => toFormValues(selectedDoc));

  if (syncedDocs !== documents) {
    setSyncedDocs(documents);
    setDocs(documents);
    const refreshed = documents.find((item) => item.slug === selectedSlug) ?? documents[0];
    if (refreshed) {
      const next = toFormValues(refreshed);
      setValues(next);
      setSaved(next);
    }
  }

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  const applyDocSelection = (slug: LegalDocumentSlug) => {
    const nextDoc = docs.find((item) => item.slug === slug);
    if (!nextDoc) return;
    setSelectedSlug(slug);
    const nextForm = toFormValues(nextDoc);
    setValues(nextForm);
    setSaved(nextForm);
    setShowErrors(false);
    setMode("write");
  };

  const requestSelectSlug = (slug: LegalDocumentSlug) => {
    if (slug === selectedSlug) return;
    if (dirty) {
      setPendingSlug(slug);
      return;
    }
    applyDocSelection(slug);
  };

  const saveMutation = useMutation({
    mutationFn: (payload: LegalDocumentFormValues) => saveLegalDocumentAction(payload),
    onSuccess: (res) => {
      if (!res.success) {
        notify.error(res.error, "LEGAL_DOCUMENT_SAVE_FAILED");
        return;
      }
      const updated = res.data;
      setDocs((prev) => prev.map((item) => (item.slug === updated.slug ? updated : item)));
      const nextForm = toFormValues(updated);
      setValues(nextForm);
      setSaved(nextForm);
      setShowErrors(false);
      notify.success(t("toast.legalSaved"));
      router.refresh();
    },
    onError: (error) => {
      notify.error(error, "LEGAL_DOCUMENT_SAVE_FAILED");
    },
  });

  const setField = <K extends keyof LegalDocumentFormValues>(key: K, value: LegalDocumentFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const titleField = lang === "vi" ? "title" : "titleEn";
  const subtitleField = lang === "vi" ? "subtitle" : "subtitleEn";
  const contentField = lang === "vi" ? "content" : "contentEn";

  const titleMissing = showErrors && !values.title.trim();
  const contentMissing = showErrors && !values.content.trim();
  const enIncomplete = !values.titleEn.trim() || !values.contentEn.trim();

  const previewSections = parseLegalContent(values[contentField] || (lang === "en" ? values.content : ""));
  const words = countWords(values[contentField]);

  const handleSave = () => {
    if (!values.title.trim() || !values.content.trim()) {
      setShowErrors(true);
      setLang("vi");
      return;
    }
    saveMutation.mutate(values);
  };

  const handleDiscard = () => {
    setValues(saved);
    setShowErrors(false);
  };

  const formatDateTime = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) : t("legal.neverSaved");

  const publicHref = selectedSlug === "privacy" ? "/privacy" : "/terms";

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
        {/* Cột trái: danh sách 2 văn bản pháp lý */}
        <aside className={cn(ADMIN_CARD_CLASS, "p-4")}>
          <div className="pb-3 border-b border-dashed border-[#E4E4E7]">
            <h2 className="text-body font-semibold text-[#09090B]">{t("legal.listTitle")}</h2>
            <p className="mt-0.5 text-xs text-[#71717A]">{t("legal.listDescription")}</p>
          </div>

          <div className="mt-3 space-y-2">
            {docs.map((doc) => {
              const Icon = doc.slug === "privacy" ? ShieldCheck : Scale;
              const isSelected = doc.slug === selectedSlug;
              const missingEn = doc.isConfigured && (!doc.titleEn?.trim() || !doc.contentEn?.trim());
              const displayTitle =
                (locale === "en" ? doc.titleEn : doc.title)?.trim() ||
                doc.title.trim() ||
                t(`legal.docs.${doc.slug}.name`);

              return (
                <button
                  key={doc.slug}
                  type="button"
                  onClick={() => requestSelectSlug(doc.slug)}
                  className={cn(
                    "w-full cursor-pointer rounded-xl border p-3.5 text-left transition-colors",
                    isSelected
                      ? "border-[#18181B] bg-[#FAFAFA]"
                      : "border-[#E4E4E7] bg-white hover:border-[#D4D4D8] hover:bg-[#FAFAFA]/60"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon size={16} className="shrink-0 text-[#52525B]" aria-hidden />
                      <span className="truncate text-sm font-medium text-[#09090B]">{displayTitle}</span>
                    </div>
                    {doc.version > 0 ? (
                      <span className="shrink-0 rounded-md bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-2xs text-[#52525B]">
                        v{doc.version}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1 font-mono text-2xs text-[#71717A]">
                    /{locale}/{doc.slug}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <AdminStatusText tone={doc.isConfigured ? "success" : "warning"}>
                      {doc.isConfigured ? t("legal.status.saved") : t("legal.status.fallback")}
                    </AdminStatusText>
                    {missingEn ? <span className="text-2xs text-amber-600">{t("missing")} EN</span> : null}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-3 text-xs text-[#71717A]">
            <p className="leading-relaxed">{t("legal.fallbackHint")}</p>
          </div>
        </aside>

        {/* Cột phải: trình soạn thảo + xem trước */}
        <section className={cn(ADMIN_CARD_CLASS, "p-5 sm:p-6")}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-[#E4E4E7] pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#09090B]">
                  {t(`legal.docs.${selectedSlug}.name`)}
                </h2>
                {selectedDoc.version > 0 ? (
                  <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 font-mono text-2xs text-[#52525B]">
                    v{selectedDoc.version}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[#71717A]">
                {t("legal.updatedMeta", {
                  date: formatDateTime(selectedDoc.updatedAt),
                  actor: selectedDoc.updatedByName || "—",
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={publicHref}
                target="_blank"
                rel="noopener"
                className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "inline-flex items-center gap-1.5")}
              >
                <ExternalLink size={14} aria-hidden />
                {t("legal.viewPage")}
              </Link>
              <AdminLangSwitch
                value={lang}
                onChange={setLang}
                label={t("lang")}
                hint={t("legal.langHint")}
                missingLabel={t("missing")}
                status={{
                  vi: titleMissing || contentMissing ? "error" : undefined,
                  en: enIncomplete ? "missing" : undefined,
                }}
              />
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <AdminTextField
              label={t("legal.fields.title")}
              required={lang === "vi"}
              value={values[titleField]}
              onChange={(event) => setField(titleField, event.target.value.slice(0, LEGAL_DOCUMENT_LIMITS.title))}
              placeholder={t("legal.placeholders.title")}
              error={lang === "vi" && titleMissing ? t("legal.errors.titleRequired") : undefined}
            />

            <AdminField
              label={t("legal.fields.effectiveDate")}
              hint={t("legal.hints.effectiveDate")}
            >
              <AdminDatePicker
                value={values.effectiveDate}
                onChange={(next) => setField("effectiveDate", next)}
              />
            </AdminField>
          </div>

          <div className="mt-4">
            <AdminTextArea
              label={t("legal.fields.subtitle")}
              hint={t("legal.hints.subtitle")}
              rows={2}
              value={values[subtitleField]}
              onChange={(event) =>
                setField(subtitleField, event.target.value.slice(0, LEGAL_DOCUMENT_LIMITS.subtitle))
              }
              placeholder={t("legal.placeholders.subtitle")}
            />
          </div>

          <div className="mt-5 border-t border-dashed border-[#E4E4E7] pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#71717A]">
                <FileText size={14} aria-hidden />
                <span className="tabular-nums">
                  {t("legal.stats", { sections: previewSections.length, words })}
                </span>
              </div>
              <AdminSegmentedControl<"write" | "preview">
                value={mode}
                onChange={setMode}
                options={[
                  { value: "write", label: t("legal.mode.write") },
                  { value: "preview", label: t("legal.mode.preview") },
                ]}
              />
            </div>

            {mode === "write" ? (
              <AdminTextArea
                label={t("legal.fields.content")}
                hint={t("legal.hints.content")}
                required={lang === "vi"}
                rows={16}
                autoResize={false}
                value={values[contentField]}
                onChange={(event) =>
                  setField(contentField, event.target.value.slice(0, LEGAL_DOCUMENT_LIMITS.content))
                }
                placeholder={t("legal.placeholders.content")}
                error={lang === "vi" && contentMissing ? t("legal.errors.contentRequired") : undefined}
                textareaClassName="min-h-[360px] font-mono text-sm leading-6"
              />
            ) : (
              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
                {previewSections.length === 0 ? (
                  <p className="text-sm text-[#71717A]">{t("legal.previewEmpty")}</p>
                ) : (
                  <div className="space-y-6">
                    {previewSections.map((section) => (
                      <div key={section.id} className="space-y-2.5">
                        <h3 className="text-body font-semibold text-[#09090B]">{section.title}</h3>
                        {section.blocks.map((block, index) =>
                          block.type === "paragraph" ? (
                            <p key={index} className="text-sm leading-relaxed text-[#3F3F46]">
                              {block.text}
                            </p>
                          ) : (
                            <ul key={index} className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#3F3F46]">
                              {block.items.map((item, itemIdx) => (
                                <li key={itemIdx}>{item}</li>
                              ))}
                            </ul>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Thanh lưu dưới cùng */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#E4E4E7] pt-4">
            <p className="text-xs text-[#71717A]">
              {dirty ? t("unsaved") : t("legal.savedNotice")}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDiscard}
                disabled={!dirty || saveMutation.isPending}
                className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "inline-flex items-center gap-1.5")}
              >
                <RotateCcw size={14} aria-hidden />
                {t("discard")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!dirty || saveMutation.isPending}
                className={ADMIN_PRIMARY_BUTTON_CLASS}
              >
                {saveMutation.isPending ? t("saving") : t("save")}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Chặn rời trang khi chưa lưu */}
      <AdminUnsavedChangesDialog isDirty={dirty} />

      {/* Xác nhận khi đổi giữa Điều khoản & Chính sách bảo mật mà chưa lưu */}
      <AdminDialog
        open={pendingSlug !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSlug(null);
        }}
        title={t("legal.unsavedSwitch.title")}
        tone="danger"
        footer={
          <AdminDialogFooter>
            <button
              type="button"
              onClick={() => setPendingSlug(null)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => {
                const target = pendingSlug;
                setPendingSlug(null);
                if (target) applyDocSelection(target);
              }}
              className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
            >
              {t("legal.unsavedSwitch.confirm")}
            </button>
          </AdminDialogFooter>
        }
      >
        <p className="text-sm leading-relaxed text-[#52525B]">{t("legal.unsavedSwitch.description")}</p>
      </AdminDialog>
    </>
  );
}
