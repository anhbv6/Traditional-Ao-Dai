"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, FileText, MoreHorizontal, RefreshCw, UserCheck, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { type ApprovalStatus } from "@repo/db";
import { formatVnd, type Locale } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { ADMIN_ACTION_ACCESS, canAccess, useAdminSession } from "@/features/admin/core/session";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminDialog,
  AdminFilterSelect,
  AdminListPanel,
  AdminSecondaryButton,
  AdminStatusText,
  AdminTextArea,
  type AdminStatusTone,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import { executeApprovedRefundAction, getApprovalRequestsAction, reviewApprovalRequestAction } from "../actions/approval.actions";
import { type ApprovalView } from "../schemas/approval.schemas";
import { type ApprovalRequestItem } from "../types/approval.types";

/** Bộ lọc trạng thái của từng màn; hàng đợi chỉ có yêu cầu chờ duyệt nên không cần lọc */
const VIEW_FILTERS: Record<ApprovalView, readonly string[]> = {
  queue: [],
  history: ["ALL", "APPROVED", "REJECTED"],
  mine: ["ALL", "PENDING", "APPROVED", "REJECTED"],
};

const KNOWN_ACTIONS = new Set(["MANUAL_DISCOUNT", "SPECIAL_DISCOUNT", "PRICE_OVERRIDE", "REFUND", "CANCEL_ORDER"]);

const STATUS_TONE: Record<ApprovalStatus, AdminStatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

const PAGE_SIZE = 20;

