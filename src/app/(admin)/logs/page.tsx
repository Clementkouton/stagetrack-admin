import Link from "next/link";
import { IconFileExport, IconSearch } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/admin/page-header";
import { LogDetailSheet } from "./log-detail-sheet";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDateTime, initials, avatarColor } from "@/lib/admin/format";
import { type LogTab } from "@/lib/admin/logs-shared";
import { LOG_CATEGORY_LABELS } from "@/lib/admin/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ tab?: string; q?: string; period?: string; page?: string }>;

const PAGE_SIZE = 25;

const TAB_STYLES = "rounded-full border px-3 py-1.5 text-xs font-medium transition";

function buildTabHref(params: { tab: LogTab; q: string; period: string }): string {
  const search = new URLSearchParams({ tab: params.tab, period: params.period });
  if (params.q) search.set("q", params.q);
  return `/logs?${search.toString()}`;
}

export default async function LogsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const tab: LogTab = (["ALL", "STUDENT", "COMPANY_ADMIN", "TUTOR", "UNIVERSITY_ADMIN", "HEAD_OF_DEPT", "SUPERVISOR", "ADMIN_AUDIT"] as LogTab[]).includes(
    (params.tab ?? "ALL") as LogTab,
  )
    ? (params.tab as LogTab)
    : "ALL";
  const q = (params.q ?? "").trim();
  const period = params.period ?? "ALL";
  const page = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);

  // Fenêtre temporelle
  const periodStart = new Date();
  if (period === "TODAY") periodStart.setHours(0, 0, 0, 0);
  else if (period === "7D") periodStart.setDate(periodStart.getDate() - 7);
  else if (period === "30D") periodStart.setDate(periodStart.getDate() - 30);

  const whereActivity = {
    ...(period !== "ALL" ? { createdAt: { gte: periodStart } } : {}),
    ...(q
      ? {
          OR: [
            { actorName: { contains: q, mode: "insensitive" as const } },
            { actorEmail: { contains: q, mode: "insensitive" as const } },
            { action: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(tab !== "ALL" && tab !== "ADMIN_AUDIT" ? { category: tab } : {}),
  };

  const whereAudit = {
    ...(period !== "ALL" ? { createdAt: { gte: periodStart } } : {}),
    ...(q
      ? {
          OR: [
            { adminName: { contains: q, mode: "insensitive" as const } },
            { action: { contains: q, mode: "insensitive" as const } },
            { targetSummary: { contains: q, mode: "insensitive" as const } },
            { details: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [counts, auditCount, logs, auditLogs, totalMatches] = await Promise.all([
    db.activityLog.groupBy({ by: ["category"], _count: { _all: true } }),
    db.adminAuditLog.count(),
    tab === "ADMIN_AUDIT"
      ? Promise.resolve([])
      : db.activityLog.findMany({ where: whereActivity, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    tab === "ADMIN_AUDIT"
      ? db.adminAuditLog.findMany({ where: whereAudit, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, include: { admin: true } })
      : Promise.resolve([]),
    tab === "ADMIN_AUDIT" ? db.adminAuditLog.count({ where: whereAudit }) : db.activityLog.count({ where: whereActivity }),
  ]);

  const countByCategory = new Map(counts.map((c) => [c.category, c._count._all]));
  const totalActivity = counts.reduce((sum, c) => sum + c._count._all, 0);
  const tabCounts: Record<LogTab, number> = {
    ALL: totalActivity,
    STUDENT: countByCategory.get("STUDENT") ?? 0,
    COMPANY_ADMIN: countByCategory.get("COMPANY_ADMIN") ?? 0,
    TUTOR: countByCategory.get("TUTOR") ?? 0,
    UNIVERSITY_ADMIN: countByCategory.get("UNIVERSITY_ADMIN") ?? 0,
    HEAD_OF_DEPT: countByCategory.get("HEAD_OF_DEPT") ?? 0,
    SUPERVISOR: countByCategory.get("SUPERVISOR") ?? 0,
    SYSTEM: countByCategory.get("SYSTEM") ?? 0,
    ADMIN_AUDIT: auditCount,
  };

  const tabs: Array<{ key: LogTab; label: string }> = [
    { key: "ALL", label: "Vue Globale" },
    { key: "STUDENT", label: LOG_CATEGORY_LABELS.STUDENT },
    { key: "COMPANY_ADMIN", label: LOG_CATEGORY_LABELS.COMPANY_ADMIN },
    { key: "TUTOR", label: LOG_CATEGORY_LABELS.TUTOR },
    { key: "UNIVERSITY_ADMIN", label: LOG_CATEGORY_LABELS.UNIVERSITY_ADMIN },
    { key: "HEAD_OF_DEPT", label: LOG_CATEGORY_LABELS.HEAD_OF_DEPT },
    { key: "SUPERVISOR", label: LOG_CATEGORY_LABELS.SUPERVISOR },
    { key: "ADMIN_AUDIT", label: "Actions Admin" },
  ];

  const totalPages = Math.max(Math.ceil(totalMatches / PAGE_SIZE), 1);

  return (
    <>
      <PageHeader
        title="Journaux d'activité"
        description="Flux multi-acteurs partagé avec StageTrack + traçabilité immuable des actions d'administration. Recherche, filtres temporels, détail JSON et export CSV."
        actions={
          <a
            href={`/api/admin/export/logs?tab=${tab}&period=${period}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#0852dd] px-3 text-sm font-medium text-white transition hover:bg-[#082A52]"
          >
            <IconFileExport className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        }
      />

      {/* Onglets avec compteurs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = t.key === tab;
          return (
            <Link
              key={t.key}
              href={buildTabHref({ tab: t.key, q, period })}
              className={`${TAB_STYLES} ${
                active
                ? "border-[#0852dd] bg-[#0852dd] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40 hover:text-[#0852dd]"
              }`}
            >
              {t.label}
              <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${active ? "bg-white/20" : "bg-slate-100"}`}>
                {tabCounts[t.key]}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form action="/logs" className="relative w-full max-w-md">
          <input type="hidden" name="tab" value={tab} />
          <input type="hidden" name="period" value={period} />
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Rechercher par nom, e-mail, action…"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </form>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "TODAY", label: "Aujourd'hui" },
            { key: "7D", label: "7 jours" },
            { key: "30D", label: "30 jours" },
            { key: "ALL", label: "Tout" },
          ].map((p) => {
            const active = p.key === period;
            const href = `/logs?tab=${tab}&period=${p.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
            return (
              <Link
                key={p.key}
                href={href}
                className={`${TAB_STYLES} ${
                  active
                  ? "border-[#3abd41] bg-[#3abd41]/15 text-[#166534]"
                  : "border-slate-200 bg-white text-slate-600 hover:border-[#3abd41]/50"
                }`}
              >
                {p.label}
              </Link>
            );
          })}
        </div>
        <span className="ml-auto text-xs text-slate-400">
          {totalMatches} entrée{totalMatches > 1 ? "s" : ""} · page {page}/{totalPages}
        </span>
      </div>

      {/* Tableau */}
      <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
        <CardContent className="p-0">
          <div className="admin-scroll overflow-x-auto">
            {tab === "ADMIN_AUDIT" ? (
              <Table>
                <TableBody>
                  {auditLogs.map((entry, index) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-center text-xs text-slate-400">{(page - 1) * PAGE_SIZE + index + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: avatarColor(entry.adminName) }}
                            aria-hidden="true"
                          >
                            {initials(entry.adminName)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-700">{entry.adminName}</p>
                            <p className="text-[10px] text-slate-400">{entry.adminRole}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-[#0852dd]">{entry.action}</code>
                      </TableCell>
                      <TableCell className="max-w-56 truncate text-xs text-slate-600" title={entry.targetSummary}>
                        {entry.targetSummary}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{formatDateTime(entry.createdAt)}</TableCell>
                      <TableCell className="text-center">
                        <LogDetailSheet
                          title={`Audit — ${entry.action}`}
                          fields={[
                            ["Administrateur", entry.adminName],
                            ["Rôle", entry.adminRole],
                            ["Action", entry.action],
                            ["Cible", entry.targetSummary],
                            ["Date", formatDateTime(entry.createdAt)],
                          ]}
                          details={entry.details}
                          metadata={null}
                          ipAddress={null}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">
                        Aucune action d&apos;administration ne correspond aux filtres.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            ) : (
              <Table>
                <TableBody>
                  {logs.map((log, index) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-center text-xs text-slate-400">{(page - 1) * PAGE_SIZE + index + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: avatarColor(log.actorName) }}
                            aria-hidden="true"
                          >
                            {initials(log.actorName)}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-slate-700">{log.actorName}</p>
                            <p className="text-[10px] text-slate-400">{log.actorEmail ?? "—"}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="rounded-full bg-[#0852dd]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0852dd]">
                          {LOG_CATEGORY_LABELS[log.category]}
                        </span>
                      </TableCell>
                      <TableCell>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-[#0852dd]">{log.action}</code>
                      </TableCell>
                      <TableCell className="max-w-72 truncate text-xs text-slate-600" title={log.description}>
                        {log.description}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(log.createdAt)}</TableCell>
                      <TableCell className="text-center">
                        <LogDetailSheet
                          title={`Journal — ${log.action}`}
                          fields={[
                            ["Acteur", log.actorName],
                            ["E-mail", log.actorEmail ?? "—"],
                            ["Catégorie", LOG_CATEGORY_LABELS[log.category]],
                            ["Action", log.action],
                            ["Cible", log.targetType ? `${log.targetType}${log.targetId ? ` (${log.targetId})` : ""}` : "—"],
                            ["Date", formatDateTime(log.createdAt)],
                          ]}
                          details={log.description}
                          metadata={log.metadata}
                          ipAddress={log.ipAddress}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-sm text-slate-400">
                        Aucun journal ne correspond aux filtres sélectionnés.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
            const href = `/logs?tab=${tab}&period=${period}${q ? `&q=${encodeURIComponent(q)}` : ""}&page=${p}`;
            return (
              <Link
                key={p}
                href={href}
                className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-medium ${
                  p === page
                  ? "border-[#0852dd] bg-[#0852dd] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
                }`}
              >
                {p}
              </Link>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
