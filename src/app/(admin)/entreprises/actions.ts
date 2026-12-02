"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights, requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { createSnapshot, softDeleteEntity } from "@/lib/trash-service";
import { detectSuspiciousContent } from "@/lib/admin/constants";
import type { ActionResult } from "@/lib/admin/constants";

/** Certifier / retirer la certification d'une entreprise (isVerified). */
export async function setCompanyVerificationAction(companyId: string, verified: boolean): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (!company) return { success: false, message: "Entreprise introuvable." };

  await db.company.update({ where: { id: companyId }, data: { isVerified: verified } });
  await logAdminAudit(
    admin,
    verified ? "COMPANY_CERTIFIED" : "COMPANY_UNCERTIFIED",
    `Entreprise ${company.name}`,
    verified
      ? "Certification officielle accordée après vérification des documents légaux (IFU / RCCM)."
      : "Certification retirée : l'entreprise n'apparaît plus comme partenaire certifié.",
  );
  revalidatePath("/", "layout");
  return {
    success: true,
    message: verified
      ? `${company.name} est désormais certifiée partenaire StageTrack.`
      : `La certification de ${company.name} a été retirée.`,
  };
}

/** Suspendre tous les comptes utilisateurs rattachés à une entreprise. */
export async function suspendCompanyUsersAction(companyId: string, motif: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const cleanMotif = motif.trim();
  if (cleanMotif.length < 10) {
    return { success: false, message: "Le motif de suspension doit comporter au moins 10 caractères." };
  }
  const company = await db.company.findUnique({ where: { id: companyId }, include: { team: { where: { userId: { not: null } } } } });
  if (!company) return { success: false, message: "Entreprise introuvable." };

  const userIds = company.team.map((member) => member.userId).filter((id): id is string => id !== null);
  await db.user.updateMany({ where: { id: { in: userIds } }, data: { isSuspended: true, suspendedReason: cleanMotif } });
  await logAdminAudit(admin, "COMPANY_ACCOUNTS_SUSPENDED", `Entreprise ${company.name}`, `${userIds.length} compte(s) suspendu(s). Motif : ${cleanMotif}`);
  revalidatePath("/", "layout");
  return { success: true, message: `${userIds.length} compte(s) de ${company.name} suspendu(s).` };
}

/** Mettre en quarantaine (isFlagged) ou réhabiliter une offre. */
export async function setOfferFlagAction(offerId: string, flagged: boolean, reason: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { company: true } });
  if (!offer) return { success: false, message: "Offre introuvable." };

  const cleanReason = flagged ? reason.trim() || "Quarantaine décidée par la modération après revue manuelle." : null;
  const previous = { ...offer };
  await db.offer.update({ where: { id: offerId }, data: { isFlagged: flagged, flagReason: cleanReason } });
  await createSnapshot({
    entityType: "OFFER",
    entityId: offer.id,
    entityLabel: `Offre « ${offer.title} » — ${offer.company.name}`,
    actionType: "MODERATE_OFFER",
    previousData: previous,
    actor: admin,
  });

  const autoDetection = detectSuspiciousContent([offer.title, offer.description, offer.missions]);
  await logAdminAudit(
    admin,
    flagged ? "OFFER_QUARANTINED" : "OFFER_REHABILITATED",
    `Offre « ${offer.title} » — ${offer.company.name}`,
    flagged
      ? `Mise en quarantaine. Motif : ${cleanReason}${autoDetection.length > 0 ? ` Détection automatique : ${autoDetection.join(" ; ")}` : ""}`
      : "Quarantaine levée : l'offre redevient visible des étudiants.",
  );
  revalidatePath("/", "layout");
  return {
    success: true,
    message: flagged ? "Offre mise en quarantaine — plus visible sur le portail." : "Offre réhabilitée et de nouveau publiée.",
  };
}

/** Mise à la corbeille d'une offre frauduleuse (Super-Admin uniquement) :
 * snapshot de l'état complet, soft delete (deletedAt) et journal d'audit —
 * restaurable depuis la page Corbeille & Historique. */
export async function deleteOfferAction(offerId: string): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { company: true } });
  if (!offer) return { success: false, message: "Offre introuvable." };
  if (offer.deletedAt) return { success: false, message: "Cette offre est déjà dans la corbeille." };

  await createSnapshot({
    entityType: "OFFER",
    entityId: offer.id,
    entityLabel: `Offre « ${offer.title} » — ${offer.company.name}`,
    actionType: "SOFT_DELETE",
    previousData: { ...offer, company: offer.company },
    actor: admin,
  });
  await softDeleteEntity("OFFER", offerId, admin.fullName, "Suppression d'une offre frauduleuse (corbeille de la supervision).");
  await logAdminAudit(admin, "OFFER_SOFT_DELETED", `Offre « ${offer.title} » — ${offer.company.name}`, "Offre mise à la corbeille (retirée du portail, restaurable). Motif consigné dans la corbeille.");
  revalidatePath("/", "layout");
  return { success: true, message: "Offre déplacée vers la corbeille — plus visible sur le portail, restaurable depuis Corbeille & Historique." };
}
