import { IconCpu, IconFileExport, IconTrendingUp, IconTrophy } from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/admin/page-header";
import { AiSpaceChart, AiModelChart, AiTrendChart, type AiSpacePoint, type AiModelPoint, type AiTrendPoint } from "@/components/admin/charts";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { AI_SPACE_LABELS } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MonitoringIaPage() {
  await requireAdmin();

  const [spaceGroups, modelGroups, aiLogs, interns, config] = await Promise.all([
    db.aiUsageLog.groupBy({ by: ["space"], _count: { _all: true }, _sum: { tokensEstimate: true } }),
    db.aiUsageLog.groupBy({ by: ["model"], _count: { _all: true }, _sum: { tokensEstimate: true } }),
    db.aiUsageLog.findMany({ orderBy: { createdAt: "desc" }, take: 600, select: { createdAt: true, success: true } }),
    db.intern.findMany({ where: { deletedAt: null }, select: { universityId: true, status: true, vivierTag: true, universityRef: { select: { acronym: true, city: true } } } }),
    db.systemConfig.findUnique({ where: { id: "global" } }),
  ]);

  const aiEnabled = config?.aiEnabled ?? true;

  const spaceData: AiSpacePoint[] = spaceGroups
    .map((g) => ({ space: AI_SPACE_LABELS[g.space] ?? g.space, appels: g._count._all }))
    .sort((a, b) => b.appels - a.appels);

  const modelData: AiModelPoint[] = modelGroups.map((g) => ({
    model: g.model,
    appels: g._count._all,
    tokens: g._sum.tokensEstimate ?? 0,
  }));

  // Tendance sur 14 jours
  const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });
  const trendData: AiTrendPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    dayStart.setDate(dayStart.getDate() - i);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayStart.getDate() + 1);
    const dayLogs = aiLogs.filter((log) => log.createdAt >= dayStart && log.createdAt < dayEnd);
    trendData.push({
      day: dayFmt.format(dayStart),
      appels: dayLogs.length,
      echecs: dayLogs.filter((log) => !log.success).length,
    });
  }

  const totalCalls = modelGroups.reduce((sum, g) => sum + g._count._all, 0);
  const totalTokens = modelGroups.reduce((sum, g) => sum + (g._sum.tokensEstimate ?? 0), 0);
  const totalFailures = await db.aiUsageLog.count({ where: { success: false } });

  // Bilan institutionnel : insertion par université et par ville
  const uniAgg = new Map<string, { acronym: string; city: string; total: number; termines: number; recrutes: number }>();
  for (const intern of interns) {
    const key = intern.universityId ?? "NON_RATTACHE";
    const entry = uniAgg.get(key) ?? {
      acronym: intern.universityRef?.acronym ?? "Non rattaché",
      city: intern.universityRef?.city ?? "—",
      total: 0,
      termines: 0,
      recrutes: 0,
    };
    entry.total += 1;
    if (intern.status === "TERMINE") entry.termines += 1;
    if (intern.vivierTag) entry.recrutes += 1;
    uniAgg.set(key, entry);
  }
  const uniRanking = [...uniAgg.values()].sort((a, b) => b.total - a.total);

  const topCompanies = await db.company.findMany({
    where: { deletedAt: null },
    orderBy: { interns: { _count: "desc" } },
    take: 8,
    select: { name: true, city: true, sector: true, isVerified: true, _count: { select: { interns: true, offers: true } } },
  });

  const rate = (recrutes: number, termines: number): string => (termines > 0 ? `${Math.round((recrutes / termines) * 100)} %` : "—");

  return (
    <>
      <PageHeader
        title="Monitoring IA & Statistiques Nationales"
        description={`Pilotage de la consommation Groq (${totalCalls} requêtes analysées · ~${totalTokens.toLocaleString("fr-FR")} tokens estimés) et rapports statistiques d'insertion au niveau national.`}
        actions={
          <>
            <Badge variant="outline" className={`rounded-full ${aiEnabled ? "badge-lime border-[#d9f2b4]" : "border-red-200 bg-red-50 text-red-700"}`}>
              {aiEnabled ? "IA Groq activée" : "IA Groq désactivée"}
            </Badge>
            <a
              href="/api/admin/export/monitoring"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#0852dd] px-3 text-sm font-medium text-white transition hover:bg-[#082A52]"
            >
              <IconFileExport className="h-4 w-4" aria-hidden="true" /> Export CSV IA
            </a>
            <a
              href="/api/admin/export/bilan"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#3abd41]/50 bg-[#3abd41]/10 px-3 text-sm font-medium text-[#166534] transition hover:bg-[#3abd41]/20"
            >
              <IconTrendingUp className="h-4 w-4" aria-hidden="true" /> Bilan institutionnel
            </a>
          </>
        }
      />

      {/* Graphiques IA */}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
              <IconCpu className="h-4 w-4" aria-hidden="true" /> Appels Groq par espace
            </CardTitle>
            <CardDescription className="text-xs">Répartition des requêtes IA : Étudiants, Entreprises, Universités, Admin</CardDescription>
          </CardHeader>
          <CardContent>
            <AiSpaceChart data={spaceData} />
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Consommation par modèle</CardTitle>
            <CardDescription className="text-xs">gpt-oss-120b (tâches complexes) vs gpt-oss-20b (tâches légères) — appels et tokens estimés</CardDescription>
          </CardHeader>
          <CardContent>
            <AiModelChart data={modelData} />
          </CardContent>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Tendance quotidienne (14 jours)</CardTitle>
            <CardDescription className="text-xs">Volume d&apos;appels et échecs détectés (timeout, quota, erreur modèle)</CardDescription>
          </CardHeader>
          <CardContent>
            <AiTrendChart data={trendData} />
          </CardContent>
        </Card>
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Indicateurs clés IA</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              ["Appels analysés", totalCalls.toLocaleString("fr-FR")],
              ["Tokens estimés", totalTokens.toLocaleString("fr-FR")],
              ["Échecs détectés", `${totalFailures} (${totalCalls > 0 ? Math.round((totalFailures / totalCalls) * 100) : 0} %)`],
              ["Modèle dominant", modelGroups.sort((a, b) => b._count._all - a._count._all)[0]?.model ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                <span className="text-xs text-slate-500">{label}</span>
                <span className="text-sm font-bold text-[#0852dd]">{value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bilan institutionnel */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
              <IconTrophy className="h-4 w-4" aria-hidden="true" /> Top entreprises recruteuses
            </CardTitle>
            <CardDescription className="text-xs">Entreprises accueillant le plus de stagiaires sur la plateforme nationale</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Entreprise</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Secteur</TableHead>
                  <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Offres</TableHead>
                  <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Stagiaires</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCompanies.map((company, index) => (
                  <TableRow key={company.name}>
                    <TableCell className="text-xs font-semibold text-slate-700">
                      <span className="mr-1.5 text-slate-400">{index + 1}.</span>
                      {company.name}
                      {company.isVerified ? <span className="ml-1.5 rounded bg-[#d9f2b4]/50 px-1 text-[9px] font-semibold text-[#3abd41]">CERT.</span> : null}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">{company.sector}</TableCell>
                    <TableCell className="text-center text-xs">{company._count.offers}</TableCell>
                    <TableCell className="text-center text-xs font-bold text-[#0852dd]">{company._count.interns}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
              <IconTrendingUp className="h-4 w-4" aria-hidden="true" /> Insertion par université &amp; ville
            </CardTitle>
            <CardDescription className="text-xs">Taux d&apos;embauche post-stage (stagiaires marqués « vivier » / stages terminés)</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Université</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Ville</TableHead>
                  <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Stages</TableHead>
                  <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Terminés</TableHead>
                  <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Insertion</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {uniRanking.map((uni) => (
                  <TableRow key={`${uni.acronym}-${uni.city}`}>
                    <TableCell className="text-xs font-semibold text-slate-700">{uni.acronym}</TableCell>
                    <TableCell className="text-xs text-slate-500">{uni.city}</TableCell>
                    <TableCell className="text-center text-xs">{uni.total}</TableCell>
                    <TableCell className="text-center text-xs">{uni.termines}</TableCell>
                    <TableCell className="text-center">
                      <span className="rounded-full bg-[#d9f2b4]/50 px-2 py-0.5 text-[11px] font-bold text-[#3abd41]">{rate(uni.recrutes, uni.termines)}</span>
                    </TableCell>
                  </TableRow>
                ))}
                {uniRanking.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-xs text-slate-400">
                      Aucune donnée de stage disponible.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
