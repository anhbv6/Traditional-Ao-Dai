"use server";

import { GoogleGenAI, type Interactions } from "@google/genai";
import { z } from "zod";
import { OPEN_APPROVAL_WHERE } from "@repo/db";
import { LOCALES, toVnd } from "@repo/shared";
import { authorizeAdminAction } from "../../server/adminAuth.server";
import { parseActionInput } from "../../server/actionInput";
import { prisma } from "../../server/db.server";

// Ưu tiên model nhẹ, phản hồi nhanh và ổn định trên Free Tier; fallback sang model còn lại nếu 429/503/timeout
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"] as const;
const MAX_TOOL_ROUNDS = 4;
const MODEL_TIMEOUT_MS = 15_000;

/** Gọi Interactions API có timeout & fallback sang model dự phòng khi chạm rate-limit (429), quá tải (503) hoặc timeout */
async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: Omit<Interactions.CreateModelInteractionParamsNonStreaming, "model" | "stream">
) {
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await ai.interactions.create(
        { ...params, model, stream: false },
        { timeout: MODEL_TIMEOUT_MS }
      );
    } catch (error) {
      lastError = error;
      const status = typeof error === "object" && error !== null && "status" in error ? error.status : null;
      const name = error instanceof Error ? error.name : "";
      const isTimeout = name === "AbortError" || name === "TimeoutError" || name === "APIConnectionTimeoutError";
      if (status !== 503 && status !== 429 && !isTimeout) throw error;
    }
  }
  throw lastError;
}
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOW_STOCK_SKU_THRESHOLD = 2;

const sendAdminAssistantSchema = z.object({
  message: z.string().trim().min(1, "VALIDATION_ERROR").max(1000, "VALIDATION_ERROR"),
  locale: z.enum(LOCALES).default("vi"),
  threadId: z.string().uuid().nullable().optional(),
  previousInteractionId: z.string().trim().max(200).nullable().optional(),
});

const threadIdSchema = z.object({
  threadId: z.string().uuid("VALIDATION_ERROR"),
});

