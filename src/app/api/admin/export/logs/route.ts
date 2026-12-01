import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { buildCsv } from "@/lib/admin/format";
import { LOG_CATEGORY_LABELS } from "@/lib/admin/constants";
import { LOG_TABS, type LogTab } from "@/lib/admin/logs-shared";
import { logAdminAudit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

/** Export CSV des journaux (avec les mêmes filtres que l'interface). */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const tabParam = searchParams.get("tab") ?? "ALL";
  const tab: LogTab = LOG_TABS.includes(tabParam as LogTab) ? (tabParam as LogTab) : "ALL";
  const q = (searchParams.get("q") ?? "").trim();
  const period = searchParams.get("period") ?? "ALL";

  const periodStart = new Date();
  if (period === "TODAY") periodStart.setHours(0, 0, 0, 0);
  else if (period === "7D") periodStart.setDate(periodStart.getDate() - 7);
  else if (period === "30D") periodStart.setDate(periodStart.getDate() - 30);

  let csv = "";
  if (tab === "ADMIN_AUDIT") {
    const rows = await db.adminAuditLog.findMany({
      where: {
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
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    csv = buildCsv(
      ["Date", "Administrateur", "Rôle", "Action", "Cible", "Détails"],
      rows.map((r) => [r.createdAt.toISOString(), r.adminName, r.adminRole, r.action, r.targetSummary, r.details]),
    );
  } else {
    const rows = await db.activityLog.findMany({
      where: {
        ...(period !== "ALL" ? { createdAt: { gte: periodStart } } : {}),
        ...(tab !== "ALL" ? { category: tab } : {}),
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
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    csv = buildCsv(
      ["Date", "Catégorie", "Acteur", "E-mail", "Action", "Description", "Cible", "IP"],
      rows.map((r) => [
        r.createdAt.toISOString(),
        LOG_CATEGORY_LABELS[r.category],
        r.actorName,
        r.actorEmail ?? "",
        r.action,
        r.description,
        r.targetType ?? "",
        r.ipAddress ?? "",
      ]),
    );
  }

  await logAdminAudit(session, "LOGS_EXPORTED", `Journal ${tab}`, `Export CSV des journaux (filtres : tab=${tab}, période=${period}${q ? `, recherche="${q}"` : ""}).`);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stagetrack-journaux-${tab.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
