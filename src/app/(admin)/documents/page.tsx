import Link from "next/link";
import { IconFileCertificate, IconQrcode, IconShieldHalf, IconSearch, IconShieldX } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { DocumentRevocationControls } from "./revocation-controls";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { STAGETRACK_PUBLIC_URL } from "@/lib/admin/constants";
import { formatDate } from "@/lib/admin/format";
import { EntityLogo } from "@/components/admin/media-avatar";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ tab?: string; status?: string; q?: string }>;

export default async function DocumentsPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "attestations" ? "attestations" : "conventions";
  const status = params.status === "valides" ? "VALIDES" : params.status === "revokes" ? "REVOKES" : "ALL";
  const q = params.q?.trim() ?? "";

  const revokedFilter = status === "VALIDES" ? { isRevoked: false } : status === "REVOKES" ? { isRevoked: true } : {};

  // Conventions officielles (toutes, avec entreprise rattachée)
  const conventions = await db.convention.findMany({
    where: {
      ...revokedFilter,
      ...(q
        ? {
            OR: [
              { reference: { contains: q, mode: "insensitive" as const } },
              { studentName: { contains: q, mode: "insensitive" as const } },
              { university: { contains: q, mode: "insensitive" as const } },
              { company: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { company: true },
  });

  // Attestations officielles (avec stagiaire et entreprise rattachés)
  const attestations = await db.attestation.findMany({
    where: {
      ...revokedFilter,
      ...(q
        ? {
            OR: [
              { reference: { contains: q, mode: "insensitive" as const } },
              { intern: { name: { contains: q, mode: "insensitive" as const } } },
              { intern: { company: { name: { contains: q, mode: "insensitive" as const } } } },
            ],
          }
        : {}),
    },
    orderBy: { generatedAt: "desc" },
    take: 60,
    include: { intern: { include: { company: true } } },
  });

  const [totalConventions, totalAttestations, revokedConventions, revokedAttestations] = await Promise.all([
    db.convention.count(),
    db.attestation.count(),
    db.convention.count({ where: { isRevoked: true } }),
    db.attestation.count({ where: { isRevoked: true } }),
  ]);
  const revokedTotal = revokedConventions + revokedAttestations;
  const qrTotal = totalConventions + totalAttestations - revokedTotal;

  const actionDisabled = admin.role === "AUDITOR";

  return (
    <>
      <PageHeader
        title="Vérification Documents"
        description="Contrôle d'authenticité des conventions et attestations officielles. La révocation d'un document invalide immédiatement le scan de son QR Code sur la page publique de vérification."
      />

      {/* Statistiques d'authenticité */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Documents officiels</p>
              <p className="text-2xl font-bold text-[#0852dd]">{totalConventions + totalAttestations}</p>
            </div>
            <div className="rounded-lg bg-[#0852dd]/10 p-2.5">
              <IconFileCertificate className="h-5 w-5 text-[#0852dd]" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">QR Codes actifs</p>
              <p className="text-2xl font-bold text-[#3abd41]">{qrTotal}</p>
            </div>
            <div className="rounded-lg bg-[#d9f2b4]/60 p-2.5">
              <IconQrcode className="h-5 w-5 text-[#3abd41]" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
        <Card className={`rounded-xl bg-white shadow-sm ${revokedTotal > 0 ? "border-red-200" : "border-slate-200/80"}`}>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Documents révoqués</p>
              <p className={`text-2xl font-bold ${revokedTotal > 0 ? "text-red-700" : "text-slate-700"}`}>{revokedTotal}</p>
            </div>
            <div className={`rounded-lg p-2.5 ${revokedTotal > 0 ? "bg-red-100" : "bg-slate-100"}`}>
              <IconShieldX className={`h-5 w-5 ${revokedTotal > 0 ? "text-red-600" : "text-slate-400"}`} aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Conventions / Attestations</p>
              <p className="text-2xl font-bold text-[#0852dd]">
                {totalConventions} <span className="text-sm font-medium text-slate-400">/</span> {totalAttestations}
              </p>
            </div>
            <div className="rounded-lg bg-[#3abd41]/10 p-2.5">
              <IconShieldHalf className="h-5 w-5 text-[#166534]" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Onglets de type de document */}
      <div className="mb-3 flex flex-wrap gap-2">
        {[
          { key: "conventions", label: `Conventions (${totalConventions})` },
          { key: "attestations", label: `Attestations (${totalAttestations})` },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={`/documents?tab=${t.key}${status !== "ALL" ? `&status=${params.status}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {/* Filtres de statut */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {[
          { key: "ALL", label: "Tous" },
          { key: "VALIDES", label: "Valides" },
          { key: "REVOKES", label: "Révoqués" },
        ].map((f) => {
          const active = status === f.key;
          return (
            <Link
              key={f.key}
              href={`/documents?tab=${tab}&status=${f.key === "ALL" ? "" : f.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                active ? "border-[#3abd41] bg-[#3abd41]/10 text-[#166534]" : "border-slate-200 bg-white text-slate-500 hover:border-[#3abd41]/40"
              }`}
            >
              {f.label}
            </Link>
          );
        })}

        {/* Recherche */}
        <form action="/documents" className="relative ml-auto w-full max-w-xs">
          <input type="hidden" name="tab" value={tab} />
          {status !== "ALL" ? <input type="hidden" name="status" value={status} /> : null}
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder={tab === "conventions" ? "Référence, étudiant, entreprise…" : "Référence, stagiaire, entreprise…"}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </form>
      </div>

      {/* Tableau des documents */}
      <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-[#0852dd]">
            {tab === "conventions" ? "Conventions de stage officielles" : "Attestations de stage officielles"}
          </CardTitle>
          <CardDescription className="text-xs">
            {tab === "conventions"
              ? "Contrôle des signatures, du code QR et révocation pour fraude avérée (invalide immédiatement le scan public)."
              : "Contrôle des attestations finales délivrées aux stagiaires — révocation et restauration Super-Admin."}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-100">
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {tab === "conventions" ? "Convention" : "Attestation"}
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Structure</TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">QR / Authenticité</TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Statut</TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wide text-slate-400">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tab === "conventions"
                ? conventions.map((c) => (
                    <TableRow key={c.id} className="border-slate-100">
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{c.reference}</p>
                        <p className="text-[11px] text-slate-400">
                          {c.studentName} · {c.position} · {c.university}
                        </p>
                        <p className="text-[11px] text-slate-400">Créée le {formatDate(c.createdAt)}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <EntityLogo src={c.company.logoUrl} label={c.company.name} size={28} />
                          <div>
                            <p className="text-xs text-slate-600">{c.company.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {c.signedCompany && c.signedStudent ? "Signée étudiant + entreprise" : "Signatures en cours"}
                              {c.signedUniversity ? " · Direction des Stages" : ""}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {c.verificationCode ? (
                          <a
                            href={`${STAGETRACK_PUBLIC_URL}/verifier/${c.verificationCode}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Ouvrir la page publique de vérification QR"
                          >
                            <Badge variant="outline" className="rounded-full border-[#d9f2b4] bg-[#d9f2b4]/30 text-[11px] text-[#166534] hover:bg-[#d9f2b4]/60">
                              <IconQrcode className="mr-1 h-3 w-3" aria-hidden="true" />
                              QR actif ↗
                            </Badge>
                          </a>
                        ) : (
                          <Badge variant="outline" className="rounded-full border-slate-200 text-[11px] text-slate-400">
                            QR à régénérer
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {c.isRevoked ? (
                          <Badge className="rounded-full bg-red-600 text-[11px] text-white">Révoqué</Badge>
                        ) : (
                          <Badge className="badge-lime rounded-full text-[11px]">Valide</Badge>
                        )}
                        {c.isRevoked && c.revokedReason ? (
                          <p className="mt-1 max-w-[220px] text-[10px] leading-snug text-red-600/80" title={c.revokedReason}>
                            Motif : {c.revokedReason}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <DocumentRevocationControls kind="CONVENTION" documentId={c.id} isRevoked={c.isRevoked} disabled={actionDisabled} />
                      </TableCell>
                    </TableRow>
                  ))
                : attestations.map((a) => (
                    <TableRow key={a.id} className="border-slate-100">
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{a.reference}</p>
                        <p className="text-[11px] text-slate-400">
                          {a.intern.name} · {a.intern.position}
                        </p>
                        <p className="text-[11px] text-slate-400">Délivrée le {formatDate(a.generatedAt)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-slate-600">{a.intern.company.name}</p>
                        <p className="text-[11px] text-slate-400">{a.intern.status === "ACTIF" ? "Stage en cours" : "Stage terminé"}</p>
                      </TableCell>
                      <TableCell>
                        {a.verificationCode ? (
                          <a
                            href={`${STAGETRACK_PUBLIC_URL}/verifier/${a.verificationCode}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Ouvrir la page publique de vérification QR"
                          >
                            <Badge variant="outline" className="rounded-full border-[#d9f2b4] bg-[#d9f2b4]/30 text-[11px] text-[#166534] hover:bg-[#d9f2b4]/60">
                              <IconQrcode className="mr-1 h-3 w-3" aria-hidden="true" />
                              QR actif ↗
                            </Badge>
                          </a>
                        ) : (
                          <Badge variant="outline" className="rounded-full border-slate-200 text-[11px] text-slate-400">
                            QR à régénérer
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {a.isRevoked ? (
                          <Badge className="rounded-full bg-red-600 text-[11px] text-white">Révoqué</Badge>
                        ) : (
                          <Badge className="badge-lime rounded-full text-[11px]">Valide</Badge>
                        )}
                        {a.isRevoked && a.revokedReason ? (
                          <p className="mt-1 max-w-[220px] text-[10px] leading-snug text-red-600/80" title={a.revokedReason}>
                            Motif : {a.revokedReason}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <DocumentRevocationControls kind="ATTESTATION" documentId={a.id} isRevoked={a.isRevoked} disabled={actionDisabled} />
                      </TableCell>
                    </TableRow>
                  ))}
              {(tab === "conventions" ? conventions : attestations).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-xs text-slate-400">
                    Aucun document ne correspond à cette recherche — {tab === "conventions" ? "aucune convention officielle" : "aucune attestation officielle"} dans ce périmètre.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {actionDisabled ? (
        <p className="mt-3 text-[11px] text-slate-400">Votre rôle Auditeur est en lecture seule : la révocation et la restauration nécessitent des droits de modération.</p>
      ) : null}
    </>
  );
}
