"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { performReturnTicketAction } from "../actions/returns.actions";
import { type AfterSalesTicket, type TicketAction } from "../types/returns.types";

/** Thực thi thao tác trên phiếu bảo hành & hoàn trả qua Server Action thật */
export function useReturnTicketAction(onSuccess?: (updated: AfterSalesTicket) => void) {
  const t = useTranslations("AdminPage.returns");
  const notify = useNotify();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: { ticket: AfterSalesTicket; action: TicketAction }) =>
      performReturnTicketAction({ ticketId: input.ticket.id, action: input.action }),
    onSuccess: (res, { ticket, action }) => {
      if (!res.success) return notify.error(res.error, "RETURN_TICKET_UPDATE_FAILED");
      notify.success(t(`toast.${action.kind}`, { code: ticket.code }));
      onSuccess?.(res.data);
      router.refresh();
    },
    onError: () => notify.error("RETURN_TICKET_UPDATE_FAILED"),
  });
}
