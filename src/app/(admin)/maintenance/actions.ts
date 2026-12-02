"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { createSnapshot } from "@/lib/trash-service";
import { sendAdminMail } from "@/lib/admin/mail";
import type { ActionResult } from "@/lib/admin/constants";

/** Interrupteur de la configuration système (SUPER_ADMIN uniquement). */
export async function updateSystemConfigAction(
  field: "maintenanceMode" | "globalBannerActive" | "aiEnabled" | "externalOffersEnabled",
  value: boolean,
): Promise<ActionResult<{ updatedAt: string }>> {
  const admin = await requireSuperAdmin();

  const labels: Record<string, string> = {
    maintenanceMode: "Mode Maintenance global",
    globalBannerActive: "Bannière d'annonce globale",
    aiEnabled: "Activation IA Groq",
    externalOffersEnabled: "Synchronisation des offres externes",
  };

  const before = await db.systemConfig.findUnique({ where: { id: "global" } });
  const config = await db.systemConfig.upsert({
    where: { id: "global" },
    update: { [field]: value },
    create: { id: "global", [field]: value },
  });
  if (before) {
    await createSnapshot({
      entityType: "SYSTEM_CONFIG",
      entityId: "global",
      entityLabel: `Configuration système — ${labels[field]}`,
      actionType: "UPDATE_CONFIG",
      previousData: { ...before },
      actor: admin,
    });
  }

  await logAdminAudit(admin, "CONFIG_UPDATED", labels[field], `Nouvelle valeur : ${value ? "ACTIVÉ" : "DÉSACTIVÉ"}.`);

  revalidatePath("/", "layout");
  return {
    success: true,
    message: `${labels[field]} ${value ? "activé" : "désactivé"}.`,
    data: { updatedAt: config.updatedAt.toISOString() },
  };
}

/** Message personnalisé du mode maintenance ou du bandeau global. */
export async function updateConfigTextAction(field: "maintenanceMessage" | "globalBannerText", text: string): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  const clean = text.trim();
  if (field === "globalBannerText" && clean.length === 0) {
    const before = await db.systemConfig.findUnique({ where: { id: "global" } });
    await db.systemConfig.update({ where: { id: "global" }, data: { globalBannerText: null } });
    if (before) {
      await createSnapshot({
        entityType: "SYSTEM_CONFIG",
        entityId: "global",
        entityLabel: "Configuration système — Texte de la bannière globale",
        actionType: "UPDATE_CONFIG",
        previousData: { ...before },
        actor: admin,
      });
    }
    await logAdminAudit(admin, "CONFIG_UPDATED", "Texte de la bannière globale", "Bannière réinitialisée (texte vide).");
    revalidatePath("/", "layout");
    return { success: true, message: "Texte de la bannière réinitialisé." };
  }
  if (clean.length < 10) {
    return { success: false, message: "Le message doit comporter au moins 10 caractères." };
  }
  const beforeText = await db.systemConfig.findUnique({ where: { id: "global" } });
  await db.systemConfig.update({ where: { id: "global" }, data: { [field]: clean } });
  const label = field === "maintenanceMessage" ? "Message de maintenance" : "Texte de la bannière globale";
  if (beforeText) {
    await createSnapshot({
      entityType: "SYSTEM_CONFIG",
      entityId: "global",
      entityLabel: `Configuration système — ${label}`,
      actionType: "UPDATE_CONFIG",
      previousData: { ...beforeText },
      actor: admin,
    });
  }
  await logAdminAudit(admin, "CONFIG_UPDATED", label, `Nouveau contenu : « ${clean} »`);
  revalidatePath("/", "layout");
  return { success: true, message: `${label} enregistré.` };
}

/**
 * Diffusion d'une notification in-app à tous les utilisateurs ciblés,
 * avec e-mail Gmail optionnel (SUPER_ADMIN uniquement).
 */
export async function broadcastAction(
  target: "ALL" | "STUDENTS" | "COMPANIES" | "UNIVERSITIES",
  title: string,
  message: string,
  sendEmail: boolean,
): Promise<ActionResult<{ notified: number }>> {
  const admin = await requireSuperAdmin();
  const cleanTitle = title.trim();
  const cleanMessage = message.trim();
  if (cleanTitle.length < 5 || cleanMessage.length < 10) {
    return { success: false, message: "Titre (min. 5) et message (min. 10 caractères) obligatoires." };
  }

  const where = target === "STUDENTS" ? { role: "STUDENT" as const } : target === "COMPANIES" ? { role: "COMPANY" as const } : target === "UNIVERSITIES" ? { role: "UNIVERSITY" as const } : {};
  const users = await db.user.findMany({
    where: { ...where, deletedAt: null, isSuspended: false },
    select: { id: true, email: true, fullName: true },
  });
  if (users.length === 0) {
    return { success: false, message: "Aucun utilisateur correspondant à la cible." };
  }

  const targetLabel =
    target === "ALL" ? "Tous les utilisateurs" : target === "STUDENTS" ? "Tous les Étudiants" : target === "COMPANIES" ? "Toutes les Entreprises" : "Toutes les Universités";

  await db.notification.createMany({
    data: users.map((user) => ({
      userId: user.id,
      type: "ANNONCE",
      title: cleanTitle,
      message: cleanMessage,
      link: null,
    })),
  });

  let emailStatus = "";
  if (sendEmail) {
    const results = await Promise.all(users.map((user) => sendAdminMail({ to: user.email, subject: cleanTitle, html: `<p>${cleanMessage.replace(/\n/g, "<br/>")}</p>` })));
    const simulated = results.every((r) => r.simulated);
    const sentCount = results.filter((r) => r.sent).length;
    emailStatus = simulated
      ? " E-mails simulés (SMTP Gmail non configuré)."
      : sentCount === users.length
        ? ` ${sentCount} e-mail(s) envoyé(s) via Gmail.`
        : ` ${sentCount}/${users.length} e-mail(s) envoyé(s) — voir les logs serveur pour les échecs.`;
  }

  await logAdminAudit(
    admin,
    "BROADCAST_SENT",
    targetLabel,
    `Notification « ${cleanTitle} » diffusée à ${users.length} utilisateur(s).${sendEmail ? emailStatus : " (sans e-mail)"}`,
  );

  revalidatePath("/", "layout");
  return {
    success: true,
    message: `Diffusion réussie : notification in-app créée pour ${users.length} utilisateur(s).${sendEmail ? emailStatus : ""}`,
    data: { notified: users.length },
  };
}
