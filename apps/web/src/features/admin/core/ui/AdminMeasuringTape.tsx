import { type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Nền thước dây may đo dùng chung cho khu quản trị (thước cỡ ở Thuộc tính, thước tồn kho Cây vải…):
 * nền giấy kem `#FAF9F5` kèm vạch chia phụ mỗi 8px và vạch chính mỗi 40px dọc mép trên.
 */
export function AdminMeasuringTape({ children, className, style, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cn("relative rounded-lg border border-[#E4E4E7] bg-[#FAF9F5] px-4 pb-3.5 pt-7", className)}
      style={{
        // Vạch chia thước may: vạch phụ mỗi 8px, vạch chính mỗi 40px
        backgroundImage:
          "repeating-linear-gradient(90deg, #D4D4D8 0 1px, transparent 1px 8px), repeating-linear-gradient(90deg, #A1A1AA 0 1px, transparent 1px 40px)",
        backgroundSize: "100% 6px, 100% 13px",
        backgroundRepeat: "no-repeat",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
