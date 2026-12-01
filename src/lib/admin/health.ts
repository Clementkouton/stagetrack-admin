import { performance } from "node:perf_hooks";
import { db } from "@/lib/db";

/**
 * Health check en direct de la plateforme :
 *  - latence réelle PostgreSQL / Neon (SELECT 1 chronométré) ;
 *  - statut de l'API Groq (GET /openai/v1/models, timeout 5 s) ;
 *  - statut Gmail SMTP (transporter.verify, timeout 5 s) ;
 *  - mode d'exploitation courant (production vs maintenance).
 */

export type HealthStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "NOT_CONFIGURED" | "MAINTENANCE";

export type DbHealth = {
  status: HealthStatus;
  latencyMs: number | null;
};

export type GroqHealth = {
  status: HealthStatus;
  latencyMs: number | null;
  modelCount: number | null;
};

export type SmtpHealth = {
  status: HealthStatus;
  latencyMs: number | null;
  configured: boolean;
};

export async function checkDatabaseHealth(): Promise<DbHealth> {
  const start = performance.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const latencyMs = Math.round(performance.now() - start);
    return { status: latencyMs > 800 ? "DEGRADED" : "OPERATIONAL", latencyMs };
  } catch (error) {
    console.error("[HEALTH] PostgreSQL :", error instanceof Error ? error.message : error);
    return { status: "DOWN", latencyMs: null };
  }
}

export async function checkGroqHealth(): Promise<GroqHealth> {
  const key = process.env.GROQ_API_KEY;
  if (!key || key.startsWith("gsk_x")) {
    return { status: "NOT_CONFIGURED", latencyMs: null, modelCount: null };
  }
  const start = performance.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    const latencyMs = Math.round(performance.now() - start);
    if (!response.ok) return { status: "DEGRADED", latencyMs, modelCount: null };
    const body = (await response.json()) as { data?: Array<{ id: string }> };
    return { status: "OPERATIONAL", latencyMs, modelCount: body.data?.length ?? null };
  } catch {
    return { status: "DOWN", latencyMs: Math.round(performance.now() - start), modelCount: null };
  }
}

export async function checkSmtpHealth(): Promise<SmtpHealth> {
  const { verifySmtpStatus } = await import("@/lib/admin/mail");
  const result = await verifySmtpStatus();
  if (!result.configured) return { status: "NOT_CONFIGURED", latencyMs: null, configured: false };
  return {
    status: result.ok ? "OPERATIONAL" : "DEGRADED",
    latencyMs: result.latencyMs,
    configured: true,
  };
}

export type PlatformHealth = {
  database: DbHealth;
  groq: GroqHealth;
  smtp: SmtpHealth;
  maintenance: boolean;
  maintenanceMessage: string | null;
  overall: HealthStatus;
};

export async function getPlatformHealth(): Promise<PlatformHealth> {
  const [database, groq, smtp, config] = await Promise.all([
    checkDatabaseHealth(),
    checkGroqHealth(),
    checkSmtpHealth(),
    db.systemConfig.findUnique({ where: { id: "global" } }).catch(() => null),
  ]);
  const maintenance = config?.maintenanceMode ?? false;
  let overall: HealthStatus = "OPERATIONAL";
  if (database.status === "DOWN") overall = "DOWN";
  else if (database.status === "DEGRADED" || smtp.status === "DEGRADED" || groq.status === "DEGRADED") overall = "DEGRADED";
  if (maintenance) overall = "MAINTENANCE";
  return {
    database,
    groq,
    smtp,
    maintenance,
    maintenanceMessage: maintenance ? (config?.maintenanceMessage ?? null) : null,
    overall,
  };
}
