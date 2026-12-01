"use client";

import { Shirt } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AdminTooltip } from "@/features/admin/core/ui";
import { type SkuStockStatus } from "../../types/inventory.types";
import { FREE_SIZE, type SizeSummary } from "../../utils/skuStock";

/** Ảnh dọc 3:4 rộng 48px như bảng sản phẩm — giữ trọn dáng áo */
export function SkuProductThumb({ image, className }: { image: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "grid aspect-[3/4] w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#F4F4F5] ring-1 ring-[#E4E4E7]/70",
        className
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh sản phẩm do admin nhập (URL tùy ý), không qua next/image
        <img src={image} alt="" className="size-full object-contain" />
      ) : (
        <Shirt size={18} className="text-[#A1A1AA]" aria-hidden />
      )}
    </span>
  );
}

/** Chấm màu của SKU — chưa có mã màu thì vòng rỗng */
export function ColorDot({ hex, className }: { hex: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-3 shrink-0 rounded-full border border-black/10", !hex && "border-dashed border-[#A1A1AA]", className)}
      style={hex ? { backgroundColor: hex } : undefined}
    />
  );
}

/** Nhãn size hiển thị — FREE_SIZE dịch thành "Freesize" */
export function useSizeLabel() {
  const t = useTranslations("AdminPage.inventory");
  return (size: string) => (size === FREE_SIZE ? t("freeSize") : size);
}

const QTY_CLASS: Record<SkuStockStatus, string> = {
  OK: "text-[#09090B]",
  LOW: "text-amber-700",
  OUT: "text-rose-600",
};

/**
 * Dải size của một sản phẩm: mỗi ô là ký hiệu size + tổng tồn các màu — gọn phẳng như thẻ kiểm kho.
 * Khi có màu đã hết ở size còn hàng, hiện chấm đỏ nhỏ ngay cạnh tên size và liệt kê từng màu khi rê chuột.
 */
export function SizeStrip({ sizes, muted }: { sizes: SizeSummary[]; muted?: boolean }) {
  const sizeLabel = useSizeLabel();
  const t = useTranslations("AdminPage.inventory");
  return (
    <ul className={cn("flex flex-wrap gap-1.5", muted && "opacity-45")}>
      {sizes.map((item) => {
        const chip = (
          <div
            className={cn(
              "flex min-w-11 flex-col items-center rounded-lg border px-2 py-1 leading-none",
              item.status === "OUT"
                ? "border-rose-200/80 bg-rose-50/40"
                : item.status === "LOW"
                  ? "border-amber-200/80 bg-amber-50/40"
                  : "border-[#E4E4E7] bg-white"
            )}
          >
            <span className="inline-flex items-center gap-1 text-2xs text-[#71717A]">
              <span>{sizeLabel(item.size)}</span>
              {item.hasColorGap && (
                <span aria-hidden className="size-1.5 rounded-full bg-rose-500" />
              )}
            </span>
            <span className={cn("mt-1 font-mono text-sm font-semibold tabular-nums", QTY_CLASS[item.status])}>
              {item.total}
            </span>
          </div>
        );

        const showTooltip = item.colors.length > 1 || item.hasColorGap;
        if (!showTooltip) {
          return <li key={item.size}>{chip}</li>;
        }

        return (
          <li key={item.size}>
            <AdminTooltip
              content={
                <div className="space-y-1">
                  {item.hasColorGap && <p className="font-medium text-rose-300">{t("colorGap")}</p>}
                  <ul className="space-y-0.5">
                    {item.colors.map((c, idx) => (
                      <li key={`${c.name ?? "none"}-${idx}`} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5">
                          <ColorDot hex={c.hex} className="size-2.5 border-white/20" />
                          <span>{c.name ?? t("noColor")}</span>
                        </span>
                        <span className={cn("font-mono tabular-nums", c.stock <= 0 ? "text-rose-300" : "text-zinc-200")}>
                          {c.stock}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              }
            >
              <div tabIndex={0} className="outline-none">
                {chip}
              </div>
            </AdminTooltip>
          </li>
        );
      })}
    </ul>
  );
}
