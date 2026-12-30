import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DevInventoryView } from "@/features/dev-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kiểm kê dự án — Thiên Canh (/dev-view)",
  description: "Màn kiểm kê nội bộ ngoài luồng dự án (chỉ hiển thị ngoài môi trường production).",
  robots: { index: false, follow: false },
};

export default function DevViewPage() {
  // Chỉ mở ngoài môi trường production để không lộ danh sách kiến trúc / nợ kỹ thuật ra công khai
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const apiBase = (process.env.API_INTERNAL_URL || "http://localhost:3001").replace(/\/$/, "");
  const swaggerUrl = `${apiBase.replace("127.0.0.1", "localhost")}/api-docs`;

  return <DevInventoryView swaggerUrl={swaggerUrl} />;
}
