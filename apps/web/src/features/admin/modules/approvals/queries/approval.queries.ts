import { prisma } from "../../../core/server/db.server";
import { OPEN_APPROVAL_WHERE, type ApprovalStatus } from "@repo/db";
import { type ApprovalRequestItem } from "../types/approval.types";

/**
 * Đọc danh sách các yêu cầu phê duyệt từ cơ sở dữ liệu (Chỉ dùng cho Server Components hoặc Server Actions).
 * - `openOnly = true`: hàng đợi mở (`OPEN_APPROVAL_WHERE`: PENDING hoặc REFUND đã duyệt nhưng chưa thực chi).
 * - `closedOnly = true`: lịch sử đã chốt (loại bỏ REFUND đang chờ thực chi để không bị trùng với hàng đợi mở).
 */
export async function getApprovalRequestsQuery(
  statuses?: ApprovalStatus[],
  requestedById?: string,
  openOnly = false,
  closedOnly = false,
): Promise<ApprovalRequestItem[]> {
  try {
    const requests = await prisma.approvalRequest.findMany({
      where: {
        ...(openOnly
          ? OPEN_APPROVAL_WHERE
          : statuses
            ? {
                status: { in: statuses },
                ...(closedOnly
                  ? { NOT: { actionType: "REFUND", status: "APPROVED", executedAt: null } }
                  : {}),
              }
            : {}),
        // Giới hạn theo người gửi (STAFF chỉ xem yêu cầu của chính mình)
        ...(requestedById ? { requestedById } : {}),
      },
      include: {
        requestedBy: {
          select: { id: true, name: true, email: true },
        },
        reviewedBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return requests as ApprovalRequestItem[];
  } catch (error) {
    console.error("Lỗi khi query danh sách phê duyệt từ DB:", error);
    throw new Error("APPROVAL_LIST_FAILED");
  }
}