function readPayloadNumber(payload: Record<string, unknown> | null, key: string): number | null {
  const value = payload?.[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function readPayloadText(payload: Record<string, unknown> | null, key: string): string | null {
  const value = payload?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function AdminApprovalsList({ view }: { view: ApprovalView }) {
  const { user } = useAdminSession({ force: true });
  // Chỉ Super Admin được duyệt/từ chối và chỉ ở màn hàng đợi; server cũng chặn theo quyền + lọc theo người gửi
  const canReview = view === "queue" && canAccess(user, ADMIN_ACTION_ACCESS.reviewApproval);
  const notify = useNotify();
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const tToast = useTranslations("AdminPage.toasts");
  const t = useTranslations("AdminPage.approvals");

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rejectTarget, setRejectTarget] = useState<ApprovalRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [refundTarget, setRefundTarget] = useState<ApprovalRequestItem | null>(null);

  const {
    data: requests = [],
    isFetching: isLoading,
    refetch,
  } = useQuery({
    queryKey: ["admin", "approvals", view, statusFilter],
    queryFn: async () => {
      const status = statusFilter === "ALL" ? undefined : (statusFilter as ApprovalStatus);
      const res = await getApprovalRequestsAction({ view, status });
      if (!res.success) {
        notify.error(res.error, "APPROVAL_LIST_FAILED");
        return [];
      }
      return (res.data ?? []) as ApprovalRequestItem[];
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: { requestId: string; status: "APPROVED" | "REJECTED"; rejectReason?: string }) =>
      reviewApprovalRequestAction(payload),
    onSuccess: (res, variables) => {
      if (!res.success) {
        notify.error(res.error, "APPROVAL_REVIEW_FAILED");
        return;
      }
      if (variables.status === "APPROVED") {
        notify.success(tToast("approveSuccess"));
      } else {
        notify.success(tToast("rejectSuccess"));
        setRejectTarget(null);
        setRejectReason("");
      }
      void refetch();
    },
    onError: () => notify.error("APPROVAL_REVIEW_FAILED"),
  });
  const refundMutation = useMutation({
    mutationFn: (requestId: string) => executeApprovedRefundAction({ requestId, confirmed: true }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "APPROVAL_REVIEW_FAILED");
      notify.success(t("refundExecuted"));
      setRefundTarget(null);
      void refetch();
    },
    onError: () => notify.error("APPROVAL_REVIEW_FAILED"),
  });

  const actionLabel = (action: string) => (KNOWN_ACTIONS.has(action) ? t(`action.${action}`) : action);

  const filteredRequests = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return requests;
    return requests.filter((req) => {
      const ticketCode = readPayloadText(req.payload, "ticketCode") ?? "";
      const haystack = [
        req.description,
        actionLabel(req.actionType),
        req.requestedBy?.name ?? "",
        req.requestedBy?.email ?? "",
        req.reviewedBy?.name ?? "",
        ticketCode,
        req.targetId ?? "",
      ];
      return haystack.some((item) => item.toLowerCase().includes(keyword));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- actionLabel phụ thuộc t ổn định theo locale
  }, [requests, search, t]);

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      notify.error("APPROVAL_REJECT_REASON_REQUIRED");
      return;
    }
    reviewMutation.mutate({
      requestId: rejectTarget.id,
      status: "REJECTED",
      rejectReason: trimmed,
    });
  };

  const columns: AdminTableColumn<ApprovalRequestItem>[] = [
    {
      key: "request",
      header: t("columns.request"),
      cell: (req) => {
        const amount = readPayloadNumber(req.payload, "amount");
        const ticketCode = readPayloadText(req.payload, "ticketCode");
        return (
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#18181B]">
                {actionLabel(req.actionType)}
              </span>
              {amount !== null && (
                <span className="font-mono text-xs font-medium tabular-nums text-[#09090B]">
                  {formatVnd(amount, locale)}
                </span>
              )}
              {ticketCode && (
                <span className="font-mono text-2xs text-[#71717A]">
                  {t("payload.ticket")}: {ticketCode}
                </span>
              )}
            </div>
            <p className="text-body text-[#09090B]">{req.description}</p>
            {req.status === "REJECTED" && req.rejectReason && (
              <p className="text-xs text-rose-700">
                <span className="font-medium">{t("rejectReason")}</span> {req.rejectReason}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "people",
      header: t("columns.people"),
      className: "w-56",
      cell: (req) => (
        <div className="space-y-0.5 text-xs">
          <p className="text-[#09090B]">
            <span className="text-[#71717A]">{t("requestedBy")} </span>
            <span className="font-medium">{req.requestedBy?.name || req.requestedBy?.email}</span>
          </p>
          {req.reviewedBy && (
            <p className="text-[#71717A]">
              {t("reviewedBy")}{" "}
              <span className="font-medium text-[#3F3F46]">{req.reviewedBy.name || req.reviewedBy.email}</span>
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: t("columns.status"),
      className: "w-36",
      cell: (req) => req.actionType === "REFUND" && req.status === "APPROVED" && !req.executedAt
        ? <AdminStatusText tone="warning">{t("awaitingRefund")}</AdminStatusText>
        : <AdminStatusText tone={STATUS_TONE[req.status]}>{t(`filter.${req.status}`)}</AdminStatusText>,
    },
    {
      key: "createdAt",
      header: t("columns.createdAt"),
      align: "right",
      className: "w-44 whitespace-nowrap",
      cell: (req) => (
        <span className="font-mono text-xs tabular-nums text-[#71717A]">
          {format.dateTime(new Date(req.createdAt), { dateStyle: "short", timeStyle: "short" })}
        </span>
      ),
    },
  ];

  const filterOptions = VIEW_FILTERS[view];

  return (
    <div className="space-y-4">
      <AdminListPanel
        icon={UserCheck}
        title={t(`views.${view}.title`)}
        description={t(`views.${view}.description`)}
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
        filters={
          filterOptions.length > 0 ? (
            <AdminFilterSelect
              label={t("statusLabel")}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={filterOptions.map((value) => ({ value, label: t(`filter.${value}`) }))}
              className="w-full sm:w-44"
            />
          ) : undefined
        }
        actions={
          <AdminSecondaryButton onClick={() => void refetch()} disabled={isLoading}>
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            <span>{t("refresh")}</span>
          </AdminSecondaryButton>
        }
      />

      {isLoading && requests.length === 0 ? (
        <div className={`${ADMIN_CARD_CLASS} p-12 text-center text-sm text-[#71717A]`}>
          <RefreshCw size={22} className="mx-auto mb-3 animate-spin text-[#A1A1AA]" />
          <p>{t("loading")}</p>
        </div>
      ) : (
        <AdminDataTable
          rows={filteredRequests}
          getRowId={(row) => row.id}
          columns={columns}
          actionsLabel={t("actionsLabel")}
          pagination={{
            page,
            pageSize: PAGE_SIZE,
            onPageChange: setPage,
          }}
          empty={
            <div className="py-10 text-center text-[#71717A]">
              <FileText size={28} className="mx-auto mb-2.5 text-[#D4D4D8]" />
              <p className="text-sm font-medium text-[#3F3F46]">{t("emptyTitle")}</p>
              <p className="mt-1 text-xs text-[#71717A]">{t("emptyDescription")}</p>
            </div>
          }
          rowActions={(req) => {
            const showReview = canReview && req.status === "PENDING";
            const showExecution = canReview && req.status === "APPROVED" && req.actionType === "REFUND" && !req.executedAt;
            const hasOrder = Boolean(req.targetId);
            if (!showReview && !showExecution && !hasOrder) return null;

            const items: AppMenuEntry[] = [];
            if (showReview) {
              items.push(
                {
                  key: "approve",
                  label: t("approve"),
                  icon: Check,
                  disabled: reviewMutation.isPending,
                  onSelect: () => reviewMutation.mutate({ requestId: req.id, status: "APPROVED" }),
                },
                {
                  key: "reject",
                  label: t("reject"),
                  icon: X,
                  tone: "danger",
                  disabled: reviewMutation.isPending,
                  onSelect: () => {
                    setRejectTarget(req);
                    setRejectReason("");
                  },
                }
              );
            }
            if (showExecution) items.push({ key: "refund-executed", label: t("confirmRefund"), icon: Check, disabled: refundMutation.isPending, onSelect: () => setRefundTarget(req) });
            if ((showReview || showExecution) && hasOrder) {
              items.push({ type: "separator", key: "sep-order" });
            }
            if (hasOrder) {
              items.push({
                key: "open-order",
                label: t("openOrder"),
                icon: ExternalLink,
                href: `/admin/orders/${req.targetId}`,
              });
            }

            return (
              <AppMenu
                align="end"
                items={items}
                trigger={
                  <button
                    type="button"
                    aria-label={t("actionsLabel")}
                    disabled={reviewMutation.isPending}
                    className={ADMIN_ROW_ICON_BUTTON_CLASS}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                }
              />
            );
          }}
        />
      )}

      <AdminDialog
        open={Boolean(refundTarget)}
        onOpenChange={(open) => { if (!open && !refundMutation.isPending) setRefundTarget(null); }}
        icon={Check}
        title={t("confirmRefund")}
        description={t("confirmRefundDescription", { amount: formatVnd(readPayloadNumber(refundTarget?.payload ?? null, "amount") ?? 0, locale) })}
        footer={<>
          <button type="button" disabled={refundMutation.isPending} onClick={() => setRefundTarget(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>{t("cancel")}</button>
          <button type="button" disabled={!refundTarget || refundMutation.isPending} onClick={() => refundTarget && refundMutation.mutate(refundTarget.id)} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>{t("confirmRefund")}</button>
        </>}
      >{null}</AdminDialog>

      <AdminDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !reviewMutation.isPending) {
            setRejectTarget(null);
            setRejectReason("");
          }
        }}
        tone="danger"
        icon={X}
        title={t("rejectDialogTitle")}
        description={t("rejectDialogDescription")}
        footer={
          <>
            <button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={() => {
                setRejectTarget(null);
                setRejectReason("");
              }}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={reviewMutation.isPending || !rejectReason.trim()}
              onClick={handleConfirmReject}
              className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
            >
              {t("confirm")}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {rejectTarget && (
            <p className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-xs text-[#3F3F46]">
              <span className="font-medium text-[#09090B]">{actionLabel(rejectTarget.actionType)}:</span>{" "}
              {rejectTarget.description}
            </p>
          )}
          <AdminTextArea
            label={t("rejectReasonLabel")}
            required
            rows={3}
            maxLength={500}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder={t("rejectReasonPlaceholder")}
          />
        </div>
      </AdminDialog>
    </div>
  );
}
