import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { buildCsv } from "@/lib/admin/format";
import { AI_SPACE_LABELS } from "@/lib/admin/constants";
import { logAdminAudit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

/** Export CSV de la consommation Groq IA. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const logs = await db.aiUsageLog.findMany({ orderBy: { createdAt: "desc" }, take: 5000 });
  const csv = buildCsv(
    ["Date", "Espace", "Fonctionnalité", "Modèle", "Tokens estimés", "Succès"],
    logs.map((log) => [
      log.createdAt.toISOString(),
      AI_SPACE_LABELS[log.space] ?? log.space,
      log.feature,
      log.model,
      log.tokensEstimate,
      log.success ? "OUI" : "NON",
    ]),
  );

  await logAdminAudit(session, "AI_EXPORT", "Monitoring IA", "Export CSV de la consommation Groq (5000 dernières requêtes).");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stagetrack-monitoring-ia-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
