"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShieldXIcon, ShieldCheckIcon, Loader2Icon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { revokeDocumentAction, restoreDocumentAction } from "./actions";

export function DocumentRevocationControls({
  kind,
  documentId,
  isRevoked,
  disabled,
}: {
  kind: "CONVENTION" | "ATTESTATION";
  documentId: string;
  isRevoked: boolean;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [motif, setMotif] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function run(fn: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        setMotif("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  if (isRevoked) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 border-[#166534]/50 text-[#166534] hover:bg-[#D9F2B4]/40"
        disabled={pending || disabled}
        onClick={() => run(() => restoreDocumentAction(kind, documentId))}
        title="Restaurer (Super-Admin uniquement)"
      >
        {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        Restaurer
      </Button>
    );
  }

  return (
    <>
      <Button size="sm" variant="destructive" className="gap-1.5" disabled={pending || disabled} onClick={() => setOpen(true)}>
        {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ShieldXIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        Révoquer
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-700">
              Révoquer ce {kind === "CONVENTION" ? "document (convention)" : "document (attestation)"}
            </DialogTitle>
            <DialogDescription>
              En cas de fraude avérée, la révocation invalide immédiatement le scan du QR Code sur la page publique de vérification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea rows={3} value={motif} onChange={(event) => setMotif(event.target.value)} placeholder="Ex : faux document fabriqué par l'étudiant — vérification auprès de l'entreprise impossible, immatriculation inexistante au registre…" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button variant="destructive" disabled={pending || motif.trim().length < 15} onClick={() => run(() => revokeDocumentAction(kind, documentId, motif))}>
                Confirmer la révocation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
