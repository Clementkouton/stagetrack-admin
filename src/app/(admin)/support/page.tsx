import Link from "next/link";
import { IconTicket } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { TicketReplySheet, type TicketRow } from "./ticket-sheet";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDateTime, initials, avatarColor } from "@/lib/admin/format";
import { TICKET_STATUS_LABELS, TICKET_CATEGORY_LABELS, TICKET_PROFILE_LABELS } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ status?: string; category?: string }>;

const STATUS_CLASSES: Record<string, string> = {
  OPEN: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-[#3abd41]/15 text-[#166534]",
  RESOLVED: "bg-[#d9f2b4]/60 text-[#3abd41]",
};

export default async function SupportPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const status = params.status ?? "ALL";
  const category = params.category ?? "ALL";

  const tickets = await db.supportTicket.findMany({
    where: {
      deletedAt: null, // masquer les tickets mis à la corbeille
      ...(status !== "ALL" ? { status } : {}),
      ...(category !== "ALL" ? { category } : {}),
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 50,
  });

  const counts = await db.supportTicket.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } });
  const countByStatus = new Map(counts.map((c) => [c.status, c._count._all]));
  const openCount = countByStatus.get("OPEN") ?? 0;
  const inProgressCount = countByStatus.get("IN_PROGRESS") ?? 0;

  const rows: TicketRow[] = tickets.map((t) => ({
    id: t.id,
    senderName: t.senderName,
    senderEmail: t.senderEmail,
    profileType: TICKET_PROFILE_LABELS[t.profileType] ?? t.profileType,
    subject: t.subject,
    message: t.message,
    category: TICKET_CATEGORY_LABELS[t.category] ?? t.category,
    status: t.status,
    adminReply: t.adminReply,
    repliedAt: t.repliedAt ? formatDateTime(t.repliedAt) : null,
    createdAt: formatDateTime(t.createdAt),
  }));

  const statusFilters = [
    { key: "ALL", label: "Tous" },
    { key: "OPEN", label: `Ouverts (${openCount})` },
    { key: "IN_PROGRESS", label: `En traitement (${inProgressCount})` },
    { key: "RESOLVED", label: "Résolus" },
  ];
  const categoryFilters = [
    { key: "ALL", label: "Toutes catégories" },
    { key: "BUG", label: "Anomalies" },
    { key: "PARTNERSHIP", label: "Partenariats" },
    { key: "ACCOUNT", label: "Comptes" },
    { key: "OTHER", label: "Autres" },
  ];

  return (
    <>
      <PageHeader
        title="Tickets Support"
        description="Demandes envoyées depuis la page publique /contact et signalements internes. Réponse directe par e-mail Gmail au demandeur, avec traçabilité complète."
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {statusFilters.map((s) => {
          const active = status === s.key;
          const href = `/support?status=${s.key}&category=${category}`;
          return (
            <Link
              key={s.key}
              href={href}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
              }`}
            >
              {s.label}
            </Link>
          );
        })}
        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
        {categoryFilters.map((c) => {
          const active = category === c.key;
          const href = `/support?status=${status}&category=${c.key}`;
          return (
            <Link
              key={c.key}
              href={href}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active ? "border-[#3abd41] bg-[#3abd41]/15 text-[#166534]" : "border-slate-200 bg-white text-slate-600 hover:border-[#3abd41]/50"
              }`}
            >
              {c.label}
            </Link>
          );
        })}
        <span className="ml-auto text-xs text-slate-400">{rows.length} ticket(s)</span>
      </div>

      <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
        <CardContent className="p-0">
          <div className="admin-scroll overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Demandeur</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Sujet</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Catégorie</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Statut</TableHead>
                  <TableHead className="text-[11px] uppercase tracking-wide text-slate-400">Reçu le</TableHead>
                  <TableHead className="w-24 text-center text-[11px] uppercase tracking-wide text-slate-400">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((ticket) => (
                  <TableRow key={ticket.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ backgroundColor: avatarColor(ticket.senderName) }}
                          aria-hidden="true"
                        >
                          {initials(ticket.senderName)}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-700">{ticket.senderName}</p>
                          <p className="text-[11px] text-slate-400">
                            {ticket.senderEmail} · {ticket.profileType}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-64">
                      <p className="truncate text-xs font-semibold text-slate-700" title={ticket.subject}>
                        {ticket.subject}
                      </p>
                      <p className="truncate text-[11px] text-slate-400" title={ticket.message}>
                        {ticket.message}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="rounded-full border-slate-200 text-[11px] text-slate-600">
                        {ticket.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASSES[ticket.status]}`}>
                        {TICKET_STATUS_LABELS[ticket.status] ?? ticket.status}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500">{ticket.createdAt}</TableCell>
                    <TableCell className="text-center">
                      <TicketReplySheet ticket={ticket} disabled={admin.role === "AUDITOR"} />
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center">
                      <IconTicket className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="text-sm text-slate-400">Aucun ticket pour ces filtres.</p>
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
