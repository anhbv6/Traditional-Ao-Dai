import { notFound } from "next/navigation";
import { SaleEventEditor, getSaleEventEditorQuery } from "@/features/admin/modules/sale-events";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminSaleEventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage(ADMIN_MODULE_ACCESS.saleEvents);
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const data = await getSaleEventEditorQuery(id);
  if (!data) notFound();

  return (
    <AdminPage>
      <SaleEventEditor key={id} data={data} />
    </AdminPage>
  );
}
