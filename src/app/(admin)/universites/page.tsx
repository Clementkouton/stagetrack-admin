import { IconSchool, IconUsers, IconArmchair, IconIdBadge } from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/admin/page-header";
import { UniversityActions, UniversityDetailSheet, type UniversityCardData } from "./university-sheet";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { EntityLogo } from "@/components/admin/media-avatar";
import { formatDate } from "@/lib/admin/format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UniversitesPage() {
  const admin = await requireAdmin();
  const universities = await db.universityProfile.findMany({
    where: { deletedAt: null }, // masquer les établissements mis à la corbeille
    orderBy: [{ isVerified: "asc" }, { acronym: "asc" }],
    include: {
      departments: { include: { _count: { select: { students: true } } } },
      allowedMatricules: { orderBy: { matricule: "asc" }, take: 8 },
      user: { select: { email: true } },
      _count: { select: { students: true, interns: true, allowedMatricules: true } },
    },
  });

  const cards: UniversityCardData[] = universities.map((uni) => ({
    id: uni.id,
    acronym: uni.acronym,
    name: uni.name,
    logoUrl: uni.logoUrl,
    city: uni.city,
    isVerified: uni.isVerified,
    email: uni.user.email,
    createdAt: formatDate(uni.createdAt),
    students: uni._count.students,
    interns: uni._count.interns,
    departments: uni.departments.map((dept) => ({
      id: dept.id,
      code: dept.code,
      name: dept.name,
      specialties: dept.specialties,
      students: dept._count.students,
    })),
    matricules: {
      total: uni._count.allowedMatricules,
      imported: uni.allowedMatricules.filter((m) => m.imported).length,
      samples: uni.allowedMatricules.slice(0, 5).map((m) => ({ matricule: m.matricule, fullName: m.fullName, level: m.level })),
    },
    academicYear: uni.currentAcademicYear,
  }));

  const [importedTotal, allowedTotal] = await Promise.all([
    db.allowedMatricule.count({ where: { imported: true } }),
    db.allowedMatricule.count(),
  ]);

  return (
    <>
      <PageHeader
        title="Universités & Écoles"
        description={`Gouvernance des établissements inscrits : validation officielle, départements pédagogiques et supervision des matricules pré-enregistrés (${importedTotal}/${allowedTotal} revendiqués).`}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {cards.map((uni) => (
          <Card key={uni.id} className="rounded-xl border-slate-200/80 bg-white shadow-sm transition hover:shadow-md">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <EntityLogo src={uni.logoUrl} label={uni.name} size={44} />
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-800">{uni.name}</CardTitle>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {uni.city ?? "—"} · {uni.email} · Année académique {uni.academicYear}
                    </p>
                  </div>
                </div>
                {uni.isVerified ? (
                  <Badge className="badge-lime shrink-0 rounded-full">Validé</Badge>
                ) : (
                    <Badge variant="outline" className="shrink-0 rounded-full border-[#3abd41]/50 text-[#166534]">
                    En attente
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Étudiants", value: uni.students, icon: IconUsers },
                  { label: "Stages", value: uni.interns, icon: IconArmchair },
                  { label: "Départements", value: uni.departments.length, icon: IconSchool },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                    <stat.icon className="h-4 w-4 text-[#0852dd]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-slate-700">{stat.value}</p>
                      <p className="text-[10px] text-slate-400">{stat.label}</p>
                    </div>
                  </div>
                ))}
              </div>

              {uni.departments.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {uni.departments.map((dept) => (
                    <Badge key={dept.id} variant="outline" className="rounded-full border-slate-200 text-[11px] font-medium text-slate-600">
                      {dept.code} — {dept.name.length > 34 ? `${dept.name.slice(0, 34)}…` : dept.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] italic text-slate-400">Aucun département créé par cet établissement.</p>
              )}

              {uni.matricules.samples.length > 0 ? (
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <IconIdBadge className="h-3.5 w-3.5" aria-hidden="true" />
                    Matricules pré-certifiés — {uni.matricules.imported}/{uni.matricules.total} revendiqué(s)
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {uni.matricules.samples.map((m) => (
                      <code key={m.matricule} className="rounded bg-white px-1.5 py-0.5 text-[10px] font-mono text-[#0852dd] ring-1 ring-slate-200">
                        {m.matricule}
                      </code>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-slate-400">Inscrit le {uni.createdAt}</span>
                <div className="flex items-center gap-2">
                  <UniversityDetailSheet university={uni} />
                  <UniversityActions university={uni} disabled={admin.role === "AUDITOR"} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
