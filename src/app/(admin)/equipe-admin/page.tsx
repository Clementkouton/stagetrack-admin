import { IconUserShield, IconHistory } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { CreateAdminDialog, AdminActiveToggle } from "./team-controls";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDateTime, initials, avatarColor } from "@/lib/admin/format";
import { ADMIN_ROLE_LABELS, ADMIN_ROLE_DESCRIPTIONS } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ROLE_BADGE_CLASSES: Record<string, string> = {
  SUPER_ADMIN: "bg-[#3abd41]/15 text-[#166534]",
  MODERATOR: "bg-[#d9f2b4]/50 text-[#3abd41]",
  AUDITOR: "bg-slate-100 text-slate-600",
};

export default async function EquipeAdminPage() {
  const session = await requireAdmin();
  const isSuperAdmin = session.role === "SUPER_ADMIN";

  const [admins, auditLogs, activeCount] = await Promise.all([
    db.superAdmin.findMany({ orderBy: [{ isActive: "desc" }, { role: "asc" }, { createdAt: "asc" }] }),
    db.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
    db.superAdmin.count({ where: { isActive: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Équipe Admin & Audit"
        description={`${admins.length} compte(s) administrateur(s) · ${activeCount} actif(s). Création et désactivation réservées au Super-Admin ; traçabilité immuable de toutes les actions d'administration.`}
        actions={<CreateAdminDialog disabled={!isSuperAdmin} />}
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        {admins.map((admin) => (
          <Card key={admin.id} className={`rounded-xl border bg-white shadow-sm ${admin.isActive ? "border-slate-200/80" : "border-slate-200 bg-slate-50/60 opacity-80"}`}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: avatarColor(admin.fullName) }}
                  aria-hidden="true"
                >
                  {initials(admin.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold text-slate-800">{admin.fullName}</p>
                    <Badge className={`rounded-full text-[10px] ${ROLE_BADGE_CLASSES[admin.role]}`}>{ADMIN_ROLE_LABELS[admin.role]}</Badge>
                    {admin.isActive ? (
                      <span className="rounded-full bg-[#d9f2b4]/60 px-2 py-0.5 text-[10px] font-semibold text-[#3abd41]">Actif</span>
                    ) : (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">Désactivé</span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{admin.email}</p>
                  <p className="mt-1 text-[10px] leading-snug text-slate-400">{ADMIN_ROLE_DESCRIPTIONS[admin.role]}</p>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    Dernière connexion : {admin.lastLoginAt ? formatDateTime(admin.lastLoginAt) : "jamais"} · créé le {formatDateTime(admin.createdAt)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
                <AdminActiveToggle adminId={admin.id} isActive={admin.isActive} disabled={!isSuperAdmin || admin.id === session.adminId} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
            <IconHistory className="h-4 w-4" aria-hidden="true" /> Journal d&apos;Audit — traçabilité immuable
          </CardTitle>
          <CardDescription className="text-xs">
            60 dernières actions d&apos;administration. Chaque entrée conserve le nom et le rôle dénormalisés, même après suppression du compte.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="admin-scroll max-h-[32rem] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Administrateur</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Action</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Cible</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Détails</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: avatarColor(entry.adminName) }}
                          aria-hidden="true"
                        >
                          {initials(entry.adminName)}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-700">{entry.adminName}</p>
                          <p className="text-[10px] text-slate-400">{entry.adminRole}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-[#0852dd]">{entry.action}</code>
                    </TableCell>
                    <TableCell className="max-w-52 truncate text-xs text-slate-600" title={entry.targetSummary}>
                      {entry.targetSummary}
                    </TableCell>
                    <TableCell className="max-w-80 truncate text-[11px] text-slate-500" title={entry.details}>
                      {entry.details}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(entry.createdAt)}</TableCell>
                  </TableRow>
                ))}
                {auditLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center">
                      <IconUserShield className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="text-sm text-slate-400">Aucune action d&apos;administration enregistrée.</p>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
