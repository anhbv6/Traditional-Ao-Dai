import { getStoreReviewsBoardQuery, StoreReviewsBoard } from "@/features/admin/modules/store-reviews";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

export default async function AdminStoreReviewsPage() {
  await requireAdminPage(ADMIN_MODULE_ACCESS.storeReviews);
  const data = await getStoreReviewsBoardQuery();

  return (
    <AdminPage>
      <StoreReviewsBoard data={data} />
    </AdminPage>
  );
}
