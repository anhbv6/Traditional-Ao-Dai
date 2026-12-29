"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { lookupOrderApi } from "@/features/orders";
import { submitAfterSalesRequestApi } from "../api/afterSales.api";
import {
  afterSalesRequestSchema,
  type AfterSalesRequestData,
  type AfterSalesRequestInput,
} from "../validations/afterSales.validation";

const DEFAULT_VALUES: AfterSalesRequestInput = {
  itemIndex: "",
  service: "ALTERATION",
  reason: "",
  description: "",
  handover: "STORE",
};

/**
 * Luồng yêu cầu hậu mãi: (1) xác minh đơn bằng mã đơn + SĐT/email (dùng lại API tra cứu đơn),
 * (2) chọn món, loại yêu cầu, lý do, mô tả, cách gửi áo, (3) gửi về API thật tạo ReturnTicket.
 */
export function useAfterSalesRequest() {
  const [contact, setContact] = useState("");

  const form = useForm<AfterSalesRequestInput, unknown, AfterSalesRequestData>({
    resolver: zodResolver(afterSalesRequestSchema),
    mode: "onTouched",
    defaultValues: DEFAULT_VALUES,
  });

  const lookup = useMutation({
    mutationFn: lookupOrderApi,
    onSuccess: (data) => {
      // Đơn chỉ có 1 món → chọn sẵn để khách đỡ thêm một lần bấm
      if (data.items.length === 1) {
        form.setValue("itemIndex", "0");
      }
    },
  });

  const submitMutation = useMutation({ mutationFn: submitAfterSalesRequestApi });

  /** Tra đơn — đổi đơn thì xóa lựa chọn cũ của form */
  const findOrder = (values: { orderCode: string; contact: string }) => {
    const normalizedContact = values.contact.replace(/\s+/g, "");
    setContact(normalizedContact);
    form.reset(DEFAULT_VALUES);
    submitMutation.reset();
    lookup.mutate({ orderCode: values.orderCode, contact: normalizedContact });
  };

  const order = lookup.data ?? null;

  const submit = form.handleSubmit((values) => {
    if (!order) return;
    const itemIndex = Number(values.itemIndex);
    if (!order.items[itemIndex]) return;
    submitMutation.mutate({
      orderCode: order.orderCode,
      contact,
      itemIndex,
      service: values.service,
      reason: values.reason,
      description: values.description,
      handover: values.handover,
      photoCount: 0,
    });
  });

  /** Gửi thêm yêu cầu khác cho cùng đơn */
  const startOver = () => {
    form.reset({
      ...DEFAULT_VALUES,
      itemIndex: order && order.items.length === 1 ? "0" : "",
    });
    submitMutation.reset();
  };

  return {
    form,
    order,
    findOrder,
    lookupError: lookup.error,
    isLookingUp: lookup.isPending,
    submit,
    isSubmitting: submitMutation.isPending,
    result: submitMutation.data ?? null,
    submitError: submitMutation.error,
    startOver,
  };
}
