import { getSiteSettingsQuery, SiteSettingsBoard } from "@/features/admin/modules/site-settings";
import { requireAdminPage } from "@/features/admin/core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "@/features/admin/core/session/permissions";
import { AdminPage } from "@/features/admin/core/ui";

export const dynamic = "force-dynamic";

export default async function AdminSiteSettingsPage() {
  await requireAdminPage(ADMIN_MODULE_ACCESS.siteSettings);
  const data = await getSiteSettingsQuery();

  return (
    <AdminPage>
      <SiteSettingsBoard data={data} />
    </AdminPage>
  );
}
