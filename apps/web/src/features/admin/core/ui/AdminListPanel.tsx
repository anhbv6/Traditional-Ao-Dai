"use client";

import { type ReactNode } from "react";
import { Plus, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AdminRightRailSlot, useIsAdminRightRailActive } from "../layout/components/AdminRightRail";
import { findAdminNavGroupInfo } from "../layout/utils/navigation";
import { AdminButton } from "./AdminButton";
import { AdminFilterLabelModeContext } from "./AdminFilterSelect";
import { AdminPageHeader } from "./AdminPage";
import { AdminSearchInput } from "./AdminSearchInput";

export interface AdminListPanelProps {
  icon: LucideIcon;
  /** Nhãn nhóm phía trên tiêu đề — nếu không truyền, tự động tra theo URL menu */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Thông tin tóm tắt hiển thị bên phải ở phần header (tương tự AdminPageHeader) */
  meta?: ReactNode;
  /** Nút thao tác ở phần header (tự động chuyển sang thẻ cột phải khi dùng `toolbarPlacement="rail"`) */
  actions?: ReactNode;
  /** Giữ nút thao tác cạnh tiêu đề (mặc định `true` để nút Thêm luôn nằm bên phải tiêu đề trang). */
  keepActionsInHeader?: boolean;
  /** Bộ lọc (thường là các AdminFilterSelect) */
  filters?: ReactNode;
  search?: { value: string; onChange: (value: string) => void; placeholder: string };
  /** Nút tạo mới */
  action?: { label: string; onClick: () => void };
  /**
   * Vị trí đặt thanh lọc, tìm kiếm & nút thao tác trên màn desktop `>= xl`:
   * - `"rail"` (mặc định): chuyển gọn vào cột phải `AdminRightRail` khi màn danh sách không có thẻ phụ riêng.
   * - `"inline"`: giữ ngang ngay phía trên bảng (dùng cho các màn đã có thẻ chuyên biệt ở cột phải).
   */
  toolbarPlacement?: "rail" | "inline";
}

/**
 * Khối đầu màn danh sách admin:
 * - Header chuẩn AdminPageHeader (eyebrow + icon, tiêu đề, mô tả).
 * - Trên màn `>= xl` (mặc định `toolbarPlacement="rail"`): đưa nút tạo mới, tìm kiếm và bộ lọc vào 1 thẻ tối giản
 *   trong cột phải `AdminRightRail` để vùng bảng bên trái thoáng và rộng tối đa.
 * - Trên màn nhỏ hơn `< xl` (hoặc `toolbarPlacement="inline"`): hiển thị thanh công cụ ngang ngay trên bảng.
 */
export function AdminListPanel({
  icon: Icon,
  eyebrow,
  title,
  description,
  meta,
  actions,
  keepActionsInHeader = true,
  filters,
  search,
  action,
  toolbarPlacement = "rail",
}: AdminListPanelProps) {
  const pathname = usePathname();
  const tNav = useTranslations("AdminPage.nav");
  const tList = useTranslations("AdminPage.listPanel");
  const isRailActive = useIsAdminRightRailActive();

  let resolvedEyebrow = eyebrow;
  if (!resolvedEyebrow && pathname) {
    const info = findAdminNavGroupInfo(pathname);
    if (info?.groupKey) {
      resolvedEyebrow = tNav(`groups.${info.groupKey}`);
    } else if (info?.leafKey) {
      resolvedEyebrow = tNav(info.leafKey);
    }
  }

  const headerActionButton = action ? (
    <AdminButton variant="primary" icon={<Plus size={16} />} onClick={action.onClick}>
      {action.label}
    </AdminButton>
  ) : null;
  const hasToolbar = Boolean(filters || search || (!keepActionsInHeader && action));
  const railActions = keepActionsInHeader ? undefined : actions;
  const railAction = keepActionsInHeader ? undefined : action;
  const hasRailControls = Boolean(filters || search || railAction || railActions);
  const renderInRail = toolbarPlacement === "rail" && isRailActive && hasRailControls;
  const headerActions =
    renderInRail && !keepActionsInHeader
      ? undefined
      : headerActionButton || actions
        ? (
            <>
              {headerActionButton}
              {actions}
            </>
          )
        : undefined;

  return (
    <>
      <AdminPageHeader
        icon={Icon}
        eyebrow={resolvedEyebrow}
        title={title}
        description={description}
        meta={meta}
        actions={headerActions}
      />

      {renderInRail ? (
        <AdminRightRailSlot>
          <aside className="w-full divide-y divide-dashed divide-[#E4E4E7] rounded-2xl border border-[#E4E4E7] bg-white shadow-2xs">
            {(railAction || railActions) && (
              <div className="flex flex-col gap-2 p-4 [&>a]:w-full [&>a]:justify-center [&>button]:w-full [&>button]:justify-center">
                {railAction && (
                  <button
                    type="button"
                    onClick={railAction.onClick}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-sm font-medium text-white transition-colors hover:bg-[#09090B]"
                  >
                    <Plus size={16} aria-hidden />
                    {railAction.label}
                  </button>
                )}
                {railActions}
              </div>
            )}

            {search && (
              <div className="p-4">
                <p className="mb-2 text-xs font-medium text-[#71717A]">{tList("search")}</p>
                <AdminSearchInput
                  value={search.value}
                  onChange={search.onChange}
                  placeholder={search.placeholder}
                  className="w-full"
                />
              </div>
            )}

            {filters && (
              <div className="p-4">
                <AdminFilterLabelModeContext.Provider value="stacked">
                  <div className="grid grid-cols-2 gap-2.5 [&>*]:w-full! [&>*:only-child]:col-span-2">{filters}</div>
                </AdminFilterLabelModeContext.Provider>
              </div>
            )}
          </aside>
        </AdminRightRailSlot>
      ) : (
        hasToolbar && (
          <section>
            <div className="flex flex-wrap items-center gap-3">
              {/* Đồng bộ chiều rộng từng filter (13.5rem = 216px), tối đa 4 filter mỗi dòng rồi tự xuống dòng */}
              {filters && (
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:max-w-[calc(4*13.5rem+3*0.75rem)] sm:flex-row sm:flex-wrap sm:items-center [&>*]:w-full! sm:[&>*]:w-54!">
                  {filters}
                </div>
              )}

              {/* Cụm tìm kiếm luôn dạt phải; thiếu chỗ thì tự xuống dòng */}
              {(search || railAction) && (
                <div className="flex min-w-[280px] flex-1 items-center justify-end gap-2">
                  {search && (
                    <AdminSearchInput
                      value={search.value}
                      onChange={search.onChange}
                      placeholder={search.placeholder}
                      className="flex-1 sm:max-w-72"
                    />
                  )}
                  {railAction && (
                    <button
                      type="button"
                      onClick={railAction.onClick}
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-sm font-medium text-[#09090B] transition-colors hover:bg-[#FAFAFA]"
                    >
                      {railAction.label}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )
      )}
    </>
  );
}
