import Link from "next/link";
import { IconSearch, IconUsers } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { UserDetailSheet, type UserRow } from "./user-detail-sheet";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDate, initials, avatarColor } from "@/lib/admin/format";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; role?: string; status?: string }>;

const ROLE_LABELS: Record<string, { label: string; classes: string }> = {
  STUDENT: { label: "Étudiant", classes: "bg-[#0852dd]/10 text-[#0852dd]" },
  COMPANY: { label: "Entreprise", classes: "bg-[#35c03c]/15 text-[#089c41]" },
  UNIVERSITY: { label: "Université", classes: "bg-purple-100 text-purple-700" },
  ADMIN: { label: "Admin", classes: "bg-slate-200 text-slate-700" },
};

export default async function UtilisateursPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const role = params.role ?? "ALL";
  const status = params.status ?? "ALL";

  const where = {
    ...(role !== "ALL" ? { role: role as "STUDENT" | "COMPANY" | "UNIVERSITY" | "ADMIN" } : {}),
    ...(status === "ACTIVE" ? { isSuspended: false } : status === "SUSPENDED" ? { isSuspended: true } : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { studentProfile: { matricule: { contains: q, mode: "insensitive" as const } } },
            { teamMember: { company: { name: { contains: q, mode: "insensitive" as const } } } },
            { university: { name: { contains: q, mode: "insensitive" as const } } },
            { universityMember: { university: { name: { contains: q, mode: "insensitive" as const } } } },
          ],
        }
      : {}),
  };

  const users = await db.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 60,
    include: {
      studentProfile: { select: { matricule: true, schoolName: true, level: true } },
      teamMember: { select: { role: true, company: { select: { name: true } } } },
      university: { select: { name: true, acronym: true } },
      universityMember: { select: { university: { select: { acronym: true } }, title: true } },
    },
  });

  const [totalUsers, suspendedCount] = await Promise.all([db.user.count(), db.user.count({ where: { isSuspended: true } })]);

  const rows: UserRow[] = users.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isSuspended: user.isSuspended,
    suspendedReason: user.suspendedReason,
    profileCompleted: user.profileCompleted,
    createdAt: formatDate(user.createdAt),
    matricule: user.studentProfile?.matricule ?? null,
    structure:
      user.studentProfile?.schoolName ??
      user.teamMember?.company?.name ??
      user.university?.name ??
      (user.universityMember ? `${user.universityMember.university.acronym}${user.universityMember.title ? ` — ${user.universityMember.title}` : ""}` : null),
  }));

  const tabs = [
    { key: "ALL", label: "Tous les rôles" },
    { key: "STUDENT", label: "Étudiants" },
    { key: "COMPANY", label: "Entreprises" },
    { key: "UNIVERSITY", label: "Universités" },
  ];

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description={`${totalUsers} comptes au total · ${suspendedCount} suspendu${suspendedCount > 1 ? "s" : ""}. Recherche par nom, e-mail ou matricule ; suspension et réinitialisation de mot de passe enregistrées dans le journal d'audit.`}
      />

      {/* Filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form action="/utilisateurs" className="relative w-full max-w-md">
          <input type="hidden" name="role" value={role} />
          <input type="hidden" name="status" value={status} />
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Nom, e-mail, matricule, entreprise…"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </form>
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const href = `/utilisateurs?role=${t.key}&status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
            const active = role === t.key;
            return (
              <Link
                key={t.key}
                href={href}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: "Tous statuts" },
            { key: "ACTIVE", label: "Actifs" },
            { key: "SUSPENDED", label: "Suspendus" },
          ].map((s) => {
            const href = `/utilisateurs?role=${role}&status=${s.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
            const active = status === s.key;
            return (
              <Link
                key={s.key}
                href={href}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active ? "border-[#35c03c] bg-[#35c03c]/15 text-[#089c41]" : "border-slate-200 bg-white text-slate-600 hover:border-[#35c03c]/50"
                }`}
              >
                {s.label}
              </Link>
            );
          })}
        </div>
        <span className="ml-auto text-xs text-slate-400">{rows.length} résultat(s) affiché(s)</span>
      </div>

      <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
        <CardContent className="p-0">
          <div className="admin-scroll overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Utilisateur</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Rôle</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Matricule / Structure</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Statut</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Inscription</TableHead>
                  <TableHead className="w-24 text-center text-[11px] uppercase tracking-wide text-slate-400">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((user) => {
                  const roleStyle = ROLE_LABELS[user.role] ?? ROLE_LABELS.ADMIN;
                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
                            style={{ backgroundColor: avatarColor(user.fullName) }}
                            aria-hidden="true"
                          >
                            {initials(user.fullName)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-700">{user.fullName}</p>
                            <p className="text-[11px] text-slate-400">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleStyle.classes}`}>{roleStyle.label}</span>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <p>{user.matricule ?? "—"}</p>
                        <p className="text-[11px] text-slate-400">{user.structure ?? "—"}</p>
                      </TableCell>
                      <TableCell>
                        {user.isSuspended ? (
                          <span className="inline-flex flex-col">
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Suspendu</span>
                          </span>
                        ) : (
                            <span className="rounded-full bg-[#b4f2c4]/60 px-2 py-0.5 text-[11px] font-semibold text-[#27be1a]">Actif</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{user.createdAt}</TableCell>
                      <TableCell className="text-center">
                        <UserDetailSheet user={user} />
                      </TableCell>
                    </TableRow>
                  );
                })}
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center">
                      <IconUsers className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="text-sm text-slate-400">Aucun utilisateur ne correspond aux critères de recherche.</p>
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
