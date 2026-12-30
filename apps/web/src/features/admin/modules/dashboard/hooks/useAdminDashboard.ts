"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNotify } from "@/hooks/useNotify";
import {
  getDashboardActionQueueAction,
  getDashboardKpisAction,
  getLowFabricsAction,
  getPipelineAction,
  getTodayAppointmentsAction,
  hideFabricProductAction,
  moveOrderStageAction,
} from "../actions/dashboard.actions";
import { type LowFabric, type PipelineCard, type PipelineStage } from "../types/dashboard.types";

// Số ngày còn lại / giờ hẹn đã qua tính lúc tải → làm mới định kỳ để luôn đúng trong ngày
const REFRESH_MS = 5 * 60 * 1000;

const KEYS = {
  kpis: ["admin", "dashboard", "kpis"],
  actionQueue: ["admin", "dashboard", "actionQueue"],
  pipeline: ["admin", "dashboard", "pipeline"],
  appointments: ["admin", "dashboard", "appointments"],
  fabrics: ["admin", "dashboard", "fabrics"],
} as const;

export interface DashboardAccess {
  /** Kanban điều phối may đo (MANAGE_ORDERS hoặc UPDATE_TAILORING) */
  operations: boolean;
  /** Đơn hàng & lịch hẹn hôm nay (MANAGE_ORDERS) */
  orders: boolean;
  /** Số liệu xưởng may đo (UPDATE_TAILORING) */
  tailoring: boolean;
  /** Cảnh báo kho vải (MANAGE_INVENTORY) */
  inventory: boolean;
  /** Tài chính thực thu / công nợ (VIEW_REPORTS) */
  reports: boolean;
  /** Có ít nhất 1 khối được phép hiển thị */
  hasAnyAccess: boolean;
}

/** Kết quả Server Action → dữ liệu hoặc ném mã lỗi để React Query / useNotify xử lý */
function unwrap<T>(res: { success: true; data: T } | { success: false; error?: string }): T {
  if (!res.success) throw new Error(res.error || "DEFAULT_ERROR");
  return res.data;
}

export function useAdminDashboard(access: DashboardAccess) {
  const queryClient = useQueryClient();
  const notify = useNotify();

  const kpisEnabled = access.reports || access.orders || access.tailoring;

  const kpisQuery = useQuery({
    queryKey: KEYS.kpis,
    enabled: kpisEnabled,
    queryFn: async () => unwrap(await getDashboardKpisAction()),
  });

  const actionQueueQuery = useQuery({
    queryKey: KEYS.actionQueue,
    enabled: access.hasAnyAccess,
    refetchInterval: REFRESH_MS,
    queryFn: async () => unwrap(await getDashboardActionQueueAction()),
  });

  const pipelineQuery = useQuery({
    queryKey: KEYS.pipeline,
    enabled: access.operations,
    refetchInterval: REFRESH_MS,
    queryFn: async () => unwrap(await getPipelineAction()),
  });

  const appointmentsQuery = useQuery({
    queryKey: KEYS.appointments,
    enabled: access.orders,
    refetchInterval: REFRESH_MS,
    queryFn: async () => unwrap(await getTodayAppointmentsAction()),
  });

  const fabricsQuery = useQuery({
    queryKey: KEYS.fabrics,
    enabled: access.inventory,
    queryFn: async () => unwrap(await getLowFabricsAction()),
  });

  // Chuyển cột Kanban: cập nhật ngay trên giao diện, lỗi thì trả lại vị trí cũ
  const moveStage = useMutation({
    mutationFn: async ({ orderId, stage }: { orderId: string; stage: PipelineStage }) => {
      const res = await moveOrderStageAction(orderId, stage);
      if (!res.success) throw new Error(res.error);
    },
    onMutate: async ({ orderId, stage }) => {
      await queryClient.cancelQueries({ queryKey: KEYS.pipeline });
      const previous = queryClient.getQueryData<PipelineCard[]>(KEYS.pipeline);
      queryClient.setQueryData<PipelineCard[]>(KEYS.pipeline, (cards) =>
        cards?.map((card) => (card.orderId === orderId ? { ...card, stage } : card))
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(KEYS.pipeline, context?.previous);
      notify.error(error, "ORDER_STATUS_UPDATE_FAILED");
    },
    onSettled: () => {
      // Công đoạn áo + số liệu thẻ đổi theo → tải lại từ server
      void queryClient.invalidateQueries({ queryKey: KEYS.pipeline });
      void queryClient.invalidateQueries({ queryKey: KEYS.kpis });
      void queryClient.invalidateQueries({ queryKey: KEYS.actionQueue });
    },
  });

  const hideProduct = useMutation({
    mutationFn: async (productId: string) => {
      const res = await hideFabricProductAction(productId);
      if (!res.success) throw new Error(res.error);
    },
    onSuccess: (_data, productId) => {
      queryClient.setQueryData<LowFabric[]>(KEYS.fabrics, (fabrics) =>
        fabrics?.map((f) => (f.product?.id === productId ? { ...f, product: { ...f.product, isActive: false } } : f))
      );
    },
    onError: (error) => notify.error(error, "PRODUCT_UPDATE_FAILED"),
  });

  return {
    kpis: kpisQuery.data,
    isLoadingKpis: kpisQuery.isPending && kpisEnabled,
    actionQueue: actionQueueQuery.data,
    isLoadingActionQueue: actionQueueQuery.isPending && access.hasAnyAccess,
    pipeline: pipelineQuery.data ?? [],
    isLoadingPipeline: pipelineQuery.isPending && access.operations,
    appointments: appointmentsQuery.data ?? [],
    isLoadingAppointments: appointmentsQuery.isPending && access.orders,
    fabrics: fabricsQuery.data ?? [],
    isLoadingFabrics: fabricsQuery.isPending && access.inventory,
    moveStage: (orderId: string, stage: PipelineStage) => moveStage.mutate({ orderId, stage }),
    hideProduct: (productId: string) => hideProduct.mutate(productId),
    hidingProductId: hideProduct.isPending ? hideProduct.variables : null,
  };
}
