"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import type { ActionResult } from "@/lib/admin/constants";

/** Validation officielle / retrait de validation d'un établissement. */
export async function setUniversityVerificationAction(universityId: string, verified: boolean): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const university = await db.universityProfile.findUnique({ where: { id: universityId } });
  if (!university) return { success: false, message: "Établissement introuvable." };

  await db.universityProfile.update({ where: { id: universityId }, data: { isVerified: verified } });
  await logAdminAudit(
    admin,
    verified ? "UNIVERSITY_VERIFIED" : "UNIVERSITY_UNVERIFIED",
    `Université ${university.name} (${university.acronym})`,
    verified
      ? "Validation officielle du compte établissement après contrôle des pièces institutionnelles."
      : "Validation retirée : l'établissement est requalifié en « en attente de vérification ».",
  );
  revalidatePath("/", "layout");
  return {
    success: true,
    message: verified
      ? `${university.acronym} est validé officiellement.`
      : `La validation de ${university.acronym} a été retirée.`,
  };
}
