import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { AdminRole } from "@prisma/client";

/**
 * Session administrateur — JWT HS256 stocké dans un cookie HTTP-only
 * distinct de celui du portail principal : "stagetrack_admin_session".
 */

export const ADMIN_SESSION_COOKIE = "stagetrack_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 heures

export type AdminSession = {
  adminId: string;
  email: string;
  fullName: string;
  role: AdminRole;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const value = secret && secret.length >= 16 ? secret : "stagetrack-control-dev-secret-2026-0B3B70";
  return new TextEncoder().encode(value);
}

export async function signAdminSession(session: AdminSession): Promise<string> {
  return new SignJWT({
    adminId: session.adminId,
    email: session.email,
    fullName: session.fullName,
    role: session.role,
  } satisfies Record<string, string>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("stagetrack-admin")
    .setExpirationTime(`${ADMIN_SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { issuer: "stagetrack-admin" });
    const parsed = payload as JWTPayload & Partial<Record<keyof AdminSession, unknown>>;
    if (
      typeof parsed.adminId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.fullName !== "string" ||
      typeof parsed.role !== "string"
    ) {
      return null;
    }
    const role = parsed.role as AdminRole;
    if (role !== "SUPER_ADMIN" && role !== "MODERATOR" && role !== "AUDITOR") return null;
    return { adminId: parsed.adminId, email: parsed.email, fullName: parsed.fullName, role };
  } catch {
    return null;
  }
}
