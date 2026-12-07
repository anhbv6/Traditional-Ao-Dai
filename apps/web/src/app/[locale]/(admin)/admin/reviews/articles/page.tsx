import { ArticleCommentsPageBoard, getArticleCommentsQuery } from "@/features/admin/modules/cms";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

export default async function AdminArticleCommentsPage() {
  await requireAdminPage(ADMIN_MODULE_ACCESS.articleComments);
  const comments = await getArticleCommentsQuery();

  return (
    <AdminPage>
      <ArticleCommentsPageBoard comments={comments} />
    </AdminPage>
  );
}
