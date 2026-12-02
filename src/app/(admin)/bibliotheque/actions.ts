"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import type { ActionResult } from "@/lib/admin/constants";

/** Masquer / publier un rapport ou mémoire dans l'archive numérique publique. */
export async function toggleLibraryPublishAction(internId: string, published: boolean): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const intern = await db.intern.findUnique({ where: { id: internId }, include: { company: true } });
  if (!intern) return { success: false, message: "Mémoire introuvable." };

  await db.intern.update({ where: { id: internId }, data: { publishedInLibrary: published } });
  await logAdminAudit(
    admin,
    published ? "THESIS_PUBLISHED" : "THESIS_HIDDEN",
    `Mémoire de ${intern.name} — ${intern.company.name}`,
    published
      ? "Mémoire soutenu publié dans la bibliothèque numérique nationale."
      : "Mémoire masqué de l'archive publique sur décision de la supervision.",
  );
  revalidatePath("/", "layout");
  return {
    success: true,
    message: published ? "Le mémoire est publié dans l'archive publique." : "Le mémoire est masqué de l'archive publique.",
  };
}
