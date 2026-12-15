import { notFound } from "next/navigation";
import { SaleEventEditor, getSaleEventEditorQuery } from "@/features/admin/modules/sale-events";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminNewSaleEventPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requireAdminPage(ADMIN_MODULE_ACCESS.saleEvents);
  // ?from=<id>: nhân bản — form khởi đầu bằng phạm vi, mức giảm, giá đặt tay của chương trình gốc
  const { from } = await searchParams;
  const fromId = typeof from === "string" && UUID_PATTERN.test(from) ? from : null;
  const data = await getSaleEventEditorQuery(null, fromId);
  if (!data) notFound();

  return (
    <AdminPage>
      <SaleEventEditor key={fromId ?? "new"} data={data} />
    </AdminPage>
  );
}
