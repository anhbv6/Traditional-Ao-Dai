import { getLocale } from "next-intl/server";
import { StockHistoryBoard, getStockHistoryQuery } from "@/features/admin/modules/inventory-history";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

export default async function AdminInventoryHistoryPage() {
  await requireAdminPage(ADMIN_MODULE_ACCESS.inventoryHistory);
  const locale = (await getLocale()) === "en" ? "en" : "vi";
  const data = await getStockHistoryQuery(locale);

  return (
    <AdminPage>
      <StockHistoryBoard data={data} />
    </AdminPage>
  );
}
