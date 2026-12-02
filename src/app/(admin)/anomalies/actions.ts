"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireModerationRights } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { sendAdminMail } from "@/lib/admin/mail";
import { formatDateTime } from "@/lib/admin/format";
import type { ActionResult } from "@/lib/admin/constants";

/** Arbitrage d'un incident de stage : décision écrite + notification Gmail aux parties. */
export async function resolveIncidentAction(incidentId: string, decision: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const cleanDecision = decision.trim();
  if (cleanDecision.length < 15) {
    return { success: false, message: "La décision d'arbitrage doit être détaillée (min. 15 caractères)." };
  }

  const incident = await db.internshipIncident.findUnique({
    where: { id: incidentId },
    include: {
      internship: {
        include: {
          company: { include: { team: { where: { role: "ADMIN_RH" }, take: 1 } } },
          universityRef: { include: { user: true } },
        },
      },
    },
  });
  if (!incident) return { success: false, message: "Incident introuvable." };
  if (incident.resolved) return { success: false, message: "Cet incident est déjà traité." };

  await db.internshipIncident.update({
    where: { id: incidentId },
    data: { resolved: true, universityResolution: cleanDecision },
  });

  const companyEmail = incident.internship.company.team[0]?.email ?? null;
  const universityEmail = incident.internship.universityRef?.user.email ?? null;
  const subject = `Arbitrage StageTrack — incident sur le stage de ${incident.internship.name}`;
  const html = `<p>Bonjour,</p>
  <p>Le centre de supervision StageTrack a arbitré l'incident signalé par <strong>${incident.reportedByName}</strong> concernant le stage de <strong>${incident.internship.name}</strong> (${incident.internship.position}) chez <strong>${incident.internship.company.name}</strong>.</p>
  <p style="background:#F8FAFC;border-left:3px solid #0852dd;padding:12px 14px"><strong>Décision d'arbitrage :</strong><br/>${cleanDecision}</p>
  <p>Les parties concernées sont invitées à appliquer cette décision et à documenter les suites dans la plateforme.</p>
  <p style="color:#64748b">Arbitrage rendu le ${formatDateTime(new Date())} par ${admin.fullName} — Centre de Supervision &amp; Gouvernance.</p>`;

  const mailTargets = [companyEmail, universityEmail].filter((email): email is string => email !== null);
  let mailStatus = "Aucun destinataire e-mail trouvé pour la notification.";
  if (mailTargets.length > 0) {
    const results = await Promise.all(mailTargets.map((to) => sendAdminMail({ to, subject, html })));
    const simulated = results.every((r) => r.simulated);
    const allSent = results.every((r) => r.sent);
    mailStatus = simulated
      ? "Notifications simulées (SMTP Gmail non configuré) — décision enregistrée."
      : allSent
        ? `Notifications envoyées à ${mailTargets.length} partie(s) via Gmail.`
        : "Certaines notifications n'ont pas pu être envoyées (vérifiez le SMTP).";
  }

  await logAdminAudit(admin, "INCIDENT_RESOLVED", `Incident #${incident.id} — ${incident.internship.name} (${incident.internship.company.name})`, `Décision : ${cleanDecision} ${mailStatus}`);
  revalidatePath("/", "layout");
  return { success: true, message: `Incident traité. ${mailStatus}` };
}

