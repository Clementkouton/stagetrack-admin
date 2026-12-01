"use server";

import { db } from "@/lib/db";
import { requireModerationRights, requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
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
  return { success: true, message: `${userIds.length} compte(s) de ${company.name} suspendu(s).` };
}

/** Mettre en quarantaine (isFlagged) ou réhabiliter une offre. */
export async function setOfferFlagAction(offerId: string, flagged: boolean, reason: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { company: true } });
  if (!offer) return { success: false, message: "Offre introuvable." };

  const cleanReason = flagged ? reason.trim() || "Quarantaine décidée par la modération après revue manuelle." : null;
  await db.offer.update({ where: { id: offerId }, data: { isFlagged: flagged, flagReason: cleanReason } });

  const autoDetection = detectSuspiciousContent([offer.title, offer.description, offer.missions]);
  await logAdminAudit(
    admin,
    flagged ? "OFFER_QUARANTINED" : "OFFER_REHABILITATED",
    `Offre « ${offer.title} » — ${offer.company.name}`,
    flagged
      ? `Mise en quarantaine. Motif : ${cleanReason}${autoDetection.length > 0 ? ` Détection automatique : ${autoDetection.join(" ; ")}` : ""}`
      : "Quarantaine levée : l'offre redevient visible des étudiants.",
  );
  return {
    success: true,
    message: flagged ? "Offre mise en quarantaine — plus visible sur le portail." : "Offre réhabilitée et de nouveau publiée.",
  };
}

/** Suppression définitive d'une offre frauduleuse (Super-Admin uniquement). */
export async function deleteOfferAction(offerId: string): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { company: true } });
  if (!offer) return { success: false, message: "Offre introuvable." };

  await db.offer.delete({ where: { id: offerId } });
  await logAdminAudit(admin, "OFFER_DELETED", `Offre « ${offer.title} » — ${offer.company.name}`, "Suppression définitive d'une offre frauduleuse (candidatures liées déréférencées).");
  return { success: true, message: "Offre supprimée définitivement de la plateforme." };
}
