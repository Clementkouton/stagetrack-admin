import Link from "next/link";
import { IconSearch, IconTrash, IconHistory, IconArchiveOff } from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/admin/page-header";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { countTrashItems, TRASH_ENTITY_LABELS, type TrashEntityType } from "@/lib/trash-service";
import { formatDateTime } from "@/lib/admin/format";
import { RestoreTrashButton, HardDeleteTrashButton, SnapshotInspector } from "./corbeille-controls";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ tab?: string; type?: string; q?: string }>;

type TrashRow = {
  entityType: TrashEntityType;
  id: string;
  label: string;
  sublabel: string;
  deletedAt: Date;
  deletedBy: string | null;
  deleteReason: string | null;
};

type SnapshotRow = {
  id: string;
  entityType: string;
  entityLabel: string;
  actionType: string;
  previousData: unknown;
  actorName: string;
  actorRole: string;
  restoredAt: Date | null;
  restoredBy: string | null;
  createdAt: Date;
};

const ACTION_TYPE_CLASSES: Record<string, string> = {
  SOFT_DELETE: "bg-red-50 text-red-700 border-red-200",
  SUSPEND: "bg-amber-50 text-amber-700 border-amber-200",
  REVOKE_DOC: "bg-purple-50 text-purple-700 border-purple-200",
  UPDATE_CONFIG: "bg-sky-50 text-sky-700 border-sky-200",
  MODERATE_OFFER: "bg-orange-50 text-orange-700 border-orange-200",
};

