"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EyeIcon, KeyRoundIcon, BanIcon, CheckCircle2Icon, CopyIcon, Loader2Icon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { reactivateUserAction, resetUserPasswordAction, suspendUserAction } from "./actions";

export type UserRow = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  isSuspended: boolean;
  suspendedReason: string | null;
  profileCompleted: boolean;
  createdAt: string;
  matricule: string | null;
  structure: string | null;
};

export function UserDetailSheet({ user }: { user: UserRow }) {
  const [open, setOpen] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [motif, setMotif] = useState("");
  const [passwordModal, setPasswordModal] = useState<{ temporaryPassword: string; emailStatus: string } | null>(null);
  const [sendByEmail, setSendByEmail] = useState(true);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function runAction(fn: () => Promise<{ success: boolean; message: string }>) {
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

  function handleResetPassword() {
    startTransition(async () => {
      const result = await resetUserPasswordAction(user.id, sendByEmail);
      if (result.success && result.data) {
        setPasswordModal(result.data);
        toast.success("Mot de passe temporaire généré.");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-500 transition hover:border-[#0852dd]/50 hover:text-[#0852dd]"
          title="Ouvrir la fiche utilisateur"
        >
          <EyeIcon className="h-3.5 w-3.5" aria-hidden="true" /> Fiche
          <span className="sr-only">Fiche de {user.fullName}</span>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="text-[#0852dd]">{user.fullName}</SheetTitle>
            <SheetDescription className="text-xs">{user.email} — gestion globale du compte</SheetDescription>
          </SheetHeader>
          <div className="space-y-4">
            <dl className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs">
              {[
                ["Rôle", user.role],
                ["Matricule / identifiant métier", user.matricule ?? "—"],
                ["Structure", user.structure ?? "—"],
                ["Onboarding terminé", user.profileCompleted ? "Oui" : "Non"],
                ["Créé le", user.createdAt],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3">
                  <dt className="font-medium text-slate-500">{label}</dt>
                  <dd className="text-right font-semibold text-slate-700">{value}</dd>
                </div>
              ))}
              <div className="flex items-start justify-between gap-3">
                <dt className="font-medium text-slate-500">Statut du compte</dt>
                <dd>
                  {user.isSuspended ? (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Suspendu</span>
                  ) : (
                      <span className="rounded-full bg-[#d9f2b4]/60 px-2 py-0.5 text-[11px] font-semibold text-[#3abd41]">Actif</span>
                  )}
                </dd>
              </div>
              {user.suspendedReason ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700">
                  <span className="font-semibold">Motif de suspension :</span> {user.suspendedReason}
                </div>
              ) : null}
            </dl>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Actions administratives (journalisées)</p>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Réinitialiser le mot de passe</p>
                  <p className="text-[11px] text-slate-400">Génère un mot de passe temporaire + envoi Gmail optionnel</p>
                </div>
                <Button size="sm" variant="outline" className="gap-1.5 border-[#0852dd]/40 text-[#0852dd] hover:bg-[#0852dd]/5" disabled={pending} onClick={handleResetPassword}>
                  {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <KeyRoundIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                  Générer
                </Button>
              </div>

              {user.isSuspended ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#d9f2b4] bg-[#d9f2b4]/25 p-3">
                  <div>
                    <p className="text-xs font-semibold text-[#3abd41]">Réactiver ce compte</p>
                    <p className="text-[11px] text-[#3abd41]/70">Restaure l&apos;accès au portail principal</p>
                  </div>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-[#3abd41] text-white hover:bg-[#14532d]"
                    disabled={pending}
                    onClick={() => runAction(() => reactivateUserAction(user.id))}
                  >
                    <CheckCircle2Icon className="h-3.5 w-3.5" aria-hidden="true" /> Réactiver
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/60 p-3">
                  <div>
                    <p className="text-xs font-semibold text-red-700">Suspendre ce compte</p>
                    <p className="text-[11px] text-red-600/80">Bloque toute connexion — motif obligatoire</p>
                  </div>
                  <Button size="sm" variant="destructive" className="gap-1.5" disabled={pending} onClick={() => setSuspendOpen(true)}>
                    <BanIcon className="h-3.5 w-3.5" aria-hidden="true" /> Suspendre
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-2.5">
                <p className="text-[11px] text-slate-500">Notifier la personne par e-mail lors de la réinitialisation</p>
                <Switch checked={sendByEmail} onCheckedChange={(checked) => setSendByEmail(checked === true)} aria-label="Envoi par e-mail" />
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Dialog suspension */}
      <Dialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-700">Suspendre le compte de {user.fullName}</DialogTitle>
            <DialogDescription>
              La personne perdra immédiatement l&apos;accès au portail principal. Le motif est consigné dans le journal d&apos;audit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="suspend-motif">Motif de suspension (min. 10 caractères)</Label>
            <Textarea
              id="suspend-motif"
              rows={3}
              value={motif}
              onChange={(event) => setMotif(event.target.value)}
              placeholder="Ex : comportement frauduleux constaté sur les candidatures du 12 novembre, après vérification des journaux d'activité."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSuspendOpen(false)} disabled={pending}>
                Annuler
              </Button>
              <Button variant="destructive" disabled={pending || motif.trim().length < 10} onClick={() => runAction(() => suspendUserAction(user.id, motif))}>
                Confirmer la suspension
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog mot de passe temporaire */}
      <Dialog open={passwordModal !== null} onOpenChange={(value) => !value && setPasswordModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0852dd]">Mot de passe temporaire généré</DialogTitle>
            <DialogDescription>Transmettez-le de façon sécurisée ; il devra être changé à la prochaine connexion.</DialogDescription>
          </DialogHeader>
          {passwordModal ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#0852dd]/30 bg-[#0852dd]/5 p-3">
                <code className="text-lg font-bold tracking-wide text-[#0852dd]">{passwordModal.temporaryPassword}</code>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={async () => {
                    await navigator.clipboard.writeText(passwordModal.temporaryPassword);
                    toast.success("Mot de passe copié dans le presse-papiers.");
                  }}
                >
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" /> Copier
                </Button>
              </div>
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">{passwordModal.emailStatus}</p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
