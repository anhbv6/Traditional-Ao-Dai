import { AdminPage } from "@/features/admin/core/ui";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS, canAccess } from "@/features/admin/core/session/permissions";
import { getProductReviewsBoardQuery, ProductReviewsBoard } from "@/features/admin/modules/product-reviews";

export const dynamic = "force-dynamic";

export default async function AdminProductReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string | string[] }>;
}) {
  const user = await requireAdminPage(ADMIN_MODULE_ACCESS.productReviews);
  const [data, { search }] = await Promise.all([getProductReviewsBoardQuery(), searchParams]);
  const initialSearch = typeof search === "string" ? search : "";

  return (
    <AdminPage>
      <ProductReviewsBoard
        key={initialSearch}
        data={data}
        initialSearch={initialSearch}
        canOpenProduct={canAccess(user, ADMIN_MODULE_ACCESS.products)}
      />
    </AdminPage>
  );
}
