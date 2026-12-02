import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { countTrashItems } from "@/lib/trash-service";
import { AdminShell } from "@/components/admin/shell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [config, trashCount] = await Promise.all([
    db.systemConfig.findUnique({ where: { id: "global" } }).catch(() => null),
    countTrashItems().catch(() => 0),
  ]);

  return (
    <AdminShell
      adminName={session.fullName}
      adminEmail={session.email}
      adminRole={session.role}
      maintenanceActive={config?.maintenanceMode ?? false}
      trashCount={trashCount}
    >
      {children}
    </AdminShell>
  );
}