/** Relance Gmail ciblée selon le type d'anomalie détectée. */
export async function sendAnomalyReminderAction(kind: "CONVENTION_PENDING" | "PROFILE_INCOMPLETE" | "TUTOR_MISSING" | "CONVENTION_MISSING", targetId: string): Promise<ActionResult> {
  const admin = await requireModerationRights();

  if (kind === "CONVENTION_PENDING") {
    const convention = await db.convention.findUnique({ where: { id: targetId }, include: { company: { include: { team: { where: { role: "ADMIN_RH" }, take: 1 } } } } });
    if (!convention) return { success: false, message: "Convention introuvable." };
    const to = convention.company.team[0]?.email;
    if (!to) return { success: false, message: "Aucun e-mail Admin RH trouvé pour cette entreprise." };
    const result = await sendAdminMail({
      to,
      subject: `Relance — convention ${convention.reference} en attente de signature`,
      html: `<p>Bonjour,</p><p>La convention <strong>${convention.reference}</strong> (${convention.studentName} — ${convention.university}) est en attente de votre signature depuis plus de 15 jours.</p><p>Merci de finaliser la signature sur le portail StageTrack afin de permettre le démarrage officiel du stage.</p>`,
    });
    await logAdminAudit(admin, "ANOMALY_REMINDER_SENT", `Convention ${convention.reference}`, `Relance envoyée à ${to}. ${result.simulated ? "(simulé)" : result.sent ? "(envoyé)" : "(échec)"}`);
    revalidatePath("/", "layout");
  return { success: true, message: result.simulated ? "Relance simulée (SMTP non configuré)." : "Relance envoyée à l'Admin RH." };
  }

  if (kind === "PROFILE_INCOMPLETE") {
    const user = await db.user.findUnique({ where: { id: targetId } });
    if (!user) return { success: false, message: "Utilisateur introuvable." };
    const result = await sendAdminMail({
      to: user.email,
      subject: "Terminez la configuration de votre profil StageTrack",
      html: `<p>Bonjour ${user.fullName},</p><p>Votre compte est créé mais votre profil est incomplet depuis plusieurs jours. Complétez votre profil (${user.role === "STUDENT" ? "matricule, université, CV" : "informations de structure"}) pour débloquer toutes les fonctionnalités du portail.</p>`,
    });
    await logAdminAudit(admin, "ANOMALY_REMINDER_SENT", `Profil incomplet — ${user.fullName}`, `Relance envoyée à ${user.email}. ${result.simulated ? "(simulé)" : result.sent ? "(envoyé)" : "(échec)"}`);
    revalidatePath("/", "layout");
  return { success: true, message: result.simulated ? "Relance simulée (SMTP non configuré)." : "Relance envoyée à l'utilisateur." };
  }

  // TUTOR_MISSING / CONVENTION_MISSING : relance à l'Admin RH de l'entreprise
  const intern = await db.intern.findUnique({ where: { id: targetId }, include: { company: { include: { team: { where: { role: "ADMIN_RH" }, take: 1 } } } } });
  if (!intern) return { success: false, message: "Stagiaire introuvable." };
  const to = intern.company.team[0]?.email;
  if (!to) return { success: false, message: "Aucun e-mail Admin RH trouvé pour cette entreprise." };
  const object = kind === "TUTOR_MISSING" ? "désignation du tuteur de stage" : "établissement de la convention de stage";
  const result = await sendAdminMail({
    to,
    subject: `Action requise — ${object} du stage de ${intern.name}`,
    html: `<p>Bonjour,</p><p>Le stage de <strong>${intern.name}</strong> (${intern.position}) chez ${intern.company.name} est actif sans ${object}.</p><p>Merci de régulariser la situation sur le portail StageTrack dans les meilleurs délais.</p>`,
  });
  await logAdminAudit(admin, "ANOMALY_REMINDER_SENT", `Stage sans tuteur/convention — ${intern.name}`, `Relance envoyée à ${to}. ${result.simulated ? "(simulé)" : result.sent ? "(envoyé)" : "(échec)"}`);
  revalidatePath("/", "layout");
  return { success: true, message: result.simulated ? "Relance simulée (SMTP non configuré)." : "Relance envoyée à l'Admin RH." };
}

/**
 * Réparation automatique : régénère le code de vérification QR manquant
 * d'une convention (invalidation automatique de l'ancien code).
 */
export async function repairConventionCodeAction(conventionId: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const convention = await db.convention.findUnique({ where: { id: conventionId } });
  if (!convention) return { success: false, message: "Convention introuvable." };

  const newCode = `STK-${randomUUID().slice(0, 8).toUpperCase()}`;
  await db.convention.update({ where: { id: conventionId }, data: { verificationCode: newCode } });
  await logAdminAudit(admin, "CONVENTION_CODE_REGENERATED", `Convention ${convention.reference}`, `Nouveau code de vérification QR : ${newCode} (l'ancien code est invalidé sur /verifier/[code]).`);
  revalidatePath("/", "layout");
  return { success: true, message: `Code QR régénéré : ${newCode}. L'ancien code est invalide.` };
}
