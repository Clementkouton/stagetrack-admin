import Link from "next/link";
import { IconAlertTriangle, IconGavel, IconZoomExclamation } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { IncidentResolveButton, AnomalyQuickActions } from "./anomaly-actions";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDateTime, formatDate } from "@/lib/admin/format";
import { EntityLogo } from "@/components/admin/media-avatar";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ tab?: string }>;

export default async function AnomaliesPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "detecteur" ? "detecteur" : "incidents";

  const [incidents, pendingConventions, incompleteProfiles, tutorsMissing, conventionsMissing, openIncidents] = await Promise.all([
    tab === "incidents"
      ? db.internshipIncident.findMany({ orderBy: [{ resolved: "asc" }, { createdAt: "desc" }], take: 30, include: { internship: { include: { company: true, universityRef: true } } } })
      : Promise.resolve([]),
    db.convention.findMany({
      where: { status: "EN_ATTENTE", createdAt: { lt: new Date(Date.now() - 15 * 24 * 3600 * 1000) } },
      orderBy: { createdAt: "asc" },
      include: { company: true },
    }),
    db.user.findMany({
      where: { deletedAt: null, profileCompleted: false, createdAt: { lt: new Date(Date.now() - 5 * 24 * 3600 * 1000) } },
      orderBy: { createdAt: "asc" },
      take: 20,
    }),
    db.intern.findMany({ where: { deletedAt: null, status: "ACTIF", tutorId: null }, include: { company: true } }),
    db.intern.findMany({ where: { deletedAt: null, status: "ACTIF", conventions: { none: {} } }, include: { company: true } }),
    db.internshipIncident.count({ where: { resolved: false } }),
  ]);

  const anomalyTotal = pendingConventions.length + incompleteProfiles.length + tutorsMissing.length + conventionsMissing.length;

  return (
    <>
      <PageHeader
        title="Anomalies & Litiges"
        description={`${openIncidents} incident(s) ouvert(s) · ${anomalyTotal} dossier(s) bloqué(s) détecté(s) automatiquement. Arbitrage des litiges et actions correctives rapides.`}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { key: "incidents", label: `Incidents de stage (${openIncidents} ouvert${openIncidents > 1 ? "s" : ""})`, icon: IconGavel },
          { key: "detecteur", label: `Détecteur d'anomalies métier (${anomalyTotal})`, icon: IconZoomExclamation },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={`/anomalies?tab=${t.key}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
              }`}
            >
              <t.icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </Link>
          );
        })}
      </div>

      {tab === "incidents" ? (
        <div className="space-y-3">
          {incidents.map((incident) => (
            <Card key={incident.id} className={`rounded-xl border bg-white shadow-sm ${incident.resolved ? "border-slate-200/80" : "border-[#3abd41]/50"}`}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={incident.severity === "HIGH" ? "rounded-full bg-red-600 text-white" : "rounded-full bg-[#3abd41] text-white"}>
                        {incident.severity === "HIGH" ? "Gravité haute" : "Gravité moyenne"}
                      </Badge>
                      {incident.resolved ? (
                        <Badge className="badge-lime rounded-full">Traité</Badge>
                      ) : (
                          <Badge variant="outline" className="rounded-full border-[#3abd41]/60 text-[#166534]">En attente d&apos;arbitrage</Badge>
                      )}
                      <span className="text-[11px] text-slate-400">Signalé le {formatDateTime(incident.createdAt)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {incident.internship.name} ({incident.internship.matricule}) — {incident.internship.position}
                    </p>
                    <p className="text-xs text-slate-500">
                      Entreprise
                      <EntityLogo src={incident.internship.company.logoUrl} label={incident.internship.company.name} size={16} className="mx-1 inline-flex align-middle" />
                      <span className="font-semibold">{incident.internship.company.name}</span>
                      {" · "}Université <span className="font-semibold">{incident.internship.universityRef?.acronym ?? incident.internship.university}</span>
                      {" · "}Signataire : {incident.reportedByName}
                    </p>
                    <p className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">{incident.description}</p>
                    {incident.universityResolution ? (
                      <p className="rounded-lg border border-[#d9f2b4] bg-[#d9f2b4]/30 p-2.5 text-xs leading-relaxed text-[#3abd41]">
                        <span className="font-semibold">Décision d&apos;arbitrage :</span> {incident.universityResolution}
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0">
                    {incident.resolved ? (
                      <Badge variant="outline" className="rounded-full border-slate-200 text-slate-400">Clôturé</Badge>
                    ) : (
                      <IncidentResolveButton incidentId={incident.id} studentName={incident.internship.name} disabled={admin.role === "AUDITOR"} />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {incidents.length === 0 ? (
            <Card className="rounded-xl border-slate-200/80 bg-white p-12 text-center shadow-sm">
              <IconAlertTriangle className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="text-sm text-slate-400">Aucun incident signalé — la plateforme est paisible.</p>
            </Card>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Conventions en attente > 15 jours */}
          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-[#0852dd]">Conventions en attente &gt; 15 jours</CardTitle>
              <CardDescription className="text-xs">Signature entreprise non apposée — relance ou réparation du code QR possibles</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableBody>
                  {pendingConventions.map((convention) => (
                    <TableRow key={convention.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{convention.reference} — {convention.studentName}</p>
                        <p className="text-[11px] text-slate-400">
                          <EntityLogo src={convention.company.logoUrl} label={convention.company.name} size={14} className="mr-1 inline-flex align-middle" />
                          {convention.company.name} · {convention.university} · créée le {formatDate(convention.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell className="w-64">
                        <AnomalyQuickActions kind="CONVENTION_PENDING" targetId={convention.id} repairable={admin.role !== "AUDITOR"} disabled={admin.role === "AUDITOR"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {pendingConventions.length === 0 ? (
                    <TableRow>
                      <TableCell className="py-6 text-center text-xs text-slate-400">Aucune convention bloquée depuis plus de 15 jours.</TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Comptes sans profil complété */}
          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-[#0852dd]">Comptes sans profil complété</CardTitle>
              <CardDescription className="text-xs">Onboarding non terminé depuis plus de 5 jours</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableBody>
                  {incompleteProfiles.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{user.fullName}</p>
                        <p className="text-[11px] text-slate-400">
                          {user.email} · {user.role} · inscrit le {formatDate(user.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell className="w-64">
                        <AnomalyQuickActions kind="PROFILE_INCOMPLETE" targetId={user.id} repairable={false} disabled={admin.role === "AUDITOR"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {incompleteProfiles.length === 0 ? (
                    <TableRow>
                      <TableCell className="py-6 text-center text-xs text-slate-400">Tous les comptes récents ont complété leur profil.</TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Stages actifs sans tuteur */}
          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-[#0852dd]">Stages actifs sans tuteur désigné</CardTitle>
              <CardDescription className="text-xs">Encadrement entreprise manquant — relance Admin RH</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableBody>
                  {tutorsMissing.map((intern) => (
                    <TableRow key={intern.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{intern.name} — {intern.position}</p>
                        <p className="text-[11px] text-slate-400">
                          <EntityLogo src={intern.company.logoUrl} label={intern.company.name} size={14} className="mr-1 inline-flex align-middle" />
                          {intern.company.name} · démarré le {formatDate(intern.startDate)}
                        </p>
                      </TableCell>
                      <TableCell className="w-64">
                        <AnomalyQuickActions kind="TUTOR_MISSING" targetId={intern.id} repairable={false} disabled={admin.role === "AUDITOR"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {tutorsMissing.length === 0 ? (
                    <TableRow>
                      <TableCell className="py-6 text-center text-xs text-slate-400">Tous les stages actifs disposent d&apos;un tuteur.</TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Stages actifs sans convention */}
          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-[#0852dd]">Stages actifs sans convention</CardTitle>
              <CardDescription className="text-xs">Démarrage non formalisé juridiquement — relance prioritaire</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableBody>
                  {conventionsMissing.map((intern) => (
                    <TableRow key={intern.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{intern.name} — {intern.position}</p>
                        <p className="text-[11px] text-slate-400">
                          <EntityLogo src={intern.company.logoUrl} label={intern.company.name} size={14} className="mr-1 inline-flex align-middle" />
                          {intern.company.name} · démarré le {formatDate(intern.startDate)}
                        </p>
                      </TableCell>
                      <TableCell className="w-64">
                        <AnomalyQuickActions kind="CONVENTION_MISSING" targetId={intern.id} repairable={false} disabled={admin.role === "AUDITOR"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {conventionsMissing.length === 0 ? (
                    <TableRow>
                      <TableCell className="py-6 text-center text-xs text-slate-400">Aucun stage actif sans convention.</TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
