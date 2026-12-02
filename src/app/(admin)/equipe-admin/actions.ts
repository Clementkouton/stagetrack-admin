"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { hashPassword } from "@/lib/admin/password";
import type { AdminRole } from "@prisma/client";
import type { ActionResult } from "@/lib/admin/constants";

/** Création d'un compte administrateur (SUPER_ADMIN uniquement). */
export async function createAdminAction(
  fullName: string,
  email: string,
  password: string,
  role: AdminRole,
): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  const cleanName = fullName.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 3) return { success: false, message: "Le nom complet est requis (min. 3 caractères)." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { success: false, message: "Adresse e-mail invalide." };
  if (password.length < 10) return { success: false, message: "Le mot de passe doit comporter au moins 10 caractères." };
  if (!["SUPER_ADMIN", "MODERATOR", "AUDITOR"].includes(role)) return { success: false, message: "Rôle invalide." };

  const existing = await db.superAdmin.findUnique({ where: { email: cleanEmail } });
  if (existing) return { success: false, message: "Un compte administrateur existe déjà avec cet e-mail." };

  const created = await db.superAdmin.create({
    data: { fullName: cleanName, email: cleanEmail, passwordHash: hashPassword(password), role, isActive: true },
  });
  await logAdminAudit(admin, "ADMIN_CREATED", `Compte admin ${created.email} (${role})`, `Nouveau compte créé pour ${created.fullName} avec le rôle ${role}.`);
  revalidatePath("/", "layout");
  return { success: true, message: `Compte de ${created.fullName} créé avec le rôle ${role}.` };
}

/** Activation / désactivation d'un compte administrateur (SUPER_ADMIN uniquement). */
export async function toggleAdminActiveAction(adminId: string, isActive: boolean): Promise<ActionResult> {
  const admin = await requireSuperAdmin();
  if (adminId === admin.adminId && !isActive) {
    return { success: false, message: "Vous ne pouvez pas désactiver votre propre compte." };
  }
  const target = await db.superAdmin.findUnique({ where: { id: adminId } });
  if (!target) return { success: false, message: "Compte administrateur introuvable." };

  const superAdminCount = await db.superAdmin.count({ where: { role: "SUPER_ADMIN", isActive: true } });
  if (target.role === "SUPER_ADMIN" && target.isActive && !isActive && superAdminCount <= 1) {
    return { success: false, message: "Impossible : au moins un Super-Admin actif doit exister." };
  }

  await db.superAdmin.update({ where: { id: adminId }, data: { isActive } });
  await logAdminAudit(admin, isActive ? "ADMIN_ACTIVATED" : "ADMIN_DEACTIVATED", `Compte admin ${target.email}`, `${target.fullName} ${isActive ? "réactivé" : "désactivé"}.`);
  revalidatePath("/", "layout");
  return { success: true, message: `Compte de ${target.fullName} ${isActive ? "activé" : "désactivé"}.` };
}
