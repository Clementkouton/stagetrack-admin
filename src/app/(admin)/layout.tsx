import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { AdminShell } from "@/components/admin/shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const config = await db.systemConfig.findUnique({ where: { id: "global" } }).catch(() => null);

  return (
    <AdminShell
      adminName={session.fullName}
      adminEmail={session.email}
      adminRole={session.role}
      maintenanceActive={config?.maintenanceMode ?? false}
    >
      {children}
    </AdminShell>
  );
}
