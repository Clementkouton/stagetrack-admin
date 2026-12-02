"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { sendAdminMail } from "@/lib/admin/mail";
import { formatDateTime } from "@/lib/admin/format";
import { TICKET_STATUS_LABELS } from "@/lib/admin/constants";
import type { ActionResult } from "@/lib/admin/constants";

/** Réponse directe au demandeur d'un ticket : e-mail Gmail + traçabilité. */
export async function replyTicketAction(ticketId: string, reply: string, markResolved: boolean): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const cleanReply = reply.trim();
  if (cleanReply.length < 10) {
    return { success: false, message: "La réponse doit comporter au moins 10 caractères." };
  }
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) return { success: false, message: "Ticket introuvable." };

  const result = await sendAdminMail({
    to: ticket.senderEmail,
    subject: `Réponse StageTrack — ${ticket.subject}`,
    html: `<p>Bonjour ${ticket.senderName},</p>
    <p>Votre demande « <strong>${ticket.subject}</strong> » déposée le ${formatDateTime(ticket.createdAt)} a été traitée par notre équipe support.</p>
    <div style="background:#F8FAFC;border-left:3px solid #0852dd;padding:12px 14px">${cleanReply.replace(/\n/g, "<br/>")}</div>
    <p style="color:#64748b">Réponse envoyée le ${formatDateTime(new Date())} par ${admin.fullName} — Centre de Supervision StageTrack.</p>`,
    text: cleanReply,
  });

  await db.supportTicket.update({
    where: { id: ticketId },
    data: {
      adminReply: cleanReply,
      repliedAt: new Date(),
      status: markResolved ? "RESOLVED" : ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status,
    },
  });

  await logAdminAudit(
    admin,
    "TICKET_REPLIED",
    `Ticket « ${ticket.subject} » — ${ticket.senderName}`,
    `Réponse envoyée à ${ticket.senderEmail}. ${result.simulated ? "(e-mail simulé — SMTP non configuré)" : result.sent ? "(e-mail envoyé via Gmail)" : `(échec SMTP : ${result.error ?? "inconnu"})`} Statut : ${markResolved ? "Résolu" : "En traitement"}.`,
  );

  revalidatePath("/", "layout");
  return {
    success: true,
    message: result.simulated
      ? "Réponse enregistrée (e-mail simulé — SMTP Gmail non configuré dans cet environnement)."
      : result.sent
        ? "Réponse enregistrée et envoyée par e-mail au demandeur."
        : `Réponse enregistrée, mais l'e-mail n'a pas pu partir : ${result.error ?? "erreur SMTP"}.`,
  };
}

/** Changement de statut simple d'un ticket (sans réponse écrite). */
export async function setTicketStatusAction(ticketId: string, status: "OPEN" | "IN_PROGRESS" | "RESOLVED"): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) return { success: false, message: "Ticket introuvable." };

  await db.supportTicket.update({ where: { id: ticketId }, data: { status } });
  await logAdminAudit(admin, "TICKET_STATUS_CHANGED", `Ticket « ${ticket.subject} »`, `Statut changé : ${TICKET_STATUS_LABELS[ticket.status] ?? ticket.status} → ${TICKET_STATUS_LABELS[status]}.`);
  revalidatePath("/", "layout");
  return { success: true, message: `Ticket marqué « ${TICKET_STATUS_LABELS[status]} ».` };
}
