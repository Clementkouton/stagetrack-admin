import Link from "next/link";
import { IconSearch, IconBuildingFactory2, IconBriefcase, IconAlertOctagon } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/admin/page-header";
import { CompanyActions } from "./offer-actions";
import { OfferActions } from "./offer-actions";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDate, initials, avatarColor } from "@/lib/admin/format";
import { detectSuspiciousContent } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ tab?: string; q?: string }>;

export default async function EntreprisesPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "offres" ? "offres" : "entreprises";
  const q = (params.q ?? "").trim();

  const [companies, offers] = await Promise.all([
    tab === "entreprises"
      ? db.company.findMany({
          where: q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { sector: { contains: q, mode: "insensitive" as const } }, { city: { contains: q, mode: "insensitive" as const } }] } : {},
          orderBy: [{ isVerified: "asc" }, { name: "asc" }],
          take: 50,
          include: { _count: { select: { offers: true, interns: true } } },
        })
      : Promise.resolve([]),
    tab === "offres"
      ? db.offer.findMany({
          where: q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { company: { name: { contains: q, mode: "insensitive" as const } } }] } : {},
          orderBy: [{ isFlagged: "desc" }, { createdAt: "desc" }],
          take: 40,
          include: { company: { select: { name: true, isVerified: true } }, _count: { select: { candidatures: true } } },
        })
      : Promise.resolve([]),
  ]);

  const [totalCompanies, verifiedCount, flaggedCount] = await Promise.all([
    db.company.count(),
    db.company.count({ where: { isVerified: true } }),
    db.offer.count({ where: { isFlagged: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Entreprises & Offres"
        description={`${verifiedCount}/${totalCompanies} entreprises certifiées · ${flaggedCount} offre(s) en quarantaine. Certification officielle et modération anti-spam des contenus de recrutement.`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[
          { key: "entreprises", label: `Entreprises inscrites (${totalCompanies})`, icon: IconBuildingFactory2 },
          { key: "offres", label: `Modération des offres (${flaggedCount} signalée${flaggedCount > 1 ? "s" : ""})`, icon: IconBriefcase },
        ].map((t) => {
          const href = `/entreprises?tab=${t.key}`;
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={href}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
              }`}
            >
              <t.icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </Link>
          );
        })}
        <form action="/entreprises" className="relative ml-auto w-full max-w-xs">
          <input type="hidden" name="tab" value={tab} />
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder={tab === "entreprises" ? "Rechercher une entreprise…" : "Rechercher une offre…"}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </form>
      </div>

      {tab === "entreprises" ? (
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardContent className="p-0">
            <div className="admin-scroll overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Entreprise</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Secteur</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Ville</TableHead>
                    <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Offres</TableHead>
                    <TableHead className="text-center text-[11px] uppercase tracking-wide text-slate-400">Stagiaires</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Statut</TableHead>
                    <TableHead className="w-40 text-center text-[11px] uppercase tracking-wide text-slate-400">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {companies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                            style={{ backgroundColor: avatarColor(company.name) }}
                            aria-hidden="true"
                          >
                            {initials(company.name)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-700">{company.name}</p>
                            <p className="text-[10px] text-slate-400">Inscrite le {formatDate(company.createdAt)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">{company.sector}</TableCell>
                      <TableCell className="text-xs text-slate-600">{company.city}</TableCell>
                      <TableCell className="text-center text-xs font-semibold text-slate-700">{company._count.offers}</TableCell>
                      <TableCell className="text-center text-xs font-semibold text-slate-700">{company._count.interns}</TableCell>
                      <TableCell>
                        {company.isVerified ? (
                          <Badge className="badge-lime rounded-full">Certifiée</Badge>
                        ) : (
                            <Badge variant="outline" className="rounded-full border-[#35c03c]/50 text-[#089c41]">
                            À vérifier
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <CompanyActions companyId={company.id} companyName={company.name} isVerified={company.isVerified} disabled={admin.role === "AUDITOR"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {companies.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-sm text-slate-400">
                        Aucune entreprise inscrite ne correspond à la recherche.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => {
            const detection = detectSuspiciousContent([offer.title, offer.description, offer.missions]);
            return (
              <Card key={offer.id} className={`rounded-xl border bg-white shadow-sm ${offer.isFlagged ? "border-red-200 bg-red-50/30" : "border-slate-200/80"}`}>
                <CardContent className="p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-800">{offer.title}</h3>
                        {offer.isFlagged ? (
                          <Badge className="rounded-full bg-red-600 text-white">En quarantaine</Badge>
                        ) : detection.length > 0 ? (
                            <Badge className="rounded-full bg-[#35c03c] text-white">Suspicion auto-détectée</Badge>
                        ) : (
                              <Badge variant="outline" className="rounded-full border-[#b4f2c4] bg-[#b4f2c4]/40 text-[#27be1a]">Conforme</Badge>
                        )}
                        <span className="text-[11px] text-slate-400">{formatDate(offer.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold">{offer.company.name}</span>
                        {offer.company.isVerified ? <span className="ml-1.5 rounded bg-[#b4f2c4]/50 px-1.5 py-0.5 text-[10px] font-semibold text-[#27be1a]">Entreprise certifiée</span> : <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">Non certifiée</span>}
                        {" · "}{offer.sector} · {offer.city} · {offer.duration} · {offer.contractType === "PRE_EMBAUCHE" ? "Pré-embauche" : "Stage académique"} · {offer._count.candidatures} candidature(s)
                      </p>
                      {offer.flagReason ? (
                        <p className="rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
                          <span className="font-semibold">Motif de quarantaine :</span> {offer.flagReason}
                        </p>
                      ) : null}
                      {detection.length > 0 ? (
                        <div className="rounded-lg border border-[#35c03c]/40 bg-[#35c03c]/10 p-2 text-[11px] text-[#089c41]">
                          <p className="flex items-center gap-1 font-semibold">
                            <IconAlertOctagon className="h-3.5 w-3.5" aria-hidden="true" /> Détection automatique
                          </p>
                          <ul className="mt-1 list-inside list-disc">
                            {detection.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">{offer.description}</p>
                    </div>
                    <div className="shrink-0 lg:w-56">
                      <OfferActions offerId={offer.id} isFlagged={offer.isFlagged} role={admin.role} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {offers.length === 0 ? (
            <Card className="rounded-xl border-slate-200/80 bg-white p-10 text-center shadow-sm">
              <IconBriefcase className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="text-sm text-slate-400">Aucune offre ne correspond à la recherche.</p>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}
