import { AdminPage } from "@/features/admin/core/ui";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { getSupportChatDeskQuery, SupportChatDesk } from "@/features/admin/modules/support-chat";

export const dynamic = "force-dynamic";

export default async function AdminSupportChatPage() {
  const user = await requireAdminPage(ADMIN_MODULE_ACCESS.supportChat);
  const initialData = await getSupportChatDeskQuery(user.id);

  return (
    <AdminPage>
      <SupportChatDesk initialData={initialData} />
    </AdminPage>
  );
}
