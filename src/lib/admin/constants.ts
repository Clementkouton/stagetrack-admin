import type { AdminRole, LogActorCategory } from "@prisma/client";
import type { AdminSession } from "@/lib/admin/session";

export type { AdminSession };

/**
 * URL publique du portail principal StageTrack (partage la même base Neon).
 * Utilisée pour les liens directs de contrôle croisé : fiche entreprise
 * publique, page de vérification QR d'un document…
 */
export const STAGETRACK_PUBLIC_URL = (process.env.STAGETRACK_PUBLIC_URL ?? "https://stagetrack.bj").replace(/\/$/, "");

/** Résultat standard des Server Actions côté client. */
export type ActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | { success: false; message: string };

export const PERMISSION_ERROR = "Action réservée aux comptes autorisés (Super-Admin ou Modérateur).";
export const SUPER_ADMIN_ONLY_ERROR = "Action réservée au Super-Admin.";

export function canWrite(role: AdminRole): boolean {
  return role === "SUPER_ADMIN" || role === "MODERATOR";
}

export function isSuperAdmin(role: AdminRole): boolean {
  return role === "SUPER_ADMIN";
}

export const ALL_ADMIN_ROLES: AdminRole[] = ["SUPER_ADMIN", "MODERATOR", "AUDITOR"];

/** Libellés d'affichage des rôles admin. */
export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: "Super-Admin",
  MODERATOR: "Modérateur",
  AUDITOR: "Auditeur",
};

export const ADMIN_ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  SUPER_ADMIN: "Accès complet : maintenance, équipe admin, suppression, configuration.",
  MODERATOR: "Validation entreprises/universités, tickets support, modération offres, incidents.",
  AUDITOR: "Lecture seule : logs, bibliothèque des mémoires, statistiques et audits.",
};

/** Libellés des catégories d'acteurs des journaux. */
export const LOG_CATEGORY_LABELS: Record<LogActorCategory, string> = {
  STUDENT: "Étudiants",
  COMPANY_ADMIN: "Entreprises RH",
  TUTOR: "Tuteurs / Maîtres de Stage",
  UNIVERSITY_ADMIN: "Universités",
  HEAD_OF_DEPT: "Chefs de Département",
  SUPERVISOR: "Maîtres de Mémoire",
  SYSTEM: "Système",
};

export const TICKET_STATUS_LABELS: Record<string, string> = {
  OPEN: "Ouvert",
  IN_PROGRESS: "En traitement",
  RESOLVED: "Résolu",
};

export const TICKET_CATEGORY_LABELS: Record<string, string> = {
  BUG: "Anomalie technique",
  PARTNERSHIP: "Partenariat",
  ACCOUNT: "Compte & accès",
  OTHER: "Autre",
};

export const TICKET_PROFILE_LABELS: Record<string, string> = {
  STUDENT: "Étudiant",
  COMPANY: "Entreprise",
  UNIVERSITY: "Université",
  VISITOR: "Visiteur",
};

export const AI_SPACE_LABELS: Record<string, string> = {
  STUDENT: "Espace Étudiant",
  COMPANY: "Espace Entreprise",
  UNIVERSITY: "Espace Université",
  ADMIN: "Espace Admin",
};

/**
 * Détection heuristique d'offres suspectes : mots-clés interdits
 * et liens abrégés / redirigés vers des plateformes de messagerie.
 */
export const SUSPICIOUS_KEYWORDS = [
  "argent facile",
  "gains rapides",
  "devenir riche",
  "recrutement immédiat sans diplôme",
  "sans cv ni lettre",
  "frais d'inscription obligatoire",
  "payez pour postuler",
  "investissement initial",
];

export const SUSPICIOUS_LINK_PATTERNS = ["bit.ly", "tinyurl.com", "t.me", "wa.me", "telegram.me", "chat.whatsapp.com"];

export function detectSuspiciousContent(parts: string[]): string[] {
  const haystack = parts.filter(Boolean).join(" ").toLowerCase();
  const detected: string[] = [];
  for (const keyword of SUSPICIOUS_KEYWORDS) {
    if (haystack.includes(keyword)) detected.push(`Mots-clés interdits : « ${keyword} »`);
  }
  for (const pattern of SUSPICIOUS_LINK_PATTERNS) {
    if (haystack.includes(pattern)) detected.push(`Lien douteux détecté : « ${pattern} »`);
  }
  return detected;
}
