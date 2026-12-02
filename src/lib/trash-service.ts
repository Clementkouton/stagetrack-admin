import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import type { AdminSession } from "@/lib/admin/session";

/**
 * Corbeille & Historique — service central de la supervision StageTrack.
 * ---------------------------------------------------------------------------
 * Toute action destructrice de la console admin suit le même rituel :
 *   1. createSnapshot()  → archive l'état complet AVANT l'action (DataSnapshot) ;
 *   2. soft delete       → deletedAt / deletedBy / deleteReason sur l'entité ;
 *   3. logAdminAudit()   → traçabilité immuable (appelé par l'action appelante).
 *
 * La restauration (« Restaurer » de la corbeille) efface les trois champs
 * soft-delete ; la « marche arrière » (onglet Historique) réapplique le
 * previousData exact du snapshot puis marque restoredAt / restoredBy.
 */

export type SnapshotActionType = "SOFT_DELETE" | "SUSPEND" | "REVOKE_DOC" | "UPDATE_CONFIG" | "MODERATE_OFFER";

export type TrashEntityType = "USER" | "COMPANY" | "UNIVERSITY" | "OFFER" | "INTERN" | "SUPPORT_TICKET";

export const TRASH_ENTITY_LABELS: Record<TrashEntityType, string> = {
  USER: "Utilisateur",
  COMPANY: "Entreprise",
  UNIVERSITY: "Université",
  OFFER: "Offre de stage",
  INTERN: "Stage",
  SUPPORT_TICKET: "Ticket support",
};

/** Archive l'état précédent d'une entité avant une action destructrice. */
export async function createSnapshot(params: {
  entityType: string;
  entityId: string;
  entityLabel: string;
  actionType: SnapshotActionType;
  previousData: unknown;
  actor: AdminSession;
}): Promise<void> {
  await db.dataSnapshot.create({
    data: {
      entityType: params.entityType,
      entityId: params.entityId,
      entityLabel: params.entityLabel,
      actionType: params.actionType,
      previousData: params.previousData as Prisma.InputJsonValue,
      actorName: params.actor.fullName,
      actorRole: params.actor.role,
    },
  });
}

/** Champs techniques à retirer avant de réappliquer un snapshot en base. */
function stripMeta(record: Record<string, unknown>): Record<string, unknown> {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = record;
  return rest;
}

/** Soft delete générique : marque l'entité comme mise à la corbeille. */
export async function softDeleteEntity(
  entityType: TrashEntityType,
  entityId: string,
  deletedBy: string,
  reason: string,
): Promise<void> {
  const data = { deletedAt: new Date(), deletedBy, deleteReason: reason };
  switch (entityType) {
    case "USER":
      await db.user.update({ where: { id: entityId }, data });
      break;
    case "COMPANY":
      await db.company.update({ where: { id: entityId }, data });
      break;
    case "UNIVERSITY":
      await db.universityProfile.update({ where: { id: entityId }, data });
      break;
    case "OFFER":
      await db.offer.update({ where: { id: entityId }, data });
      break;
    case "INTERN":
      await db.intern.update({ where: { id: entityId }, data });
      break;
    case "SUPPORT_TICKET":
      await db.supportTicket.update({ where: { id: entityId }, data });
      break;
  }
}

/** Restauration corbeille : l'entité redevient active sur le portail. */
export async function restoreSoftDeletedEntity(entityType: TrashEntityType, entityId: string): Promise<void> {
  const data = { deletedAt: null, deletedBy: null, deleteReason: null };
  switch (entityType) {
    case "USER":
      await db.user.update({ where: { id: entityId }, data: { ...data, isSuspended: false, suspendedReason: null } });
      break;
    case "COMPANY":
      await db.company.update({ where: { id: entityId }, data });
      break;
    case "UNIVERSITY":
      await db.universityProfile.update({ where: { id: entityId }, data });
      break;
    case "OFFER":
      await db.offer.update({ where: { id: entityId }, data });
      break;
    case "INTERN":
      await db.intern.update({ where: { id: entityId }, data });
      break;
    case "SUPPORT_TICKET":
      await db.supportTicket.update({ where: { id: entityId }, data });
      break;
  }
}

