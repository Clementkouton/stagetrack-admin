import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { buildCsv } from "@/lib/admin/format";
import { logAdminAudit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

/**
 * Export CSV du bilan institutionnel national :
 * top entreprises recruteuses + insertion par université et par ville.
 */
export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const [interns, companies] = await Promise.all([
    db.intern.findMany({
      where: { deletedAt: null },
      select: { universityId: true, status: true, vivierTag: true, universityRef: { select: { acronym: true, city: true } } },
    }),
    db.company.findMany({ where: { deletedAt: null }, select: { id: true, name: true, city: true, sector: true, _count: { select: { interns: true, offers: true } } } }),
  ]);

  const topCompanies = [...companies]
    .sort((a, b) => b._count.interns - a._count.interns)
    .slice(0, 15);

  // Agrégats par université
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

  // Agrégats par ville
  const cityAgg = new Map<string, { total: number; termines: number; recrutes: number }>();
  for (const entry of uniAgg.values()) {
    const city = cityAgg.get(entry.city) ?? { total: 0, termines: 0, recrutes: 0 };
    city.total += entry.total;
    city.termines += entry.termines;
    city.recrutes += entry.recrutes;
    cityAgg.set(entry.city, city);
  }

  const rate = (recrutes: number, termines: number): string => (termines > 0 ? `${Math.round((recrutes / termines) * 100)} %` : "—");

  const csv = [
    buildCsv(
      ["Entreprise", "Ville", "Secteur", "Offres publiées", "Stagiaires accueillis"],
      topCompanies.map((c) => [c.name, c.city, c.sector, c._count.offers, c._count.interns]),
    ),
    "",
    buildCsv(
      ["Université", "Ville", "Stages totaux", "Stages terminés", "Embauchés (vivier)", "Taux d'insertion"],
      [...uniAgg.values()]
        .sort((a, b) => b.total - a.total)
        .map((u) => [u.acronym, u.city, u.total, u.termines, u.recrutes, rate(u.recrutes, u.termines)]),
    ),
    "",
    buildCsv(
      ["Ville", "Stages totaux", "Stages terminés", "Embauchés (vivier)", "Taux d'insertion"],
      [...cityAgg.entries()].sort((a, b) => b[1].total - a[1].total).map(([city, agg]) => [city, agg.total, agg.termines, agg.recrutes, rate(agg.recrutes, agg.termines)]),
    ),
  ].join("\r\n");

  await logAdminAudit(session, "BILAN_EXPORT", "Bilan institutionnel national", "Export CSV du bilan : entreprises recruteuses + insertion par université et par ville.");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stagetrack-bilan-institutionnel-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
