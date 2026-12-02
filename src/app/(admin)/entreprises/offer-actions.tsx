"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2Icon, ShieldCheckIcon, ShieldOffIcon, Trash2Icon, BanIcon, FlagIcon, UndoIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { setCompanyVerificationAction, suspendCompanyUsersAction, setOfferFlagAction, deleteOfferAction } from "./actions";
import type { AdminRole } from "@prisma/client";

export function CompanyActions({ companyId, companyName, isVerified, disabled }: { companyId: string; companyName: string; isVerified: boolean; disabled: boolean }) {
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [motif, setMotif] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function run(fn: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(result.message);
        setSuspendOpen(false);
        setMotif("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <Button
        size="sm"
        variant="outline"
        disabled={pending || disabled}
        className={`gap-1.5 ${isVerified ? "border-slate-300 text-slate-600" : "border-[#3abd41]/50 text-[#3abd41] hover:bg-[#d9f2b4]/40"}`}
        onClick={() => run(() => setCompanyVerificationAction(companyId, !isVerified))}
        title={isVerified ? "Retirer la certification" : "Certifier l'entreprise"}
      >
        {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : isVerified ? <ShieldOffIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        {isVerified ? "Retirer" : "Certifier"}
      </Button>
      {!isVerified ? (
        <>
          <Button size="sm" variant="outline" className="gap-1.5 border-red-200 text-red-600 hover:bg-red-50" disabled={pending} onClick={() => setSuspendOpen(true)} title="Suspendre les comptes de l'entreprise">
            <BanIcon className="h-3.5 w-3.5" aria-hidden="true" /> Suspendre
          </Button>
          <Dialog open={suspendOpen} onOpenChange={setSuspendOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="text-red-700">Suspendre les comptes de {companyName}</DialogTitle>
                <DialogDescription>Tous les comptes utilisateurs (Admin RH, tuteurs) rattachés à cette entreprise seront bloqués.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Textarea rows={3} value={motif} onChange={(event) => setMotif(event.target.value)} placeholder="Ex : entreprise fictive utilisée pour collecter des données personnelles — vérification IFU impossible." />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setSuspendOpen(false)}>Annuler</Button>
                  <Button variant="destructive" disabled={pending || motif.trim().length < 10} onClick={() => run(() => suspendCompanyUsersAction(companyId, motif))}>
                    Confirmer la suspension
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </div>
  );
}

export function OfferActions({ offerId, isFlagged, role }: { offerId: string; isFlagged: boolean; role: AdminRole }) {
  const [flagOpen, setFlagOpen] = useState(false);
  const [motif, setMotif] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const isSuperAdmin = role === "SUPER_ADMIN";

  function run(fn: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(result.message);
        setFlagOpen(false);
        setMotif("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {isFlagged ? (
        <Button size="sm" variant="outline" className="gap-1.5 border-[#3abd41]/50 text-[#3abd41] hover:bg-[#d9f2b4]/40" disabled={pending} onClick={() => run(() => setOfferFlagAction(offerId, false, ""))}>
          <UndoIcon className="h-3.5 w-3.5" aria-hidden="true" /> Réhabiliter
        </Button>
      ) : (
        <>
            <Button size="sm" variant="outline" className="gap-1.5 border-[#3abd41]/50 text-[#166534] hover:bg-[#3abd41]/10" disabled={pending} onClick={() => setFlagOpen(true)}>
            <FlagIcon className="h-3.5 w-3.5" aria-hidden="true" /> Quarantaine
          </Button>
          <Dialog open={flagOpen} onOpenChange={setFlagOpen}>
            <DialogContent>
              <DialogHeader>
                  <DialogTitle className="text-[#166534]">Mettre cette offre en quarantaine</DialogTitle>
                <DialogDescription>L&apos;offre sera immédiatement retirée du portail étudiants. Motif enregistré dans le journal d&apos;audit.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Textarea rows={2} value={motif} onChange={(event) => setMotif(event.target.value)} placeholder="Ex : arnaque au recrutement — liens bit.ly et demande de frais d'inscription." />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setFlagOpen(false)}>Annuler</Button>
                    <Button className="bg-[#3abd41] text-white hover:bg-[#166534]" disabled={pending} onClick={() => run(() => setOfferFlagAction(offerId, true, motif))}>
                    Confirmer la quarantaine
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {isSuperAdmin ? (
        <Button size="sm" variant="destructive" className="gap-1.5" disabled={pending} onClick={() => run(() => deleteOfferAction(offerId))} title="Mise à la corbeille (Super-Admin) — restaurable depuis Corbeille & Historique">
          <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" /> Supprimer
        </Button>
      ) : null}
    </div>
  );
}
