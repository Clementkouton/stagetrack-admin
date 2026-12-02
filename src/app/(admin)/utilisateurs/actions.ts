"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { createSnapshot } from "@/lib/trash-service";
import { hashPassword, generateTemporaryPassword } from "@/lib/admin/password";
import { sendAdminMail } from "@/lib/admin/mail";
import { formatDateTime } from "@/lib/admin/format";
import type { ActionResult } from "@/lib/admin/constants";

/** Suspendre un compte utilisateur (isSuspended + motif consigné). */
export async function suspendUserAction(userId: string, motif: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const cleanMotif = motif.trim();
  if (cleanMotif.length < 10) {
    return { success: false, message: "Le motif de suspension doit comporter au moins 10 caractères." };
  }
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, message: "Utilisateur introuvable." };

  await createSnapshot({
    entityType: "USER",
    entityId: user.id,
    entityLabel: `Utilisateur ${user.fullName} (${user.email})`,
    actionType: "SUSPEND",
    previousData: { ...user },
    actor: admin,
  });
  await db.user.update({ where: { id: userId }, data: { isSuspended: true, suspendedReason: cleanMotif } });
  await logAdminAudit(admin, "USER_SUSPENDED", `Utilisateur ${user.fullName} (${user.email})`, `Motif : ${cleanMotif}`);
  revalidatePath("/", "layout");
  return { success: true, message: `Le compte de ${user.fullName} est suspendu. Il ne peut plus se connecter au portail.` };
}

/** Réactiver un compte utilisateur suspendu. */
export async function reactivateUserAction(userId: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, message: "Utilisateur introuvable." };

  await db.user.update({ where: { id: userId }, data: { isSuspended: false, suspendedReason: null } });
  await logAdminAudit(admin, "USER_REACTIVATED", `Utilisateur ${user.fullName} (${user.email})`, "Réactivation du compte après contrôle.");
  revalidatePath("/", "layout");
  return { success: true, message: `Le compte de ${user.fullName} est réactivé.` };
}

/**
 * Réinitialise le mot de passe d'un utilisateur : génère un mot de
 * passe temporaire, l'affiche dans une modale « Copier » et envoie
 * éventuellement le notification par e-mail Gmail.
 */
export async function resetUserPasswordAction(userId: string, sendByEmail: boolean): Promise<ActionResult<{ temporaryPassword: string; emailStatus: string }>> {
  const admin = await requireModerationRights();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, message: "Utilisateur introuvable." };

  const temporaryPassword = generateTemporaryPassword();
  await db.user.update({ where: { id: userId }, data: { passwordHash: hashPassword(temporaryPassword) } });
  await logAdminAudit(admin, "USER_PASSWORD_RESET", `Utilisateur ${user.fullName} (${user.email})`, `Mot de passe temporaire généré${sendByEmail ? " et envoyé par e-mail" : " (remise manuelle)"}.`);

  let emailStatus = "Mot de passe à transmettre manuellement (aucun e-mail envoyé).";
  if (sendByEmail) {
    const result = await sendAdminMail({
      to: user.email,
      subject: "Réinitialisation de votre mot de passe StageTrack",
      html: `<p>Bonjour ${user.fullName},</p>
      <p>Votre mot de passe a été réinitialisé par le centre de supervision StageTrack.</p>
      <p style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;font-size:15px">
        <strong>Mot de passe temporaire : </strong><code style="color:#0852dd;font-weight:bold">${temporaryPassword}</code>
      </p>
      <p>Pour des raisons de sécurité, changez-le dès votre prochaine connexion.</p>
      <p style="color:#64748b">Émis le ${formatDateTime(new Date())} par ${admin.fullName} (centre de supervision).</p>`,
      text: `Mot de passe temporaire : ${temporaryPassword} — changez-le dès la prochaine connexion.`,
    });
    emailStatus = result.simulated
      ? "E-mail simulé (SMTP Gmail non configuré dans cet environnement) — transmettez le mot de passe manuellement."
      : result.sent
        ? "E-mail envoyé avec succès via Gmail SMTP."
        : `Échec d'envoi : ${result.error ?? "erreur SMTP inconnue"}. Le mot de passe reste valable.`;
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    message: `Mot de passe temporaire généré pour ${user.fullName}.`,
    data: { temporaryPassword, emailStatus },
  };
}