/** Suppression définitive en base (réservée au Super-Admin, corbeille). */
export async function hardDeleteEntity(entityType: TrashEntityType, entityId: string): Promise<void> {
  switch (entityType) {
    case "USER":
      await db.user.delete({ where: { id: entityId } });
      break;
    case "COMPANY":
      await db.company.delete({ where: { id: entityId } });
      break;
    case "UNIVERSITY":
      await db.universityProfile.delete({ where: { id: entityId } });
      break;
    case "OFFER":
      await db.offer.delete({ where: { id: entityId } });
      break;
    case "INTERN":
      await db.intern.delete({ where: { id: entityId } });
      break;
    case "SUPPORT_TICKET":
      await db.supportTicket.delete({ where: { id: entityId } });
      break;
  }
}

/**
 * Marche arrière : réapplique le previousData exact du snapshot sur
 * l'entité cible puis marque le snapshot restauré.
 */
export async function rollbackSnapshot(snapshotId: string, restoredBy: string): Promise<{ label: string; entityType: string }> {
  const snapshot = await db.dataSnapshot.findUnique({ where: { id: snapshotId } });
  if (!snapshot) throw new Error("Snapshot introuvable.");
  if (snapshot.restoredAt) throw new Error("Ce snapshot a déjà été restauré.");

  const raw = snapshot.previousData as Record<string, unknown> | null;
  if (!raw || typeof raw !== "object") throw new Error("Données antérieures illisibles.");
  const previous = stripMeta(raw);
  const id = typeof raw.id === "string" ? raw.id : snapshot.entityId;

  switch (snapshot.entityType) {
    case "USER":
      await db.user.update({ where: { id }, data: previous as Prisma.UserUpdateInput });
      break;
    case "COMPANY":
      await db.company.update({ where: { id }, data: previous as Prisma.CompanyUpdateInput });
      break;
    case "UNIVERSITY":
      await db.universityProfile.update({ where: { id }, data: previous as Prisma.UniversityProfileUpdateInput });
      break;
    case "OFFER":
      await db.offer.update({ where: { id }, data: previous as Prisma.OfferUpdateInput });
      break;
    case "INTERN":
      await db.intern.update({ where: { id }, data: previous as Prisma.InternUpdateInput });
      break;
    case "SUPPORT_TICKET":
      await db.supportTicket.update({ where: { id }, data: previous as Prisma.SupportTicketUpdateInput });
      break;
    case "CONVENTION":
      await db.convention.update({ where: { id }, data: previous as Prisma.ConventionUpdateInput });
      break;
    case "ATTESTATION":
      await db.attestation.update({ where: { id }, data: previous as Prisma.AttestationUpdateInput });
      break;
    case "SYSTEM_CONFIG":
      await db.systemConfig.update({ where: { id }, data: previous as Prisma.SystemConfigUpdateInput });
      break;
    default:
      throw new Error(`Type d'entité non restaurable : ${snapshot.entityType}`);
  }

  await db.dataSnapshot.update({
    where: { id: snapshotId },
    data: { restoredAt: new Date(), restoredBy },
  });
  return { label: snapshot.entityLabel, entityType: snapshot.entityType };
}

/** Compteurs de corbeille (badge de la sidebar + en-tête de la page). */
export async function countTrashItems(): Promise<number> {
  const [users, companies, universities, offers, interns, tickets] = await Promise.all([
    db.user.count({ where: { deletedAt: { not: null } } }),
    db.company.count({ where: { deletedAt: { not: null } } }),
    db.universityProfile.count({ where: { deletedAt: { not: null } } }),
    db.offer.count({ where: { deletedAt: { not: null } } }),
    db.intern.count({ where: { deletedAt: { not: null } } }),
    db.supportTicket.count({ where: { deletedAt: { not: null } } }),
  ]);
  return users + companies + universities + offers + interns + tickets;
}
