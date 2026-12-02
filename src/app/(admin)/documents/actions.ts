"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModerationRights, requireSuperAdmin } from "@/lib/admin/guard";
import { logAdminAudit } from "@/lib/admin/audit";
import { createSnapshot } from "@/lib/trash-service";
import { sendAdminMail } from "@/lib/admin/mail";
import type { ActionResult } from "@/lib/admin/constants";

type DocKind = "CONVENTION" | "ATTESTATION";

/** Révocation d'un document officiel (fraude avérée) — invalide immédiatement le scan QR. */
export async function revokeDocumentAction(kind: DocKind, documentId: string, motif: string): Promise<ActionResult> {
  const admin = await requireModerationRights();
  const cleanMotif = motif.trim();
  if (cleanMotif.length < 15) {
    return { success: false, message: "Le motif de révocation doit être détaillé (min. 15 caractères)." };
  }

  if (kind === "CONVENTION") {
    const convention = await db.convention.findUnique({ where: { id: documentId }, include: { company: true } });
    if (!convention) return { success: false, message: "Convention introuvable." };
    if (convention.isRevoked) return { success: false, message: "Cette convention est déjà révoquée." };

    const previousConvention = { ...convention };
    await db.convention.update({ where: { id: documentId }, data: { isRevoked: true, revokedReason: cleanMotif } });
    await createSnapshot({
      entityType: "CONVENTION",
      entityId: convention.id,
      entityLabel: `Convention ${convention.reference} — ${convention.studentName ?? "sans étudiant rattaché"}`,
      actionType: "REVOKE_DOC",
      previousData: previousConvention,
      actor: admin,
    });
    if (convention.studentName) {
      const result = await sendAdminMail({
        to: convention.company.name,
        subject: `Révocation de la convention ${convention.reference}`,
        html: `<p>La convention <strong>${convention.reference}</strong> (${convention.studentName} — ${convention.university}) a été révoquée par le centre de supervision.</p><p style="background:#FEF2F2;border-left:3px solid #DC2626;padding:12px 14px"><strong>Motif :</strong> ${cleanMotif}</p><p>Le scan du QR Code sur /verifier affiche désormais un statut « RÉVOQUÉ ».</p>`,
      });
      await logAdminAudit(admin, "DOCUMENT_REVOKED", `Convention ${convention.reference} — ${convention.studentName}`, `Motif : ${cleanMotif} ${result.simulated ? "(notification simulée)" : result.sent ? "(entreprise notifiée)" : ""}`);
    } else {
      await logAdminAudit(admin, "DOCUMENT_REVOKED", `Convention ${convention.reference}`, `Motif : ${cleanMotif}`);
    }
    revalidatePath("/", "layout");
  return { success: true, message: "Convention révoquée — le scan QR affiche immédiatement « RÉVOQUÉ »." };
  }

  const attestation = await db.attestation.findUnique({ where: { id: documentId }, include: { intern: true } });
  if (!attestation) return { success: false, message: "Attestation introuvable." };
  if (attestation.isRevoked) return { success: false, message: "Cette attestation est déjà révoquée." };

  const previousAttestation = { ...attestation };
  await db.attestation.update({ where: { id: documentId }, data: { isRevoked: true, revokedReason: cleanMotif } });
  await createSnapshot({
    entityType: "ATTESTATION",
    entityId: attestation.id,
    entityLabel: `Attestation ${attestation.reference} — ${attestation.intern.name}`,
    actionType: "REVOKE_DOC",
    previousData: previousAttestation,
    actor: admin,
  });
  await logAdminAudit(admin, "DOCUMENT_REVOKED", `Attestation ${attestation.reference} — ${attestation.intern.name}`, `Motif : ${cleanMotif}`);
  revalidatePath("/", "layout");
  return { success: true, message: "Attestation révoquée — le scan QR affiche immédiatement « RÉVOQUÉ »." };
}

/** Restauration d'un document révoqué (Super-Admin uniquement). */
export async function restoreDocumentAction(kind: DocKind, documentId: string): Promise<ActionResult> {
  const admin = await requireSuperAdmin();

  if (kind === "CONVENTION") {
    const convention = await db.convention.findUnique({ where: { id: documentId } });
    if (!convention) return { success: false, message: "Convention introuvable." };
    await db.convention.update({ where: { id: documentId }, data: { isRevoked: false, revokedReason: null } });
    await logAdminAudit(admin, "DOCUMENT_RESTORED", `Convention ${convention.reference}`, "Révocation annulée par le Super-Admin — le document redevient valide.");
    revalidatePath("/", "layout");
  return { success: true, message: "Convention restaurée : le scan QR redevient « VALIDE »." };
  }

  const attestation = await db.attestation.findUnique({ where: { id: documentId } });
  if (!attestation) return { success: false, message: "Attestation introuvable." };
  await db.attestation.update({ where: { id: documentId }, data: { isRevoked: false, revokedReason: null } });
  await logAdminAudit(admin, "DOCUMENT_RESTORED", `Attestation ${attestation.reference}`, "Révocation annulée par le Super-Admin — le document redevient valide.");
  revalidatePath("/", "layout");
  return { success: true, message: "Attestation restaurée : le scan QR redevient « VALIDE »." };
}
