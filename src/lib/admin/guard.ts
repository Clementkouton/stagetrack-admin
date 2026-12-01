import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken, type AdminSession } from "@/lib/admin/session";
import { canWrite, isSuperAdmin, PERMISSION_ERROR, SUPER_ADMIN_ONLY_ERROR } from "@/lib/admin/constants";
import type { AdminRole } from "@prisma/client";

/**
 * Garde d'accès côté Server Components / Server Actions.
 * Le proxy (src/proxy.ts) valide le JWT en périphérie ; ici on
 * relit le cookie pour disposer de la session typée côté app.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyAdminSessionToken(token);
}

/** Exige une session valide, sinon redirection vers /login. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  return session;
}

/** Exige un rôle précis (Server Actions). Lève une erreur lisible sinon. */
export async function requireRole(roles: AdminRole[]): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!roles.includes(session.role)) {
    throw new Error(PERMISSION_ERROR);
  }
  return session;
}

/** Écriture modération (certifications, quarantaine, incidents…) : Super-Admin + Modérateur. */
export async function requireModerationRights(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!canWrite(session.role)) {
    throw new Error(PERMISSION_ERROR);
  }
  return session;
}

/** Actions système sensibles : Super-Admin uniquement. */
export async function requireSuperAdmin(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.role)) {
    throw new Error(SUPER_ADMIN_ONLY_ERROR);
  }
  return session;
}
