"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MessageSquare,
  RotateCcw,
  Ruler,
  Scissors,
  SendHorizontal,
  ShoppingBag,
  UserCheck,
  UserMinus,
  X,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, MAX_IMAGE_BYTES, type Locale } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  AdminButton,
  AdminPageHeader,
  AdminSearchInput,
  AdminStatusText,
} from "@/features/admin/core/ui";
import {
  assignSupportConversationAction,
  getSupportChatDeskAction,
  getSupportConversationAction,
  replySupportConversationAction,
  updateSupportConversationStatusAction,
} from "../../actions/supportChat.actions";
import {
  type SupportChatDeskData,
  type SupportConversationDetail,
  type SupportConversationListItem,
} from "../../types/supportChat.types";

type DeskTab = "OPEN" | "MINE" | "ACTIVE" | "RESOLVED";

const QUICK_REPLIES = [
  {
    key: "hours",
    vi: "Dạ tiệm Thiên Canh mở cửa từ 08:30 – 20:30 hằng ngày ạ. Bạn có thể ghé thử áo bất cứ lúc nào trong khung giờ này nhé.",
    en: "Thiên Canh is open daily from 08:30 to 20:30. Feel free to drop by for a fitting anytime during these hours.",
  },
  {
    key: "measure",
    vi: "Để đặt may đo, bạn gửi giúp tiệm chiều cao, cân nặng và số đo 3 vòng (ngực – eo – mông) để thợ tư vấn phom chuẩn nhất nhé.",
    en: "For bespoke tailoring, please share your height, weight, and bust–waist–hips measurements so our tailor can recommend the best fit.",
  },
  {
    key: "deposit",
    vi: "Đơn may đo theo số đo sẽ đặt cọc trước 30% – 50% khi chốt vải, phần còn lại thanh toán khi nhận áo ạ.",
    en: "Bespoke orders require a 30%–50% deposit upon fabric confirmation, with the balance paid on delivery.",
  },
  {
    key: "fitting",
    vi: "Dạ tiệm đã ghi nhận lịch hẹn thử áo của bạn. Trước ngày hẹn tiệm sẽ nhắn nhắc bạn một lần nữa nhé.",
    en: "We've noted your fitting appointment and will send you a quick reminder beforehand.",
  },
] as const;