function buildThreadTitle(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57)}...` : clean;
}

function getVnPeriodStarts(now: Date) {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  const dayStart = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - VN_OFFSET_MS);
  const monthStart = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - VN_OFFSET_MS);
  return { dayStart, dayEnd: new Date(dayStart.getTime() + DAY_MS), monthStart };
}

/** Bộ công cụ chỉ đọc (read-only) dành riêng cho tài khoản ADMIN (Mức 2) */
const ADMIN_TOOLS: Interactions.Tool[] = [
  {
    type: "function",
    name: "get_shop_kpis",
    description:
      "Lấy tổng quan KPI hiện tại của tiệm Thiên Canh: doanh thu thực thu hôm nay & tháng này (VND), công nợ còn phải thu, số đơn đang may đo, số đơn gấp/trễ hạn và số lịch hẹn hôm nay.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "get_action_queue",
    description:
      "Lấy số lượng việc cần xử lý ngay: đơn chờ xác nhận, yêu cầu phê duyệt chờ duyệt, phiếu bảo hành/đổi trả mới, SKU sắp hết hàng và đánh giá chờ duyệt.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "get_low_stock_report",
    description:
      "Lấy danh sách các SKU hàng may sẵn đang hết hàng hoặc sắp hết (tồn <= 2) và các cây vải đang dưới ngưỡng cảnh báo.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "get_tailoring_summary",
    description:
      "Lấy tóm tắt xưởng may đo hiện tại: số món theo từng công đoạn (chờ vải, cắt vải, may ráp, thêu đính, thử áo/ủi, hoàn tất) và tối đa 5 đơn may đo sắp đến hạn hoặc trễ hạn nhất.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function",
    name: "get_collections_overview",
    description:
      "Lấy danh sách các bộ sưu tập hiện có kèm trạng thái (DRAFT, COMING_SOON, ACTIVE, ARCHIVED), số sản phẩm và trạng thái ghim trang chủ.",
    parameters: { type: "object", properties: {} },
  },
];

async function runAdminTool(name: string): Promise<unknown> {
  const now = new Date();
  const { dayStart, dayEnd, monthStart } = getVnPeriodStarts(now);

  switch (name) {
    case "get_shop_kpis": {
      const [todayEntries, monthEntries, partialOrders, tailoringOrders, todayAppointments] = await Promise.all([
        prisma.orderPaymentEntry.findMany({
          where: { createdAt: { gte: dayStart, lt: dayEnd } },
          select: { kind: true, amount: true },
        }),
        prisma.orderPaymentEntry.findMany({
          where: { createdAt: { gte: monthStart } },
          select: { kind: true, amount: true },
        }),
        prisma.order.findMany({
          where: {
            paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID"] },
            orderStatus: { notIn: ["CANCELLED", "REFUNDED"] },
          },
          select: { totalAmount: true, paidAmount: true },
        }),
        prisma.order.findMany({
          where: {
            isTailored: true,
            orderStatus: { in: ["PENDING", "CONFIRMED", "IN_PRODUCTION"] },
          },
          select: { dueDate: true },
        }),
        prisma.appointment.count({
          where: { scheduledAt: { gte: dayStart, lt: dayEnd }, status: { not: "CANCELLED" } },
        }),
      ]);

      const netOf = (rows: { kind: string; amount: unknown }[]) =>
        rows.reduce((sum, r) => sum + (r.kind === "REFUND" ? -toVnd(Number(r.amount)) : toVnd(Number(r.amount))), 0);

      const outstandingVnd = partialOrders.reduce(
        (sum, o) => sum + Math.max(0, toVnd(o.totalAmount) - toVnd(o.paidAmount)),
        0
      );
      const urgentThreshold = new Date(now.getTime() + 3 * DAY_MS);
      const urgentOrOverdue = tailoringOrders.filter((o) => o.dueDate && o.dueDate <= urgentThreshold).length;

      return {
        todayRevenueVnd: netOf(todayEntries),
        monthRevenueVnd: netOf(monthEntries),
        outstandingVnd,
        activeTailoringOrders: tailoringOrders.length,
        urgentOrOverdueTailoring: urgentOrOverdue,
        todayAppointments,
      };
    }

    case "get_action_queue": {
      const [pendingOrders, pendingApprovals, newReturns, lowStockSkus, pendingReviews] = await Promise.all([
        prisma.order.count({ where: { orderStatus: "PENDING" } }),
        prisma.approvalRequest.count({ where: OPEN_APPROVAL_WHERE }),
        prisma.returnTicket.count({ where: { status: "NEW" } }),
        prisma.productVariant.count({
          where: {
            size: { not: "CUSTOM" },
            stock: { lte: LOW_STOCK_SKU_THRESHOLD },
            product: { isActive: true, saleMode: { not: "CUSTOM" } },
          },
        }),
        prisma.review.count({ where: { status: "PENDING", deletedAt: null } }),
      ]);
      return { pendingOrders, pendingApprovals, newReturns, lowStockSkus, pendingReviews };
    }

    case "get_low_stock_report": {
      const [skus, fabrics] = await Promise.all([
        prisma.productVariant.findMany({
          where: {
            size: { not: "CUSTOM" },
            stock: { lte: LOW_STOCK_SKU_THRESHOLD },
            product: { isActive: true, saleMode: { not: "CUSTOM" } },
          },
          select: {
            sku: true,
            size: true,
            color: true,
            stock: true,
            product: { select: { name: true, code: true } },
          },
          orderBy: { stock: "asc" },
          take: 15,
        }),
        prisma.fabric.findMany({
          where: { isActive: true },
          select: {
            code: true,
            remainingMeters: true,
            lowStockThreshold: true,
            material: { select: { name: true } },
            colorValue: { select: { name: true } },
          },
          orderBy: { remainingMeters: "asc" },
          take: 30,
        }),
      ]);

      const lowFabrics = fabrics
        .filter((f) => Number(f.remainingMeters) < Number(f.lowStockThreshold))
        .slice(0, 12)
        .map((f) => ({
          code: f.code,
          name: f.colorValue ? `${f.material.name} · ${f.colorValue.name}` : f.material.name,
          color: f.colorValue?.name ?? null,
          remainingMeters: Number(f.remainingMeters),
          thresholdMeters: Number(f.lowStockThreshold),
        }));

      return {
        lowStockSkus: skus.map((s) => ({
          sku: s.sku,
          product: s.product.name,
          size: s.size,
          color: s.color,
          stock: s.stock,
        })),
        lowFabrics,
      };
    }

    case "get_tailoring_summary": {
      const items = await prisma.orderItem.findMany({
        where: {
          isCustomFit: true,
          order: { orderStatus: { in: ["PENDING", "CONFIRMED", "IN_PRODUCTION"] } },
        },
        select: {
          tailoringStatus: true,
          productName: true,
          order: { select: { orderNumber: true, orderStatus: true, dueDate: true, customerName: true } },
        },
        take: 200,
      });

      const byStage: Record<string, number> = {};
      for (const item of items) {
        const stage = item.tailoringStatus === "NOT_APPLICABLE" ? "WAITING_FABRIC" : item.tailoringStatus;
        byStage[stage] = (byStage[stage] ?? 0) + 1;
      }

      const upcoming = items
        .filter((i) => i.order.dueDate && i.tailoringStatus !== "COMPLETED")
        .sort((a, b) => (a.order.dueDate?.getTime() ?? 0) - (b.order.dueDate?.getTime() ?? 0))
        .slice(0, 5)
        .map((i) => ({
          orderNumber: i.order.orderNumber,
          customerName: i.order.customerName,
          productName: i.productName,
          stage: i.tailoringStatus,
          dueDate: i.order.dueDate?.toISOString().slice(0, 10) ?? null,
        }));

      return { totalActiveItems: items.length, byStage, urgentItems: upcoming };
    }

    case "get_collections_overview": {
      const collections = await prisma.collection.findMany({
        where: { deletedAt: null },
        select: {
          code: true,
          name: true,
          status: true,
          showOnHomepage: true,
          _count: { select: { products: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      });
      return {
        collections: collections.map((c) => ({
          code: c.code,
          name: c.name,
          status: c.status,
          showOnHomepage: c.showOnHomepage,
          productCount: c._count.products,
        })),
      };
    }

    default:
      return { error: "UNKNOWN_TOOL" };
  }
}

function buildSystemInstruction(role: "ADMIN" | "STAFF", locale: "vi" | "en"): string {
  const langRule =
    locale === "en"
      ? "Reply in clear, concise English (unless the user writes in Vietnamese, then reply in Vietnamese)."
      : "Trả lời bằng tiếng Việt ngắn gọn, tự nhiên, rõ ý (nếu người dùng viết tiếng Anh thì trả lời bằng tiếng Anh).";

  const brandVoice =
    "Bạn là Trợ lý AI của tiệm áo dài truyền thống Thiên Canh (cảm hứng thủ công vùng cao Tây Bắc, giọng văn chậm rãi, tinh tế, không phô trương).";

  if (role === "ADMIN") {
    return [
      brandVoice,
      langRule,
      "Bạn đang hỗ trợ Quản trị viên (Super Admin) — có quyền dùng các công cụ chỉ đọc để tra cứu số liệu thực tế từ hệ thống (doanh thu, tồn kho SKU/vải, xưởng may, hàng đợi cần xử lý, bộ sưu tập).",
      "Quy tắc bắt buộc:",
      "- Khi câu hỏi liên quan đến số liệu hiện tại của tiệm, LUÔN gọi công cụ tương ứng để lấy dữ liệu thật, tuyệt đối không bịa số.",
      "- Trình bày số tiền theo định dạng VND dễ đọc (VD: 12.450.000 ₫). Trả lời súc tích bằng văn bản thuần (không dùng bảng markdown phức tạp).",
      "- Bạn chỉ có quyền đọc dữ liệu và soạn thảo nội dung (mô tả áo dài, tin nhắn chăm khách, gợi ý bài viết), không tự ý sửa/xóa dữ liệu hệ thống.",
    ].join("\n");
  }

  return [
    brandVoice,
    langRule,
    "Bạn đang hỗ trợ Nhân viên (STAFF) ở chế độ trợ lý soạn thảo & tư vấn nghiệp vụ (Mức 1).",
    "Quy tắc bắt buộc:",
    "- Hỗ trợ viết mô tả sản phẩm áo dài, soạn tin nhắn chăm khách/hẹn thử áo, gợi ý nội dung bài viết và giải đáp quy trình may đo/bảo quản vải.",
    "- Bạn KHÔNG có quyền truy cập dữ liệu nội bộ trong cơ sở dữ liệu (doanh thu, công nợ, tồn kho, đơn hàng, danh sách khách hàng, nhân sự).",
    "- Nếu nhân viên hỏi số liệu thực tế trong DB, hãy lịch sự thông báo rằng tài khoản nhân viên chỉ bật trợ lý soạn thảo & tư vấn (không tra cứu trực tiếp số liệu hệ thống) và hướng dẫn họ xem trên màn hình tương ứng nếu được cấp quyền. Tuyệt đối không bịa số liệu.",
  ].join("\n");
}

/**
 * Server Action: gửi tin nhắn cho Trợ lý Gemini khu quản trị.
 * - STAFF (Mức 1): chỉ chat Gemini hỗ trợ viết lách / nghiệp vụ, không cấp tool đọc DB.
 * - ADMIN (Mức 2): đầy đủ Mức 1 + Function Calling chỉ đọc số liệu thật từ Prisma.
 */
export async function sendAdminAssistantAction(raw: z.input<typeof sendAdminAssistantSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const input = parseActionInput(sendAdminAssistantSchema, raw);
  if (!input.success) return input;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { success: false as const, error: "ASSISTANT_NOT_CONFIGURED" };
  }

  const role: "ADMIN" | "STAFF" = auth.user.role === "ADMIN" ? "ADMIN" : "STAFF";
  const systemInstruction = buildSystemInstruction(role, input.data.locale);
  const tools = role === "ADMIN" ? ADMIN_TOOLS : undefined;

  try {
    // Nếu có threadId thì xác minh phiên thuộc đúng người đang đăng nhập và lấy interactionId đã lưu
    let existingThread: { id: string; title: string; interactionId: string | null } | null = null;
    if (input.data.threadId) {
      try {
        existingThread = await prisma.assistantThread.findFirst({
          where: { id: input.data.threadId, userId: auth.user.id },
          select: { id: true, title: true, interactionId: true },
        });
      } catch (historyReadError) {
        console.warn("Không đọc được AssistantThread (có thể chưa chạy prisma generate):", historyReadError);
      }
    }

    // Chỉ dùng previousInteractionId đã xác minh thuộc đúng thread của tài khoản hiện tại (không tin ID tùy ý từ client)
    const previousInteractionId = existingThread?.interactionId ?? undefined;
    const ai = new GoogleGenAI({ apiKey });

    let interaction = await createInteractionWithFallback(ai, {
      input: input.data.message,
      system_instruction: systemInstruction,
      ...(tools ? { tools } : {}),
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
    });

    // Chỉ ADMIN mới có tools — chạy vòng lặp thực thi function_call tối đa MAX_TOOL_ROUNDS lượt
    for (let round = 0; round < MAX_TOOL_ROUNDS && role === "ADMIN"; round += 1) {
      const steps = interaction.steps ?? [];
      const calls = steps.filter(
        (step): step is Interactions.FunctionCallStep => step.type === "function_call"
      );
      if (calls.length === 0) break;

      const results: Interactions.FunctionResultStep[] = await Promise.all(
        calls.map(async (call) => {
          try {
            const output = await runAdminTool(call.name);
            return {
              type: "function_result" as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(output),
            };
          } catch (toolError) {
            console.error(`Lỗi tool trợ lý admin (${call.name}):`, toolError);
            return {
              type: "function_result" as const,
              call_id: call.id,
              name: call.name,
              is_error: true,
              result: JSON.stringify({ error: "TOOL_EXECUTION_FAILED" }),
            };
          }
        })
      );

      interaction = await createInteractionWithFallback(ai, {
        previous_interaction_id: interaction.id,
        input: results,
        system_instruction: systemInstruction,
        tools,
      });
    }

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
    }

    const nextInteractionId = interaction.id ?? previousInteractionId ?? null;
    let saved: { id: string; title: string; updatedAt: Date } | null = null;
    try {
      saved = await prisma.$transaction(async (tx) => {
        const thread = existingThread
          ? await tx.assistantThread.update({
              where: { id: existingThread.id },
              data: { interactionId: nextInteractionId },
              select: { id: true, title: true, updatedAt: true },
            })
          : await tx.assistantThread.create({
              data: {
                userId: auth.user.id,
                title: buildThreadTitle(input.data.message),
                interactionId: nextInteractionId,
              },
              select: { id: true, title: true, updatedAt: true },
            });

        await tx.assistantMessage.createMany({
          data: [
            { threadId: thread.id, role: "user", content: input.data.message },
            { threadId: thread.id, role: "assistant", content: reply },
          ],
        });

        return thread;
      });
    } catch (historySaveError) {
      // Lỗi lưu lịch sử (vd. chưa chạy prisma generate) không được làm mất câu trả lời AI
      console.warn("Không lưu được lịch sử AssistantThread:", historySaveError);
    }

    return {
      success: true as const,
      data: {
        threadId: saved?.id ?? null,
        title: saved?.title ?? buildThreadTitle(input.data.message),
        updatedAt: (saved?.updatedAt ?? new Date()).toISOString(),
        reply,
        interactionId: nextInteractionId,
      },
    };
  } catch (error) {
    console.error("Lỗi sendAdminAssistantAction:", error);
    return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
  }
}

/** Server Action: lấy danh sách 30 cuộc trò chuyện gần nhất của tài khoản đang đăng nhập */
export async function listAdminAssistantThreadsAction() {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  try {
    const rows = await prisma.assistantThread.findMany({
      where: { userId: auth.user.id },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 30,
    });

    return {
      success: true as const,
      data: rows.map((row) => ({
        id: row.id,
        title: row.title,
        updatedAt: row.updatedAt.toISOString(),
        messageCount: row._count.messages,
      })),
    };
  } catch (error) {
    console.error("Lỗi listAdminAssistantThreadsAction:", error);
    return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
  }
}

/** Server Action: mở lại một cuộc trò chuyện cũ thuộc tài khoản đang đăng nhập */
export async function getAdminAssistantThreadAction(raw: z.input<typeof threadIdSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const input = parseActionInput(threadIdSchema, raw);
  if (!input.success) return input;

  try {
    const thread = await prisma.assistantThread.findFirst({
      where: { id: input.data.threadId, userId: auth.user.id },
      select: {
        id: true,
        title: true,
        interactionId: true,
        messages: {
          select: { id: true, role: true, content: true },
          orderBy: { createdAt: "asc" },
          take: 100,
        },
      },
    });
    if (!thread) return { success: false as const, error: "VALIDATION_ERROR" };

    return {
      success: true as const,
      data: {
        id: thread.id,
        title: thread.title,
        interactionId: thread.interactionId,
        messages: thread.messages.map((m) => ({
          id: m.id,
          role: m.role === "user" ? ("user" as const) : ("assistant" as const),
          content: m.content,
        })),
      },
    };
  } catch (error) {
    console.error("Lỗi getAdminAssistantThreadAction:", error);
    return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
  }
}

/** Server Action: xóa một cuộc trò chuyện trong lịch sử của tài khoản hiện tại */
export async function deleteAdminAssistantThreadAction(raw: z.input<typeof threadIdSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const input = parseActionInput(threadIdSchema, raw);
  if (!input.success) return input;

  try {
    await prisma.assistantThread.deleteMany({
      where: { id: input.data.threadId, userId: auth.user.id },
    });
    return { success: true as const };
  } catch (error) {
    console.error("Lỗi deleteAdminAssistantThreadAction:", error);
    return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
  }
}

/** Server Action: xóa toàn bộ lịch sử trò chuyện của tài khoản hiện tại */
export async function clearAdminAssistantHistoryAction() {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  try {
    await prisma.assistantThread.deleteMany({
      where: { userId: auth.user.id },
    });
    return { success: true as const };
  } catch (error) {
    console.error("Lỗi clearAdminAssistantHistoryAction:", error);
    return { success: false as const, error: "ASSISTANT_REQUEST_FAILED" };
  }
}