export default async function CorbeillePage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "historique" ? "historique" : "corbeille";
  const typeFilter = params.type ?? "ALL";
  const q = (params.q ?? "").trim();

  const trashCount = await countTrashItems();

  // ---------- Onglet 1 : corbeille (soft deletes) ----------
  const trashRows: TrashRow[] = tab === "corbeille" ? await loadTrashRows(typeFilter, q) : [];

  // ---------- Onglet 2 : historique des snapshots ----------
  const snapshots: SnapshotRow[] = tab === "historique"
    ? await db.dataSnapshot.findMany({
        where: q ? { OR: [{ entityLabel: { contains: q, mode: "insensitive" as const } }, { entityType: { contains: q, mode: "insensitive" as const } }, { actorName: { contains: q, mode: "insensitive" as const } }] } : {},
        orderBy: { createdAt: "desc" },
        take: 100,
      })
    : [];

  const deletedCount = await db.dataSnapshot.count({ where: { restoredAt: { not: null } } });

  return (
    <>
      <PageHeader
        title="Corbeille & Historique"
        description={`${trashCount} élément(s) dans la corbeille · ${deletedCount} snapshot(s) rétabli(s). Toute action destructrice est archivée ici : restauration en un clic et marche arrière vers l'état exact antérieur.`}
      />

      {/* Onglets */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[
          { key: "corbeille", label: `Corbeille (${trashCount})`, icon: IconTrash },
          { key: "historique", label: "Historique des snapshots", icon: IconHistory },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={`/corbeille?tab=${t.key}${typeFilter !== "ALL" ? `&type=${typeFilter}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
              }`}
            >
              <t.icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </Link>
          );
        })}

        {/* Recherche */}
        <form action="/corbeille" className="relative ml-auto w-full max-w-xs">
          <input type="hidden" name="tab" value={tab} />
          {typeFilter !== "ALL" ? <input type="hidden" name="type" value={typeFilter} /> : null}
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder={tab === "corbeille" ? "Rechercher un élément supprimé…" : "Rechercher un snapshot, un opérateur…"}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </form>
      </div>

      {tab === "corbeille" ? (
        <>
          {/* Filtres par type */}
          <div className="mb-3 flex flex-wrap gap-2">
            {[
              { key: "ALL", label: "Tous les types" },
              { key: "USER", label: "Utilisateurs" },
              { key: "COMPANY", label: "Entreprises" },
              { key: "UNIVERSITY", label: "Universités" },
              { key: "OFFER", label: "Offres" },
              { key: "INTERN", label: "Stages" },
              { key: "SUPPORT_TICKET", label: "Tickets" },
            ].map((t) => {
              const active = typeFilter === t.key;
              return (
                <Link
                  key={t.key}
                  href={`/corbeille?tab=corbeille&type=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                    active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
                  }`}
                >
                  {t.label}
                </Link>
              );
            })}
          </div>

          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-[#0852dd]">Éléments mis à la corbeille</CardTitle>
              <CardDescription className="text-xs">
                « Restaurer » rend l&apos;élément actif (Super-Admin + Modérateur). « Supprimer définitivement » est réservé au Super-Admin avec confirmation explicite.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Élément</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Type</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Supprimé le / par</TableHead>
                    <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Motif</TableHead>
                    <TableHead className="text-right text-[11px] uppercase tracking-wide text-slate-400">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trashRows.map((row) => (
                    <TableRow key={`${row.entityType}-${row.id}`}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-700">{row.label}</p>
                        <p className="text-[11px] text-slate-400">{row.sublabel}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-full text-[11px]">{TRASH_ENTITY_LABELS[row.entityType]}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <p>{formatDateTime(row.deletedAt)}</p>
                        <p className="text-[11px] text-slate-400">par {row.deletedBy ?? "—"}</p>
                      </TableCell>
                      <TableCell className="max-w-[260px] text-[11px] leading-snug text-slate-500">{row.deleteReason ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <RestoreTrashButton row={{ entityType: row.entityType, id: row.id, label: row.label }} disabled={admin.role === "AUDITOR"} />
                          <HardDeleteTrashButton row={{ entityType: row.entityType, id: row.id, label: row.label }} role={admin.role} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {trashRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-12 text-center">
                        <IconArchiveOff className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                        <p className="text-sm text-slate-400">La corbeille est vide — aucun élément supprimé ne correspond à ces filtres.</p>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0852dd]">Historique des actions destructrices (DataSnapshot)</CardTitle>
            <CardDescription className="text-xs">
              Chaque suppression, suspension, révocation, changement de configuration ou modération archive l&apos;état complet antérieur de l&apos;entité. « Marche arrière » rétablit exactement cet état.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Entité</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Action</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Opérateur</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Quand</TableHead>
                  <TableHead className="text-right text-[11px] uppercase tracking-wide text-slate-400">Inspection & restauration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((snap) => (
                  <TableRow key={snap.id}>
                    <TableCell>
                      <p className="text-xs font-semibold text-slate-700">{snap.entityLabel}</p>
                      <p className="text-[11px] text-slate-400">{snap.entityType}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`rounded-full text-[11px] ${ACTION_TYPE_CLASSES[snap.actionType] ?? "border-slate-200 text-slate-600"}`}>
                        {snap.actionType}
                      </Badge>
                      {snap.restoredAt ? (
                        <p className="mt-1 text-[10px] text-[#166534]">Rétabli le {formatDateTime(snap.restoredAt)} par {snap.restoredBy}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{snap.actorName}<span className="ml-1 text-[10px] text-slate-400">({snap.actorRole})</span></TableCell>
                    <TableCell className="text-xs text-slate-500">{formatDateTime(snap.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <SnapshotInspector
                        snapshotId={snap.id}
                        entityLabel={snap.entityLabel}
                        actionType={snap.actionType}
                        previousData={snap.previousData}
                        restored={snap.restoredAt !== null}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {snapshots.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-12 text-center">
                      <IconHistory className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="text-sm text-slate-400">Aucun snapshot archivé pour le moment — l&apos;historique se remplit dès la première action destructrice.</p>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** Charge les éléments soft-deleted (6 types) selon les filtres type / recherche. */
async function loadTrashRows(typeFilter: string, q: string): Promise<TrashRow[]> {
  const rows: TrashRow[] = [];
  const match = (text: string) => q.length === 0 || text.toLowerCase().includes(q.toLowerCase());
  const wants = (t: TrashEntityType) => typeFilter === "ALL" || typeFilter === t;

  if (wants("USER")) {
    const users = await db.user.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50 });
    for (const u of users) {
      if (!match(`${u.fullName} ${u.email}`)) continue;
      rows.push({ entityType: "USER", id: u.id, label: u.fullName, sublabel: u.email, deletedAt: u.deletedAt!, deletedBy: u.deletedBy, deleteReason: u.deleteReason });
    }
  }
  if (wants("COMPANY")) {
    const companies = await db.company.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50 });
    for (const c of companies) {
      if (!match(`${c.name} ${c.sector}`)) continue;
      rows.push({ entityType: "COMPANY", id: c.id, label: c.name, sublabel: `${c.sector} · ${c.city}`, deletedAt: c.deletedAt!, deletedBy: c.deletedBy, deleteReason: c.deleteReason });
    }
  }
  if (wants("UNIVERSITY")) {
    const unis = await db.universityProfile.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50 });
    for (const u of unis) {
      if (!match(`${u.name} ${u.acronym}`)) continue;
      rows.push({ entityType: "UNIVERSITY", id: u.id, label: u.name, sublabel: u.acronym, deletedAt: u.deletedAt!, deletedBy: u.deletedBy, deleteReason: u.deleteReason });
    }
  }
  if (wants("OFFER")) {
    const offers = await db.offer.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50, include: { company: { select: { name: true } } } });
    for (const o of offers) {
      if (!match(`${o.title} ${o.company.name}`)) continue;
      rows.push({ entityType: "OFFER", id: o.id, label: o.title, sublabel: o.company.name, deletedAt: o.deletedAt!, deletedBy: o.deletedBy, deleteReason: o.deleteReason });
    }
  }
  if (wants("INTERN")) {
    const interns = await db.intern.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50, include: { company: { select: { name: true } } } });
    for (const i of interns) {
      if (!match(`${i.name} ${i.position}`)) continue;
      rows.push({ entityType: "INTERN", id: i.id, label: i.name, sublabel: `${i.position} · ${i.company.name}`, deletedAt: i.deletedAt!, deletedBy: i.deletedBy, deleteReason: i.deleteReason });
    }
  }
  if (wants("SUPPORT_TICKET")) {
    const tickets = await db.supportTicket.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, take: 50 });
    for (const t of tickets) {
      if (!match(`${t.subject} ${t.senderName}`)) continue;
      rows.push({ entityType: "SUPPORT_TICKET", id: t.id, label: t.subject, sublabel: `${t.senderName} · ${t.senderEmail}`, deletedAt: t.deletedAt!, deletedBy: t.deletedBy, deleteReason: t.deleteReason });
    }
  }
  return rows.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime()).slice(0, 80);
}