export function SupportChatDesk({ initialData }: { initialData: SupportChatDeskData }) {
  const t = useTranslations("AdminPage.supportChat");
  const tPage = useTranslations("AdminPage.pages.supportChat");
  const format = useFormatter();
  const locale: Locale = useLocale() === "en" ? "en" : "vi";
  const notify = useNotify();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DeskTab>("OPEN");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialData.conversations[0]?.id ?? null);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const listEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const deskQuery = useQuery({
    queryKey: ["admin-support-chat-desk"],
    queryFn: async () => {
      const res = await getSupportChatDeskAction();
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    initialData,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  const conversations = deskQuery.data.conversations;
  const currentUserId = deskQuery.data.currentUserId;

  const detailQuery = useQuery({
    queryKey: ["admin-support-chat-detail", selectedId],
    queryFn: async () => {
      if (!selectedId) return null;
      const res = await getSupportConversationAction({ conversationId: selectedId });
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    enabled: Boolean(selectedId),
    refetchInterval: selectedId ? 4000 : false,
    refetchIntervalInBackground: false,
  });

  const detail: SupportConversationDetail | null = detailQuery.data ?? null;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [detail?.messages.length, selectedId]);

  const syncAfterMutation = (updated: SupportConversationDetail) => {
    queryClient.setQueryData(["admin-support-chat-detail", updated.id], updated);
    void queryClient.invalidateQueries({ queryKey: ["admin-support-chat-desk"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-support-unread-count"] });
  };

  const replyMutation = useMutation({
    mutationFn: async (payload: { conversationId: string; content: string; attachments: string[] }) => {
      const res = await replySupportConversationAction(payload);
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: (updated) => {
      setDraft("");
      setAttachments([]);
      syncAfterMutation(updated);
    },
    onError: (err) => notify.error(err, "SUPPORT_CHAT_REPLY_FAILED"),
  });

  const assignMutation = useMutation({
    mutationFn: async (payload: { conversationId: string; assignToMe: boolean }) => {
      const res = await assignSupportConversationAction(payload);
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: (updated) => syncAfterMutation(updated),
    onError: (err) => notify.error(err, "SUPPORT_CHAT_UPDATE_FAILED"),
  });

  const statusMutation = useMutation({
    mutationFn: async (payload: { conversationId: string; status: "OPEN" | "RESOLVED" }) => {
      const res = await updateSupportConversationStatusAction(payload);
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: (updated) => syncAfterMutation(updated),
    onError: (err) => notify.error(err, "SUPPORT_CHAT_UPDATE_FAILED"),
  });

  const keyword = search.trim().toLowerCase();
  const matchesTab = (c: SupportConversationListItem, target: DeskTab) => {
    if (target === "OPEN") return c.status === "OPEN" || c.unreadByAdmin > 0;
    if (target === "MINE") return c.assignedStaffId === currentUserId && c.status !== "RESOLVED";
    if (target === "ACTIVE") return c.status !== "RESOLVED";
    return c.status === "RESOLVED";
  };

  const counts: Record<DeskTab, number> = {
    OPEN: conversations.filter((c) => matchesTab(c, "OPEN")).length,
    MINE: conversations.filter((c) => matchesTab(c, "MINE")).length,
    ACTIVE: conversations.filter((c) => matchesTab(c, "ACTIVE")).length,
    RESOLVED: conversations.filter((c) => matchesTab(c, "RESOLVED")).length,
  };

  const visibleList = conversations.filter((c) => {
    if (!matchesTab(c, tab)) return false;
    if (!keyword) return true;
    return [c.displayName, c.contactLine ?? "", c.lastMessagePreview ?? ""].some((v) =>
      v.toLowerCase().includes(keyword)
    );
  });

  const handleUploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify.error("ONLY_IMAGE_FILES_ALLOWED");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify.error("IMAGE_TOO_LARGE");
      return;
    }
    if (attachments.length >= 3) return;

    setIsUploading(true);
    try {
      const res = await uploadImageApi(file, "support");
      if (res?.data?.url) {
        setAttachments((prev) => [...prev, res.data.url].slice(0, 3));
      }
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!selectedId || replyMutation.isPending) return;
    const content = draft.trim();
    if (!content && attachments.length === 0) return;
    replyMutation.mutate({ conversationId: selectedId, content, attachments });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const statusTone = (status: SupportConversationListItem["status"]) =>
    status === "OPEN" ? "warning" : status === "WAITING_CUSTOMER" ? "success" : "neutral";

  return (
    <div className="space-y-4">
      <AdminPageHeader
        icon={MessageSquare}
        eyebrow={tPage("eyebrow")}
        title={tPage("title")}
        description={tPage("description")}
      />

      {/* Ngữ cảnh khách hàng ở cột phải (màn >= xl qua RightRail, màn nhỏ ẩn gọn dưới) */}
      <AdminRightRailSlot>
        <section className={cn(ADMIN_CARD_CLASS, "p-4")}>
          <h2 className="text-sm font-semibold text-[#09090B]">{t("contextTitle")}</h2>
          {!detail ? (
            <p className="mt-2 text-xs text-[#71717A]">{t("selectHint")}</p>
          ) : !detail.customerContext ? (
            <div className="mt-3 space-y-1.5 text-xs text-[#71717A]">
              <p className="font-medium text-[#09090B]">{detail.displayName}</p>
              {detail.contactLine && <p>{detail.contactLine}</p>}
              <p className="pt-1">{t("guestContextNote")}</p>
            </div>
          ) : (
            <div className="mt-3 space-y-4 text-xs">
              <div className="space-y-1">
                <Link
                  href={`/admin/customers/${detail.customerContext.id}`}
                  className="text-sm font-semibold text-[#09090B] underline-offset-2 hover:underline"
                >
                  {detail.customerContext.name || detail.displayName}
                </Link>
                {detail.customerContext.phone && <p className="text-[#71717A]">{detail.customerContext.phone}</p>}
                {detail.customerContext.email && <p className="text-[#71717A]">{detail.customerContext.email}</p>}
              </div>

              <div className="border-t border-dashed border-[#E4E4E7] pt-3">
                <p className="mb-1.5 flex items-center gap-1.5 font-medium text-[#09090B]">
                  <Ruler size={13} className="text-[#71717A]" aria-hidden />
                  {t("measurements")}
                </p>
                {detail.customerContext.measurement ? (
                  <p className="text-[#52525B] tabular-nums">
                    {[
                      detail.customerContext.measurement.height ? `${detail.customerContext.measurement.height}cm` : null,
                      detail.customerContext.measurement.weight ? `${detail.customerContext.measurement.weight}kg` : null,
                      detail.customerContext.measurement.bust ||
                      detail.customerContext.measurement.waist ||
                      detail.customerContext.measurement.hips
                        ? `${detail.customerContext.measurement.bust ?? "—"}-${detail.customerContext.measurement.waist ?? "—"}-${detail.customerContext.measurement.hips ?? "—"}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : (
                  <p className="text-[#A1A1AA]">{t("noMeasurements")}</p>
                )}
              </div>

              <div className="border-t border-dashed border-[#E4E4E7] pt-3">
                <p className="mb-2 flex items-center gap-1.5 font-medium text-[#09090B]">
                  <ShoppingBag size={13} className="text-[#71717A]" aria-hidden />
                  {t("recentOrders")}
                </p>
                {detail.customerContext.recentOrders.length === 0 ? (
                  <p className="text-[#A1A1AA]">{t("noOrders")}</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.customerContext.recentOrders.map((order) => (
                      <li key={order.id} className="rounded-lg border border-[#E4E4E7] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="font-mono text-2xs font-semibold text-[#09090B] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <span className="font-mono text-2xs text-[#52525B] tabular-nums">
                            {formatVnd(order.totalAmount, locale)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-2xs text-[#71717A]">
                          <span>{order.orderStatus}</span>
                          {order.isTailored && (
                            <Link
                              href={`/admin/tailoring/${order.id}`}
                              className="inline-flex items-center gap-1 text-[#09090B] hover:underline"
                            >
                              <Scissors size={11} aria-hidden />
                              {t("tailoringSheet")}
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </AdminRightRailSlot>

      <div className={cn(ADMIN_CARD_CLASS, "grid min-h-[580px] overflow-hidden md:grid-cols-[300px_1fr]")}>
        {/* Cột trái: Hàng đợi hội thoại */}
        <aside
          className={cn(
            "flex flex-col border-b border-[#E4E4E7] md:border-b-0 md:border-r",
            selectedId ? "hidden md:flex" : "flex"
          )}
        >
          <div className="space-y-2.5 border-b border-dashed border-[#E4E4E7] p-3">
            <div className="flex flex-wrap gap-1">
              {(["OPEN", "MINE", "ACTIVE", "RESOLVED"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTab(item)}
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    tab === item
                      ? "bg-[#18181B] text-white"
                      : "bg-[#F4F4F5] text-[#52525B] hover:text-[#09090B]"
                  )}
                >
                  {t(`tabs.${item}`)} <span className="ml-0.5 tabular-nums opacity-80">{counts[item]}</span>
                </button>
              ))}
            </div>
            <AdminSearchInput value={search} onChange={setSearch} placeholder={t("searchPlaceholder")} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-dashed divide-[#E4E4E7]">
            {visibleList.length === 0 ? (
              <p className="px-4 py-12 text-center text-xs text-[#71717A]">{t("emptyQueue")}</p>
            ) : (
              visibleList.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={cn(
                    "flex w-full cursor-pointer flex-col gap-1 px-3.5 py-3 text-left transition-colors hover:bg-[#FAFAFA]",
                    selectedId === conv.id && "bg-[#F4F4F5]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[#09090B]">{conv.displayName}</span>
                    {conv.unreadByAdmin > 0 ? (
                      <span className="grid min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 py-0.5 text-2xs font-semibold text-white tabular-nums">
                        {conv.unreadByAdmin}
                      </span>
                    ) : (
                      <span className="shrink-0 text-2xs text-[#A1A1AA]">
                        {format.dateTime(new Date(conv.lastMessageAt), {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-[#71717A]">{conv.lastMessagePreview || "—"}</p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <AdminStatusText tone={statusTone(conv.status)}>{t(`status.${conv.status}`)}</AdminStatusText>
                    <span className="truncate text-2xs text-[#A1A1AA]">
                      {conv.assignedStaffName || (conv.isGuest ? t("guestTag") : t("unassigned"))}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Cột giữa: Khung xử lý hội thoại */}
        <section className={cn("flex min-h-[540px] flex-col", !selectedId && "hidden md:flex")}>
          {!selectedId || !detail ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-[#71717A]">
              {detailQuery.isLoading ? <Loader2 size={18} className="animate-spin" /> : t("selectHint")}
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#E4E4E7] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label={t("backToList")}
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#52525B] hover:bg-[#F4F4F5] md:hidden"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-[#09090B]">{detail.displayName}</h2>
                      <AdminStatusText tone={statusTone(detail.status)}>{t(`status.${detail.status}`)}</AdminStatusText>
                    </div>
                    <p className="truncate text-xs text-[#71717A]">
                      {detail.assignedStaffName
                        ? t("assignedTo", { name: detail.assignedStaffName })
                        : t("unassigned")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <AdminButton
                    variant="secondary"
                    size="xs"
                    icon={detail.assignedStaffId === currentUserId ? <UserMinus size={13} /> : <UserCheck size={13} />}
                    loading={assignMutation.isPending}
                    onClick={() =>
                      assignMutation.mutate({
                        conversationId: detail.id,
                        assignToMe: detail.assignedStaffId !== currentUserId,
                      })
                    }
                  >
                    {detail.assignedStaffId === currentUserId ? t("unassign") : t("assignToMe")}
                  </AdminButton>

                  <AdminButton
                    variant={detail.status === "RESOLVED" ? "secondary" : "primary"}
                    size="xs"
                    icon={detail.status === "RESOLVED" ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
                    loading={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        conversationId: detail.id,
                        status: detail.status === "RESOLVED" ? "OPEN" : "RESOLVED",
                      })
                    }
                  >
                    {detail.status === "RESOLVED" ? t("reopen") : t("markResolved")}
                  </AdminButton>
                </div>
              </header>

              {/* Danh sách tin nhắn */}
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#FAFAFA]/60 px-4 py-4">
                {detail.messages.map((msg) => {
                  if (msg.senderType === "SYSTEM") {
                    return (
                      <div
                        key={msg.id}
                        className="mx-auto max-w-md rounded-lg border border-dashed border-[#E4E4E7] bg-white px-3 py-2 text-center text-xs text-[#71717A]"
                      >
                        {msg.content}
                      </div>
                    );
                  }

                  const isStaff = msg.senderType === "STAFF";
                  return (
                    <div key={msg.id} className={cn("flex flex-col", isStaff ? "items-end" : "items-start")}>
                      <div
                        className={cn(
                          "max-w-[80%] space-y-2 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                          isStaff
                            ? "rounded-br-md bg-[#18181B] text-white"
                            : "rounded-bl-md border border-[#E4E4E7] bg-white text-[#09090B]"
                        )}
                      >
                        {msg.content && <p className="whitespace-pre-wrap break-words">{msg.content}</p>}
                        {msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.attachments.map((src) => (
                              <a
                                key={src}
                                href={src}
                                target="_blank"
                                rel="noreferrer"
                                className="block overflow-hidden rounded-lg border border-black/10"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element -- ảnh đính kèm URL Cloudinary trong hội thoại */}
                                <img src={src} alt="" className="size-24 object-cover" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="mt-1 px-1 text-2xs text-[#A1A1AA]">
                        {msg.senderName ? `${msg.senderName} · ` : ""}
                        {format.dateTime(new Date(msg.createdAt), { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })}
                <div ref={listEndRef} />
              </div>

              {/* Mẫu trả lời nhanh + Ô nhập */}
              <div className="border-t border-[#E4E4E7] bg-white p-3">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((qr) => (
                    <button
                      key={qr.key}
                      type="button"
                      onClick={() => setDraft(locale === "en" ? qr.en : qr.vi)}
                      className="cursor-pointer rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-2xs text-[#52525B] transition-colors hover:border-[#18181B] hover:text-[#09090B]"
                    >
                      {t(`quickReplies.${qr.key}`)}
                    </button>
                  ))}
                </div>

                {attachments.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-2">
                    {attachments.map((src) => (
                      <div key={src} className="relative size-14 overflow-hidden rounded-lg border border-[#E4E4E7]">
                        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước trước khi gửi */}
                        <img src={src} alt="" className="size-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setAttachments((prev) => prev.filter((item) => item !== src))}
                          className="absolute right-0.5 top-0.5 grid size-5 cursor-pointer place-items-center rounded-full bg-black/70 text-white"
                          aria-label={t("removeAttachment")}
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="flex items-end gap-2">
                  <button
                    type="button"
                    disabled={isUploading || attachments.length >= 3}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={t("attachImage")}
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#E4E4E7] text-[#52525B] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isUploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadImage}
                    className="hidden"
                  />

                  <textarea
                    rows={1}
                    maxLength={1000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t("replyPlaceholder")}
                    aria-label={t("replyPlaceholder")}
                    className="max-h-28 min-h-9 flex-1 resize-none rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-sm text-[#09090B] outline-none [field-sizing:content] placeholder:text-xs placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white"
                  />

                  <AdminButton
                    type="submit"
                    variant="primary"
                    size="icon-md"
                    loading={replyMutation.isPending}
                    disabled={!draft.trim() && attachments.length === 0}
                    aria-label={t("send")}
                    icon={<SendHorizontal size={15} />}
                  />
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
