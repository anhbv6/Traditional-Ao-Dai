"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminUnsavedChangesDialog,
} from "@/features/admin/core/ui";
import { saveSizeChartGridAction } from "../../actions/sizeCharts.actions";
import { type AdminSizeChartDetail } from "../../types/sizeCharts.types";
import { collectGridIssues } from "../../utils/sizeChartGrid";
import { createStarterGrid } from "../../utils/sizeChartStarter";
import { SizeChartGrid } from "../editor/SizeChartGrid";

/**
 * Dialog nhập / sửa lưới số đo của bảng size mẫu (chọn thông số, khoảng min–max, ngưỡng hợp lệ, "Bigsize từ",
 * dán từ Excel). Bảng chưa có hàng size thì mở sẵn các hàng gợi ý theo nhóm hàng.
 */
export function SizeChartGridDialog({
  chart,
  title,
  onOpenChange,
  onDirtyChange,
}: {
  chart: AdminSizeChartDetail;
  /** Tên bảng theo ngôn ngữ đang xem */
  title: string;
  onOpenChange: (open: boolean) => void;
  /** Báo trạng thái thay đổi chưa lưu lên màn cha (VD AdminDetailHeader) */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const t = useTranslations("AdminPage.sizeCharts");
  const notify = useNotify();
  const router = useRouter();
  const [baseline] = useState(() => ({
    columns: chart.columns,
    rows: chart.rows.length > 0 ? chart.rows : createStarterGrid(chart.group).rows,
  }));
  const [columns, setColumns] = useState(baseline.columns);
  const [rows, setRows] = useState(baseline.rows);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<"close" | "reset" | null>(null);

  const issues = collectGridIssues(columns, rows);
  const isDirty = useMemo(
    () => JSON.stringify({ columns, rows }) !== JSON.stringify(baseline),
    [columns, rows, baseline]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const requestClose = () => {
    if (isSaving) return;
    if (isDirty) {
      setConfirmDiscard("close");
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await saveSizeChartGridAction({
        sizeChartId: chart.id,
        columns,
        rows: rows.map(({ sizeLabel, values }) => ({ sizeLabel: sizeLabel.trim(), values })),
      });
      if (!res.success) {
        notify.error(res.error, "SIZE_CHART_UPDATE_FAILED");
        return;
      }
      notify.success(t("gridDialog.saved"));
      onOpenChange(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {!onDirtyChange && <AdminUnsavedChangesDialog isDirty={isDirty} />}
      <AdminDialog
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) requestClose();
        }}
        title={t("gridDialog.title", { name: title })}
        description={t("gridDialog.description")}
        size="5xl"
        footer={
          <>
            {issues.total > 0 && (
              <p role="alert" className="mr-auto flex items-center gap-1.5 text-xs text-rose-600">
                <AlertTriangle size={13} aria-hidden /> {t("gridDialog.issues", { count: issues.total })}
              </p>
            )}
            {isDirty && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmDiscard("reset")}
                className={`${ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}${issues.total === 0 ? " mr-auto" : ""}`}
              >
                <Undo2 size={15} aria-hidden /> {t("dialog.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={isSaving}
              onClick={requestClose}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || issues.total > 0 || (chart.rows.length > 0 && !isDirty)}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {isSaving ? t("processing") : t("gridDialog.save")}
            </button>
          </>
        }
      >
        <SizeChartGrid
          group={chart.group}
          columns={columns}
          rows={rows}
          issues={issues}
          onColumnsChange={setColumns}
          onRowsChange={setRows}
        />
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard !== null}
        onOpenChange={(nextOpen) => !nextOpen && setConfirmDiscard(null)}
        onConfirm={() => {
          if (confirmDiscard === "reset") {
            setColumns(baseline.columns);
            setRows(baseline.rows);
          } else {
            onOpenChange(false);
          }
        }}
      />
    </>
  );
}
