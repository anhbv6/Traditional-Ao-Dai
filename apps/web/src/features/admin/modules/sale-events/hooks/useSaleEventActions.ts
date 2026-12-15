"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  deleteSaleEventAction,
  endSaleEventEarlyAction,
  setSaleEventStatusAction,
} from "../actions/saleEvents.actions";

/** Tạm dừng / tiếp tục / kết thúc sớm / xóa chương trình sale — xong thì báo và tải lại dữ liệu server */
export function useSaleEventActions(onDone?: () => void) {
  const t = useTranslations("AdminPage.saleEvents");
  const notify = useNotify();
  const router = useRouter();

  const finish = (message: string) => {
    notify.success(message);
    onDone?.();
    router.refresh();
  };

  const setStatus = useMutation({
    mutationFn: (input: { saleEventId: string; status: "PUBLISHED" | "PAUSED"; name: string; wasDraft?: boolean }) =>
      setSaleEventStatusAction({ saleEventId: input.saleEventId, status: input.status }),
    onSuccess: (res, vars) => {
      if (!res.success) return notify.error(res.error, "SALE_EVENT_UPDATE_FAILED");
      const msg =
        vars.status === "PAUSED"
          ? t("toast.paused", { name: vars.name })
          : vars.wasDraft
            ? t("toast.published", { name: vars.name })
            : t("toast.resumed", { name: vars.name });
      finish(msg);
    },
    onError: () => notify.error("SALE_EVENT_UPDATE_FAILED"),
  });

  const endEarly = useMutation({
    mutationFn: (input: { saleEventId: string; name: string }) =>
      endSaleEventEarlyAction({ saleEventId: input.saleEventId }),
    onSuccess: (res, vars) => {
      if (!res.success) return notify.error(res.error, "SALE_EVENT_UPDATE_FAILED");
      finish(t("toast.ended", { name: vars.name }));
    },
    onError: () => notify.error("SALE_EVENT_UPDATE_FAILED"),
  });

  const remove = useMutation({
    mutationFn: (input: { saleEventId: string; name: string }) =>
      deleteSaleEventAction({ saleEventId: input.saleEventId }),
    onSuccess: (res, vars) => {
      if (!res.success) return notify.error(res.error, "SALE_EVENT_DELETE_FAILED");
      finish(t("toast.deleted", { name: vars.name }));
    },
    onError: () => notify.error("SALE_EVENT_DELETE_FAILED"),
  });

  return { setStatus, endEarly, remove };
}
