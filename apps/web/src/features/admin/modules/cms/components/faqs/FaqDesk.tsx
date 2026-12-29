"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { useMutation } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, MoreHorizontal, Plus, Star, Trash2, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminCheckboxField,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { deleteFaqAction, reorderFaqsAction, updateFaqAction } from "../../actions/cms.actions";
import { type AdminFaq, type AdminFaqTopic, type FaqFormValues } from "../../types/cms.types";
import { FAQ_LIMITS } from "../../utils/cmsRules";
import { CreateFaqTopicDialog } from "../dialog/CreateFaqTopicDialog";

type TopicFilter = string;

/**
 * Bàn soạn FAQ hai khung: trái là câu hỏi gom theo chủ đề và có nút đổi thứ tự,
 * phải là khung soạn của câu đang chọn kèm xem trước dạng accordion như khách thấy. Vùng hẹp: khung soạn thay chỗ danh sách.
 */
export function FaqDesk({
  faqs,
  topics,
  search,
  topic,
  selectedId,
  onSelectId,
  onTopicCreated,
}: {
  faqs: AdminFaq[];
  topics: AdminFaqTopic[];
  search: string;
  topic: TopicFilter;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onTopicCreated: (topic: AdminFaqTopic) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();
  const [items, setItems] = useState(faqs);
  const [syncedFrom, setSyncedFrom] = useState(faqs);
  const [collapsedTopics, setCollapsedTopics] = useState<Set<string>>(() => new Set());
  const [prevSelectedId, setPrevSelectedId] = useState(selectedId);
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<{ type: "select"; id: string } | { type: "back" } | null>(null);

  // Server trả dữ liệu mới (router.refresh) → lấy lại danh sách; điều chỉnh state trong render thay vì useEffect
  if (syncedFrom !== faqs) {
    setSyncedFrom(faqs);
    setItems(faqs);
  }
  if (prevSelectedId !== selectedId) {
    setPrevSelectedId(selectedId);
    setEditorDirty(false);
  }

  const requestSelect = (id: string) => {
    if (id === selectedId) return;
    if (editorDirty) {
      setPendingSwitch({ type: "select", id });
      return;
    }
    onSelectId(id);
  };

  const requestBack = () => {
    if (editorDirty) {
      setPendingSwitch({ type: "back" });
      return;
    }
    onSelectId(null);
  };

  const confirmSwitch = () => {
    const target = pendingSwitch;
    setPendingSwitch(null);
    setEditorDirty(false);
    if (!target) return;
    if (target.type === "back") onSelectId(null);
    else onSelectId(target.id);
  };

  const topicCodes = new Set(topics.map((item) => item.code));
  const hasTopic = (code: string | null | undefined): code is string => Boolean(code && topicCodes.has(code));
  const topicLabel = (item: AdminFaqTopic) => (locale === "en" && item.nameEn ? item.nameEn : item.name);

  const keyword = search.trim().toLowerCase();
  const matches = (faq: AdminFaq) =>
    (!keyword || `${faq.question} ${faq.answer} ${faq.questionEn ?? ""} ${faq.answerEn ?? ""}`.toLowerCase().includes(keyword)) &&
    (topic === "ALL" || (topic === "NONE" ? !hasTopic(faq.category) : faq.category === topic));

  const sortedTopics = [...topics].sort((a, b) => a.order - b.order);
  const groups = [
    ...sortedTopics.map((item) => ({
      code: item.code as string | null,
      label: topicLabel(item),
      items: items.filter((faq) => faq.category === item.code).sort((a, b) => a.order - b.order),
    })),
    {
      code: null,
      label: t("topics.none"),
      items: items.filter((faq) => !hasTopic(faq.category)).sort((a, b) => a.order - b.order),
    },
  ].filter((group) => {
    if (group.items.some(matches)) return true;
    // Giữ hiển thị chủ đề mới tạo (chưa có câu hỏi) khi không tìm kiếm bằng từ khóa
    if (!keyword && group.code && (topic === "ALL" || topic === group.code)) return true;
    return false;
  });

  const selected = items.find((faq) => faq.id === selectedId) ?? null;
  const editing = selected !== null;

  const reorder = useMutation({
    mutationFn: ({ category, ids }: { category: string; ids: string[]; rollback: AdminFaq[] }) =>
      reorderFaqsAction({ category, ids }),
    onSuccess: (res, vars) => {
      if (!res.success) {
        setItems(vars.rollback);
        return notify.error(res.error, "FAQ_REORDER_FAILED");
      }
      router.refresh();
    },
    onError: (_error, vars) => {
      setItems(vars.rollback);
      notify.error("FAQ_REORDER_FAILED");
    },
  });

  const isTopicExpanded = (code: string | null) =>
    Boolean(keyword) || topic !== "ALL" || !collapsedTopics.has(code ?? "__none__");

  const toggleTopic = (code: string | null) => {
    const key = code ?? "__none__";
    setCollapsedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const move = (group: { code: string | null; items: AdminFaq[] }, index: number, delta: number) => {
    if (!group.code) return;
    const rollback = items;
    const ids = group.items.map((faq) => faq.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id!);
    // Áp ngay ở client rồi mới gửi — thất bại sẽ hoàn lại từ rollback
    setItems((list) => list.map((faq) => (ids.includes(faq.id) ? { ...faq, order: ids.indexOf(faq.id) } : faq)));
    reorder.mutate({ category: group.code, ids, rollback });
  };

  const list = (
    <div className="min-w-0">
      {groups.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-[#71717A]">{items.length === 0 ? t("faqs.empty") : t("faqs.noMatch")}</p>
      ) : (
        <div className="divide-y divide-dashed divide-[#E4E4E7]">
          {groups.map((group) => {
            const expanded = isTopicExpanded(group.code);
            return (
              <section key={group.code ?? "none"} className="py-2">
                <button
                  type="button"
                  onClick={() => toggleTopic(group.code)}
                  aria-expanded={expanded}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-1.5 text-left text-body font-semibold text-[#09090B] transition-colors hover:bg-[#FAFAFA]"
                >
                  <span className="min-w-0 truncate">{group.label}</span>
                  <ChevronDown
                    size={15}
                    aria-hidden
                    className={cn("shrink-0 text-[#71717A] transition-transform duration-150", !expanded && "-rotate-90")}
                  />
                </button>
                {expanded &&
                  (group.items.length === 0 ? (
                    <p className="px-4 py-2 text-xs text-[#A1A1AA]">{t("faqs.emptyTopic")}</p>
                  ) : (
                    <ol>
                      {group.items.map((faq, index) =>
                        !matches(faq) ? null : (
                          <li key={faq.id} className={cn("group flex items-start gap-2 px-2", selectedId === faq.id && "bg-[#F4F4F5]")}>
                            <button
                              type="button"
                              onClick={() => requestSelect(faq.id)}
                              aria-current={selectedId === faq.id || undefined}
                              className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2.5 text-left"
                            >
                              <span className="mt-0.5 w-5 shrink-0 text-right font-mono text-xs text-[#A1A1AA]">{index + 1}</span>
                              <span className="min-w-0">
                                <span className={cn("line-clamp-2 text-sm", faq.isActive ? "text-[#09090B]" : "text-[#A1A1AA]")}>
                                  {(locale === "en" && faq.questionEn?.trim()) || faq.question}
                                </span>
                                <span className="mt-0.5 flex flex-wrap gap-x-2 text-2xs">
                                  {faq.isFeatured && (
                                    <span className="inline-flex items-center gap-0.5 font-medium text-amber-700">
                                      <Star size={10} className="fill-current" aria-hidden />
                                      {t("faqs.featured")}
                                    </span>
                                  )}
                                  {!faq.isActive && <span className="text-[#71717A]">{t("faqs.hidden")}</span>}
                                  {!(faq.questionEn && faq.answerEn) && <span className="text-amber-700">{t("faqs.noEn")}</span>}
                                </span>
                              </span>
                            </button>
                            {group.code && !keyword && (
                              <span className="flex shrink-0 flex-col py-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                <button type="button" disabled={index === 0 || reorder.isPending} onClick={() => move(group, index, -1)} aria-label={t("faqs.up")} className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-6")}>
                                  <ArrowUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === group.items.length - 1 || reorder.isPending}
                                  onClick={() => move(group, index, 1)}
                                  aria-label={t("faqs.down")}
                                  className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-6")}
                                >
                                  <ArrowDown size={13} />
                                </button>
                              </span>
                            )}
                          </li>
                        )
                      )}
                    </ol>
                  ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className={cn(ADMIN_CARD_CLASS, "@container overflow-hidden")}>
      <div className="admin-split @3xl:admin-split-right gap-0 @3xl:divide-x @3xl:divide-dashed @3xl:divide-[#E4E4E7]">
        <div className={cn(editing && "hidden @3xl:block")}>{list}</div>
        <div className={cn(!editing && "hidden @3xl:block")}>
          {selected ? (
            <FaqEditor
              key={selected.id}
              faq={selected}
              topics={sortedTopics}
              onBack={requestBack}
              onDirtyChange={setEditorDirty}
              onTopicCreated={onTopicCreated}
              onSaved={(faq) => {
                setItems((list) => list.map((item) => (item.id === faq.id ? faq : item)));
                onSelectId(faq.id);
                router.refresh();
              }}
              onDeleted={(id) => {
                setItems((list) => list.filter((faq) => faq.id !== id));
                onSelectId(null);
                router.refresh();
              }}
            />
          ) : (
            <p className="grid h-full min-h-60 place-items-center px-6 text-center text-sm text-[#A1A1AA]">{t("faqs.pick")}</p>
          )}
        </div>
      </div>

      {pendingSwitch && (
        <AdminDialog
          open
          onOpenChange={(next) => !next && setPendingSwitch(null)}
          title={t("faqs.unsavedDialog.title")}
          footer={
            <>
              <button type="button" onClick={() => setPendingSwitch(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("faqs.unsavedDialog.stay")}
              </button>
              <button type="button" onClick={confirmSwitch} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
                {t("faqs.unsavedDialog.confirm")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("faqs.unsavedDialog.body")}</p>
        </AdminDialog>
      )}
    </div>
  );
}

function FaqEditor({
  faq,
  topics,
  onBack,
  onDirtyChange,
  onTopicCreated,
  onSaved,
  onDeleted,
}: {
  faq: AdminFaq;
  topics: AdminFaqTopic[];
  onBack: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onTopicCreated: (topic: AdminFaqTopic) => void;
  onSaved: (faq: AdminFaq) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale();
  const notify = useNotify();
  const { positionMethod, captureAnchor } = useAnchorPositionMethod();
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const topicCodes = new Set(topics.map((item) => item.code));
  const fallbackTopic = topics[0]?.code ?? "sizing";
  const hasValidTopic = Boolean(faq.category && topicCodes.has(faq.category));

  const [values, setValues] = useState<FaqFormValues>({
    question: faq.question,
    questionEn: faq.questionEn ?? "",
    answer: faq.answer,
    answerEn: faq.answerEn ?? "",
    category: hasValidTopic ? faq.category! : fallbackTopic,
    isActive: faq.isActive,
    isFeatured: faq.isFeatured,
  });
  const [initial, setInitial] = useState<FaqFormValues>(() => ({
    question: faq.question,
    questionEn: faq.questionEn ?? "",
    answer: faq.answer,
    answerEn: faq.answerEn ?? "",
    // Nếu FAQ cũ chưa phân loại, initial giữ "" để nút Lưu bật ngay khi mở (gợi ý chủ đề mặc định)
    category: hasValidTopic ? faq.category! : "",
    isActive: faq.isActive,
    isFeatured: faq.isFeatured,
  }));
  const [prevActive, setPrevActive] = useState(faq.isActive);
  const [showErrors, setShowErrors] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingToggleActive, setPendingToggleActive] = useState<boolean | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [addTopicOpen, setAddTopicOpen] = useState(false);

  if (prevActive !== faq.isActive) {
    setPrevActive(faq.isActive);
    setInitial((prev) => ({ ...prev, isActive: faq.isActive }));
    setValues((prev) => ({ ...prev, isActive: faq.isActive }));
  }

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const errors = {
    topic: !topicCodes.has(values.category) ? t("faqs.field.topic") : null,
    question: !values.question.trim() ? t("faqs.errors.question") : null,
    answer: !values.answer.trim() ? t("faqs.errors.answer") : null,
  };
  const field = (vi: "question" | "answer") => (lang === "vi" ? vi : (`${vi}En` as const));
  const set = <Key extends keyof FaqFormValues>(key: Key, value: FaqFormValues[Key]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    onDirtyChange(JSON.stringify(next) !== JSON.stringify(initial));
  };

  const save = useMutation({
    mutationFn: (payload: FaqFormValues) => updateFaqAction({ faqId: faq.id, values: payload }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "FAQ_UPDATE_FAILED");
      const synced: FaqFormValues = {
        question: res.data.question,
        questionEn: res.data.questionEn ?? "",
        answer: res.data.answer,
        answerEn: res.data.answerEn ?? "",
        category: res.data.category ?? fallbackTopic,
        isActive: res.data.isActive,
        isFeatured: res.data.isFeatured,
      };
      setPrevActive(res.data.isActive);
      setValues(synced);
      setInitial(synced);
      setShowErrors(false);
      setConfirmSave(false);
      onDirtyChange(false);
      notify.success(t("toast.faqSaved"));
      onSaved(res.data);
    },
    onError: () => notify.error("FAQ_UPDATE_FAILED"),
  });
  const remove = useMutation({
    mutationFn: () => deleteFaqAction({ faqId: faq.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "FAQ_DELETE_FAILED");
      onDirtyChange(false);
      notify.success(t("toast.faqDeleted"));
      onDeleted(res.data.id);
    },
    onError: () => notify.error("FAQ_DELETE_FAILED"),
  });

  const submit = () => {
    setShowErrors(true);
    if (errors.topic) return notify.error("FAQ_TOPIC_REQUIRED");
    if (errors.question || errors.answer) {
      setLang("vi");
      return;
    }
    setConfirmSave(true);
  };

  const confirmAndSave = () => {
    save.mutate({
      ...values,
      question: values.question.trim(),
      questionEn: values.questionEn.trim(),
      answer: values.answer.trim(),
      answerEn: values.answerEn.trim(),
    });
  };

  const missingEn = !values.questionEn.trim() || !values.answerEn.trim();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-dashed border-[#E4E4E7] px-4 py-3">
        <button type="button" onClick={onBack} aria-label={t("faqs.back")} className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "@3xl:hidden")}>
          <ArrowLeft size={16} />
        </button>
        <h3 className="min-w-0 flex-1 truncate text-lg font-semibold text-[#09090B]">{t("faqs.editTitle")}</h3>
        {dirty && <span className="hidden text-xs text-amber-700 sm:inline">{t("unsaved")}</span>}

        <Popover.Root
          open={popoverOpen}
          onOpenChange={(open, details) => {
            if (open) captureAnchor(details.event);
            setPopoverOpen(open);
          }}
        >
          <Popover.Trigger
            aria-label={t("actions")}
            className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "data-popup-open:bg-[#F4F4F5] data-popup-open:text-[#09090B]")}
          >
            <MoreHorizontal size={17} />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              positionMethod={positionMethod}
              side="bottom"
              align="end"
              sideOffset={6}
              collisionPadding={12}
              className="z-50 outline-none"
            >
              <Popover.Popup className="admin-shell admin-floating w-72 origin-[var(--transform-origin)] rounded-xl border border-[#E4E4E7] bg-white p-3.5 outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
                <AdminCheckboxField
                  checked={values.isActive}
                  onChange={(nextActive) => {
                    setPopoverOpen(false);
                    setPendingToggleActive(nextActive);
                  }}
                  label={t("faqs.field.active")}
                  hint={values.isActive ? t("faqs.visible") : t("faqs.hidden")}
                  disabled={save.isPending}
                  className="mb-2.5 border-b border-[#F4F4F5] px-1 pb-3"
                />
                <Popover.Close
                  onClick={() => setConfirmDelete(true)}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                >
                  <Trash2 size={15} aria-hidden />
                  <span>{t("faqs.delete")}</span>
                </Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>

      <div className="flex-1 space-y-4 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
          <AdminField label={t("faqs.field.topic")} required error={showErrors ? (errors.topic ?? undefined) : undefined}>
            <AdminFilterSelect
              value={values.category}
              onChange={(category) => set("category", category)}
              placeholder={t("faqs.field.topic")}
              invalid={Boolean(showErrors && errors.topic)}
              options={topics.map((item) => ({
                value: item.code,
                label: locale === "en" && item.nameEn ? item.nameEn : item.name,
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
            clearable
            required={lang === "vi"}
            label={`${t("faqs.field.question")} ${tLang(lang)}`}
            value={values[field("question")]}
            onValueChange={(next) => set(field("question"), next.slice(0, FAQ_LIMITS.question))}
            placeholder={t(lang === "vi" ? "faqs.placeholder.question" : "faqs.placeholder.questionEn")}
            error={lang === "vi" && showErrors ? (errors.question ?? undefined) : undefined}
            languageSelector={{
              value: lang,
              languages: ADMIN_CONTENT_LANGS,
              label: t("lang"),
              onChange: setLang,
              missing: missingEn ? { languages: ["en"], label: t("missing") } : undefined,
            }}
          />
        </div>
        <AdminTextArea
          key={`a-${lang}`}
          required={lang === "vi"}
          label={`${t("faqs.field.answer")} ${tLang(lang)}`}
          hint={t("faqs.field.answerHint")}
          rows={7}
          value={values[field("answer")]}
          onChange={(event) => set(field("answer"), event.target.value.slice(0, FAQ_LIMITS.answer))}
          placeholder={t(lang === "vi" ? "faqs.placeholder.answer" : "faqs.placeholder.answerEn")}
          error={lang === "vi" && showErrors ? (errors.answer ?? undefined) : undefined}
        />
        <p className="-mt-2 text-right font-mono text-2xs text-[#A1A1AA]">
          {values[field("answer")].length}/{FAQ_LIMITS.answer}
        </p>
        <AdminCheckboxField
          checked={values.isFeatured}
          onChange={(isFeatured) => set("isFeatured", isFeatured)}
          label={t("faqs.field.featured")}
          hint={t("faqs.field.featuredHint")}
          disabled={save.isPending}
          className="border-t border-dashed border-[#E4E4E7] pt-3"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-dashed border-[#E4E4E7] px-4 py-3">
        {dirty && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => setConfirmRevert(true)}
            className={ADMIN_SECONDARY_BUTTON_CLASS}
          >
            <Undo2 size={15} aria-hidden /> {t("discard")}
          </button>
        )}
        <button type="button" disabled={save.isPending || !dirty} onClick={submit} className={ADMIN_PRIMARY_BUTTON_CLASS}>
          {save.isPending ? t("saving") : t("save")}
        </button>
      </div>

      {confirmRevert && (
        <AdminDialog
          open
          onOpenChange={setConfirmRevert}
          tone="danger"
          title={t("faqs.revertDialog.title")}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirmRevert(false)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setValues(initial);
                  setShowErrors(false);
                  onDirtyChange(false);
                  setConfirmRevert(false);
                }}
                className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
              >
                {t("discard")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("faqs.revertDialog.body")}</p>
        </AdminDialog>
      )}

      {pendingToggleActive !== null && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && setPendingToggleActive(null)}
          title={t(pendingToggleActive ? "faqs.toggleDialog.showTitle" : "faqs.toggleDialog.hideTitle")}
          footer={
            <>
              <button
                type="button"
                onClick={() => setPendingToggleActive(null)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  set("isActive", pendingToggleActive);
                  setPendingToggleActive(null);
                }}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {t(pendingToggleActive ? "faqs.show" : "faqs.hide")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">
            {t(pendingToggleActive ? "faqs.toggleDialog.showBody" : "faqs.toggleDialog.hideBody")}
          </p>
        </AdminDialog>
      )}

      {confirmSave && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !save.isPending && setConfirmSave(false)}
          title={t("faqs.saveDialog.title")}
          description={values.question.trim()}
          footer={
            <>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setConfirmSave(false)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={save.isPending}
                onClick={confirmAndSave}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {save.isPending ? t("saving") : t("save")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("faqs.saveDialog.body")}</p>
        </AdminDialog>
      )}

      {confirmDelete && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && !remove.isPending && setConfirmDelete(false)}
          tone="danger"
          title={t("faqs.deleteDialog.title")}
          footer={
            <>
              <button type="button" onClick={() => setConfirmDelete(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>
                {t("faqs.delete")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("faqs.deleteDialog.body")}</p>
        </AdminDialog>
      )}

      <CreateFaqTopicDialog
        open={addTopicOpen}
        onOpenChange={setAddTopicOpen}
        existingCodes={topics.map((item) => item.code)}
        onCreated={(created) => {
          set("category", created.code);
          onTopicCreated(created);
        }}
      />
    </div>
  );
}
