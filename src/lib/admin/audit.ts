import { db } from "@/lib/db";
import type { AdminSession } from "@/lib/admin/session";
import { Prisma, type LogActorCategory } from "@prisma/client";

/**
 * Journal d'audit administrateur — traçabilité immuable.
 * Chaque action d'administration dépose une entrée avec le nom et
 * le rôle dénormalisés (lisibles même après suppression du compte).
 */
export async function logAdminAudit(
  admin: AdminSession,
  action: string,
  targetSummary: string,
  details: string,
): Promise<void> {
  await db.adminAuditLog.create({
    data: {
      adminId: admin.adminId,
      adminName: admin.fullName,
      adminRole: admin.role,
      action,
      targetSummary,
      details,
    },
  });
}

/**
 * Journal d'activité multi-acteurs partagé avec StageTrack.
 * Utilisé pour les événements déclenchés par la supervision
 * (catégorie SYSTEM) ou pour tracer une action admin côté portail.
 */
export async function logActivity(params: {
  category: LogActorCategory;
  actorName: string;
  actorEmail?: string | null;
  actorUserId?: string | null;
  action: string;
  description: string;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  metadata?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
}): Promise<void> {
  await db.activityLog.create({
    data: {
      category: params.category,
      actorUserId: params.actorUserId ?? null,
      actorName: params.actorName,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      description: params.description,
      targetType: params.targetType ?? null,
      targetId: params.targetId ?? null,
      ipAddress: params.ipAddress ?? null,
      metadata: params.metadata ?? Prisma.JsonNull,
    },
  });
}
