import {
  IconDatabase,
  IconApi,
  IconMail,
  IconActivity,
  IconUsers,
  IconUserCircle,
  IconBuildingFactory2,
  IconSchool,
  IconBriefcase,
  IconArmchair,
  IconFileText,
  IconTicket,
  IconServerCog,
  IconWorldWww,
} from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { MaintenanceShortcutButton } from "./maintenance-shortcut";
import { RegistrationsChart, UniversityDistributionChart, type RegistrationsPoint, type UniversityBar } from "@/components/admin/charts";
import { getPlatformHealth, type HealthStatus } from "@/lib/admin/health";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDateTime, formatRelative } from "@/lib/admin/format";
import { LOG_CATEGORY_LABELS } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const HEALTH_LABELS: Record<HealthStatus, { label: string; classes: string; dot: string }> = {
  OPERATIONAL: { label: "Opérationnel", classes: "border-[#d9f2b4] bg-[#d9f2b4]/30 text-[#3abd41]", dot: "bg-[#3abd41]" },
  DEGRADED: { label: "Dégradé", classes: "border-[#3abd41]/50 bg-[#3abd41]/10 text-[#166534]", dot: "bg-[#3abd41]" },
  DOWN: { label: "Hors service", classes: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-600" },
  NOT_CONFIGURED: { label: "Non configuré", classes: "border-slate-200 bg-slate-50 text-slate-500", dot: "bg-slate-400" },
  MAINTENANCE: { label: "Maintenance", classes: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500" },
};

function HealthPill({ status, extra }: { status: HealthStatus; extra?: string }) {
  const style = HEALTH_LABELS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${style.classes}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {style.label}
      {extra ? <span className="font-normal opacity-80">· {extra}</span> : null}
    </span>
  );
}

const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  STUDENT: "bg-[#0852dd]/10 text-[#0852dd]",
  COMPANY_ADMIN: "bg-[#3abd41]/15 text-[#166534]",
  TUTOR: "bg-emerald-100 text-emerald-700",
  UNIVERSITY_ADMIN: "bg-purple-100 text-purple-700",
  HEAD_OF_DEPT: "bg-sky-100 text-sky-700",
  SUPERVISOR: "bg-amber-100 text-amber-700",
  SYSTEM: "bg-slate-100 text-slate-600",
};

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const [health, userCount, studentCount, verifiedCompanies, totalCompanies, universityCount, activeOffers, activeInternships, signedConventions, openTickets, recentLogs, recentAudit, anomalyCount] = await Promise.all([
    getPlatformHealth(),
    db.user.count({ where: { deletedAt: null } }),
    db.user.count({ where: { deletedAt: null, role: "STUDENT" } }),
    db.company.count({ where: { deletedAt: null, isVerified: true } }),
    db.company.count({ where: { deletedAt: null } }),
    db.universityProfile.count({ where: { deletedAt: null } }),
    db.offer.count({ where: { deletedAt: null, status: "PUBLIEE", isFlagged: false } }),
    db.intern.count({ where: { deletedAt: null, status: "ACTIF" } }),
    db.convention.count({ where: { status: "SIGNEE", isRevoked: false } }),
    db.supportTicket.count({ where: { deletedAt: null, status: { not: "RESOLVED" } } }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    db.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { admin: true } }),
    db.convention.count({ where: { status: "EN_ATTENTE", createdAt: { lt: new Date(Date.now() - 15 * 24 * 3600 * 1000) } } }),
  ]);

  // Évolution des inscriptions par profil (6 derniers mois)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);
  const recentUsers = await db.user.findMany({
    where: { deletedAt: null, createdAt: { gte: sixMonthsAgo }, role: { in: ["STUDENT", "COMPANY", "UNIVERSITY"] } },
    select: { role: true, createdAt: true },
  });
  const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "short" });
  const registrations: RegistrationsPoint[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(sixMonthsAgo);
    d.setMonth(sixMonthsAgo.getMonth() + i);
    const key = monthFmt.format(d);
    const next = new Date(d);
    next.setMonth(d.getMonth() + 1);
    registrations.push({
      month: key,
      STUDENT: recentUsers.filter((u) => u.role === "STUDENT" && u.createdAt >= d && u.createdAt < next).length,
      COMPANY: recentUsers.filter((u) => u.role === "COMPANY" && u.createdAt >= d && u.createdAt < next).length,
      UNIVERSITY: recentUsers.filter((u) => u.role === "UNIVERSITY" && u.createdAt >= d && u.createdAt < next).length,
    });
  }

  // Répartition des stages par université
  const interns = await db.intern.findMany({ where: { deletedAt: null }, select: { university: true, status: true } });
  const uniAgg = new Map<string, UniversityBar>();
  for (const intern of interns) {
    const key = intern.university || "Non rattaché";
    const entry = uniAgg.get(key) ?? { university: key, stages: 0, termines: 0 };
    entry.stages += 1;
    if (intern.status === "TERMINE") entry.termines += 1;
    uniAgg.set(key, entry);
  }
  const universityBars = [...uniAgg.values()].sort((a, b) => b.stages - a.stages).slice(0, 6);

  const greeting = `Bonjour ${admin.fullName.split(" ")[0]}`;

  return (
    <>
      <PageHeader
        title="Vue d'ensemble"
        description={`${greeting} — santé technique de la plateforme nationale de stages et indicateurs clés de gouvernance.`}
        actions={
          <Badge variant="outline" className="badge-gold border-[#3abd41]/50">
            Connecté à la base StageTrack (PostgreSQL / Neon)
          </Badge>
        }
      />

      {/* ---------- Health check en direct ---------- */}
      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <IconDatabase className="h-4 w-4 text-[#0852dd]" aria-hidden="true" /> PostgreSQL / Neon
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <HealthPill status={health.database.status} extra={health.database.latencyMs !== null ? `${health.database.latencyMs} ms` : undefined} />
            <p className="text-[11px] text-slate-400">Latence réelle mesurée (SELECT 1)</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <IconApi className="h-4 w-4 text-[#0852dd]" aria-hidden="true" /> Groq API (IA)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <HealthPill status={health.groq.status} extra={health.groq.latencyMs !== null ? `${health.groq.latencyMs} ms` : undefined} />
            <p className="text-[11px] text-slate-400">
              {health.groq.modelCount !== null ? `${health.groq.modelCount} modèles disponibles` : "Clé GROQ_API_KEY requise"}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <IconMail className="h-4 w-4 text-[#0852dd]" aria-hidden="true" /> Gmail SMTP (Nodemailer)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <HealthPill status={health.smtp.status} extra={health.smtp.latencyMs !== null ? `${health.smtp.latencyMs} ms` : undefined} />
            <p className="text-[11px] text-slate-400">{health.smtp.configured ? "Identifiants Gmail chargés" : "GMAIL_USER / GMAIL_APP_PASSWORD requis"}</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <IconServerCog className="h-4 w-4 text-[#0852dd]" aria-hidden="true" /> Mode d&apos;exploitation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <HealthPill status={health.maintenance ? "MAINTENANCE" : "OPERATIONAL"} extra={health.maintenance ? "Portail en lecture restreinte" : "Production normale"} />
            <p className="truncate text-[11px] text-slate-400" title={health.maintenanceMessage ?? undefined}>
              {health.maintenanceMessage ?? "Aucun incident global déclaré"}
            </p>
            <MaintenanceShortcutButton active={health.maintenance} disabled={admin.role !== "SUPER_ADMIN"} />
          </CardContent>
        </Card>
      </div>

      {/* ---------- 8 KPIs ---------- */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Utilisateurs totaux" value={userCount} hint="Tous profils confondus" icon={<IconUsers className="h-4 w-4" />} tone="navy" />
        <KpiCard label="Étudiants inscrits" value={studentCount} hint="Comptes rôle STUDENT" icon={<IconUserCircle className="h-4 w-4" />} tone="navy" />
        <KpiCard label="Entreprises certifiées" value={`${verifiedCompanies}/${totalCompanies}`} hint="isVerified / total" icon={<IconBuildingFactory2 className="h-4 w-4" />} tone="lime" />
        <KpiCard label="Universités partenaires" value={universityCount} hint="Établissements rattachés" icon={<IconSchool className="h-4 w-4" />} tone="navy" />
        <KpiCard label="Offres actives" value={activeOffers} hint="Publiées & non signalées" icon={<IconBriefcase className="h-4 w-4" />} tone="gold" />
        <KpiCard label="Stages en cours" value={activeInternships} hint="Statut ACTIF" icon={<IconArmchair className="h-4 w-4" />} tone="navy" />
        <KpiCard label="Conventions signées" value={signedConventions} hint="Signature Direction des Stages" icon={<IconFileText className="h-4 w-4" />} tone="lime" />
        <KpiCard
          label="Tickets support ouverts"
          value={openTickets}
          hint={anomalyCount > 0 ? `${anomalyCount} convention(s) en attente > 15 j` : "Centre d'assistance"}
          icon={<IconTicket className="h-4 w-4" />}
          tone={openTickets > 3 ? "red" : "slate"}
        />
      </div>

      {/* ---------- Graphiques ---------- */}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Évolution des inscriptions par profil</CardTitle>
            <CardDescription className="text-xs">Nouveaux comptes sur les 6 derniers mois (Étudiants, Entreprises, Universités)</CardDescription>
          </CardHeader>
          <CardContent>
            <RegistrationsChart data={registrations} />
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Répartition des stages par université</CardTitle>
            <CardDescription className="text-xs">Stages totaux et stages terminés par établissement partenaire</CardDescription>
          </CardHeader>
          <CardContent>
            <UniversityDistributionChart data={universityBars} />
          </CardContent>
        </Card>
      </div>

      {/* ---------- Activité récente ---------- */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
              <IconActivity className="h-4 w-4" aria-hidden="true" /> Derniers journaux d&apos;activité
            </CardTitle>
            <CardDescription className="text-xs">Flux multi-acteurs temps réel (toutes catégories)</CardDescription>
          </CardHeader>
          <CardContent className="admin-scroll max-h-96 space-y-3 overflow-y-auto">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGE_CLASSES[log.category]}`}>
                  {LOG_CATEGORY_LABELS[log.category]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-700">{log.actorName}</p>
                  <p className="text-xs text-slate-500">{log.description}</p>
                </div>
                <span className="shrink-0 text-[10px] text-slate-400">{formatRelative(log.createdAt)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
              <IconWorldWww className="h-4 w-4" aria-hidden="true" /> Audit administration
            </CardTitle>
            <CardDescription className="text-xs">5 dernières actions administrateurs (traçabilité immuable)</CardDescription>
          </CardHeader>
          <CardContent className="admin-scroll max-h-96 space-y-3 overflow-y-auto">
            {recentAudit.map((entry) => (
              <div key={entry.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-slate-700">{entry.action}</p>
                  <span className="shrink-0 text-[10px] text-slate-400">{formatRelative(entry.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{entry.targetSummary}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {entry.adminName} · {formatDateTime(entry.createdAt)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
