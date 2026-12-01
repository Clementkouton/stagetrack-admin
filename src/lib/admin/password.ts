import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Hachage de mot de passe avec scrypt natif Node.js.
 * Format stocké en base : "scrypt:<saltHex>:<hashHex>"
 * (identique à la plateforme principale StageTrack).
 */
export function hashPassword(password: string): string {
  const saltHex = randomBytes(16).toString("hex");
  const hashHex = scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${hashHex}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltHex, hashHex] = parts;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, saltHex, expected.length);
  return timingSafeEqual(expected, actual);
}

/**
 * Génère un mot de passe temporaire lisible et conforme aux règles
 * de robustesse (majuscule, minuscule, chiffre, caractère spécial).
 */
export function generateTemporaryPassword(): string {
  const consonnes = "bdfghjklmnprstvz";
  const voyelles = "aeiou";
  const chiffres = "23456789";
  const speciaux = "!@#%*";
  const pick = (set: string, n: number): string => {
    let out = "";
    for (let i = 0; i < n; i++) {
      out += set[randomBytes(1)[0] % set.length];
    }
    return out;
  };
  const base = `${pick(voyelles.toUpperCase(), 1)}${pick(consonnes, 3)}${pick(voyelles, 2)}${pick(chiffres, 3)}${pick(speciaux, 1)}`;
  return base;
}
