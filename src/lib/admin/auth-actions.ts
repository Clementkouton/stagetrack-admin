"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE_SECONDS, signAdminSession } from "@/lib/admin/session";
import { verifyPassword } from "@/lib/admin/password";
import { clearAttempts, getRateLimitState, recordFailedAttempt } from "@/lib/admin/rate-limit";
import { logAdminAudit } from "@/lib/admin/audit";
import type { ActionResult } from "@/lib/admin/constants";

/**
 * Connexion réservée exclusivement aux comptes SuperAdmin actifs
 * (isActive: true), avec protection anti-brute-force (5 essais / 15 min)
 * et cookie HTTP-only dédié "stagetrack_admin_session".
 */
export async function loginAdminAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { success: false, message: "Veuillez renseigner votre e-mail et votre mot de passe." };
  }

  const limit = getRateLimitState(email);
  if (limit.locked) {
    const minutes = Math.max(Math.ceil(limit.retryAfterSeconds / 60), 1);
    return {
      success: false,
      message: `Trop de tentatives échouées. Accès temporairement verrouillé — réessayez dans environ ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    };
  }

  const admin = await db.superAdmin.findUnique({ where: { email } });

  // Vérification d'identité : le message d'erreur ne précise jamais
  // si l'e-mail ou le mot de passe est en cause (bonne pratique).
  if (!admin || !admin.isActive || !verifyPassword(password, admin.passwordHash)) {
    const next = recordFailedAttempt(email);
    if (admin?.isActive === false) {
      return { success: false, message: "Ce compte administrateur a été désactivé. Contactez le Super-Admin." };
    }
    return {
      success: false,
      message: next.locked
        ? `Trop de tentatives échouées. Accès temporairement verrouillé — réessayez dans environ ${Math.ceil(next.retryAfterSeconds / 60)} minute(s).`
        : `Identifiants invalides. ${next.remainingAttempts} tentative${next.remainingAttempts > 1 ? "s" : ""} restante${next.remainingAttempts > 1 ? "s" : ""} avant verrouillage temporaire.`,
    };
  }

  clearAttempts(email);
  const session = {
    adminId: admin.id,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role,
  };
  const token = await signAdminSession(session);
  await db.superAdmin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  await logAdminAudit(session, "ADMIN_LOGIN", `Compte ${admin.email}`, `Connexion réussie au centre de supervision (rôle ${admin.role}).`);

  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return { success: true, message: "Connexion réussie." };
}

export async function logoutAdminAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (token) {
    const { verifyAdminSessionToken } = await import("@/lib/admin/session");
    const session = await verifyAdminSessionToken(token);
    if (session) {
      await logAdminAudit(session, "ADMIN_LOGOUT", `Compte ${session.email}`, "Déconnexion du centre de supervision.");
    }
  }
  store.delete(ADMIN_SESSION_COOKIE);
  redirect("/login");
}
