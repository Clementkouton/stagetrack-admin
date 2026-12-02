"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights, requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { restoreSoftDeletedEntity, hardDeleteEntity, rollbackSnapshot, TRASH_ENTITY_LABELS, type TrashEntityType } from "@/lib/trash-service";
import type { ActionResult } from "@/lib/admin/constants";

function isTrashEntityType(value: string): value is TrashEntityType {
  return ["USER", "COMPANY", "UNIVERSITY", "OFFER", "INTERN", "SUPPORT_TICKET"].includes(value);
}

/** Restaurer un élément de la corbeille (Super-Admin + Modérateur). */
export async function restoreTrashItemAction(entityType: string, entityId: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  if (!isTrashEntityType(entityType)) return { success: false, message: "Type d'élément inconnu." };

  const item = await labeledRestore(entityType, entityId);
  if (!item) return { success: false, message: "Élément introuvable ou déjà actif." };

  await logAdminAudit(admin, "TRASH_RESTORED", `${TRASH_ENTITY_LABELS[entityType]} ${item.label}`, "Élément restauré depuis la corbeille : il redevient actif sur le portail StageTrack.");
  revalidatePath("/", "layout");
  return { success: true, message: `${TRASH_ENTITY_LABELS[entityType]} « ${item.label} » restauré — de nouveau actif sur le portail.` };
}

/** Récupère le libellé AVANT restauration (l'élément doit être soft-deleted). */
async function labeledRestore(entityType: TrashEntityType, entityId: string): Promise<{ label: string } | null> {
  let label: string | null = null;
  if (entityType === "USER") {
    const u = await db.user.findUnique({ where: { id: entityId } });
    if (!u?.deletedAt) return null;
    label = `${u.fullName} (${u.email})`;
  } else if (entityType === "COMPANY") {
    const c = await db.company.findUnique({ where: { id: entityId } });
    if (!c?.deletedAt) return null;
    label = c.name;
  } else if (entityType === "UNIVERSITY") {
    const u = await db.universityProfile.findUnique({ where: { id: entityId } });
    if (!u?.deletedAt) return null;
    label = `${u.name} (${u.acronym})`;
  } else if (entityType === "OFFER") {
    const o = await db.offer.findUnique({ where: { id: entityId }, include: { company: true } });
    if (!o?.deletedAt) return null;
    label = `« ${o.title} » — ${o.company.name}`;
  } else if (entityType === "INTERN") {
    const i = await db.intern.findUnique({ where: { id: entityId } });
    if (!i?.deletedAt) return null;
    label = `${i.name} — ${i.position}`;
  } else {
    const t = await db.supportTicket.findUnique({ where: { id: entityId } });
    if (!t?.deletedAt) return null;
    label = `« ${t.subject} » — ${t.senderName}`;
  }
  await restoreSoftDeletedEntity(entityType, entityId);
  return { label };
}

/** Suppression définitive en base (Super-Admin uniquement, confirmation « SUPPRIMER » exigée). */
export async function hardDeleteTrashItemAction(entityType: string, entityId: string, confirmation: string): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  if (!isTrashEntityType(entityType)) return { success: false, message: "Type d'élément inconnu." };
  if (confirmation.trim() !== "SUPPRIMER") {
    return { success: false, message: "Confirmation invalide : tapez SUPPRIMER en majuscules pour valider." };
  }

  const label = await labelOfTrashedEntity(entityType, entityId);
  await hardDeleteEntity(entityType, entityId);
  await logAdminAudit(admin, "TRASH_HARD_DELETED", `${TRASH_ENTITY_LABELS[entityType]} ${label ?? entityId}`, "Suppression définitive en base depuis la corbeille (action irréversible).");
  revalidatePath("/", "layout");
  return { success: true, message: `${TRASH_ENTITY_LABELS[entityType]} « ${label ?? entityId} » supprimé définitivement de la base.` };
}

async function labelOfTrashedEntity(entityType: TrashEntityType, entityId: string): Promise<string | null> {
  if (entityType === "USER") return (await db.user.findUnique({ where: { id: entityId } }))?.fullName ?? null;
  if (entityType === "COMPANY") return (await db.company.findUnique({ where: { id: entityId } }))?.name ?? null;
  if (entityType === "UNIVERSITY") return (await db.universityProfile.findUnique({ where: { id: entityId } }))?.acronym ?? null;
  if (entityType === "OFFER") return (await db.offer.findUnique({ where: { id: entityId } }))?.title ?? null;
  if (entityType === "INTERN") return (await db.intern.findUnique({ where: { id: entityId } }))?.name ?? null;
  return (await db.supportTicket.findUnique({ where: { id: entityId } }))?.subject ?? null;
}

/**
 * Marche arrière : réapplique l'état exact archivé dans le snapshot
 * (Super-Admin + Modérateur), marque restoredAt et journalise.
 */
export async function rollbackSnapshotAction(snapshotId: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  try {
    const { label, entityType } = await rollbackSnapshot(snapshotId, admin.fullName);
    await logAdminAudit(admin, "SNAPSHOT_ROLLED_BACK", `${entityType} ${label}`, "Marche arrière exécutée : l'entité a été ramenée à l'état exact archivé dans le snapshot.");
    revalidatePath("/", "layout");
    return { success: true, message: `Marche arrière réussie : ${entityType} « ${label} » restauré à son état antérieur.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Échec de la marche arrière.";
    return { success: false, message };
  }
}
