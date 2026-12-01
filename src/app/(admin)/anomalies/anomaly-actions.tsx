"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GavelIcon, MailIcon, WrenchIcon, Loader2Icon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { resolveIncidentAction, sendAnomalyReminderAction, repairConventionCodeAction } from "./actions";

export function IncidentResolveButton({ incidentId, studentName, disabled }: { incidentId: string; studentName: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit() {
    startTransition(async () => {
      const result = await resolveIncidentAction(incidentId, decision);
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        setDecision("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <>
      <Button size="sm" className="gap-1.5 bg-[#0852dd] text-white hover:bg-[#082A52]" disabled={pending || disabled} onClick={() => setOpen(true)}>
        <GavelIcon className="h-3.5 w-3.5" aria-hidden="true" /> Arbitrer
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0852dd]">Arbitrage de l&apos;incident — {studentName}</DialogTitle>
            <DialogDescription>
              Rédigez la décision d&apos;arbitrage. Elle sera notifiée par e-mail à l&apos;entreprise et à l&apos;université concernées.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea rows={5} value={decision} onChange={(event) => setDecision(event.target.value)} placeholder="Ex : après audition des parties, le centre de supervision décide d'un avertissement formel consigné au dossier du stagiaire, d'un plan de rattrapage des séances manquées et d'un suivi hebdomadaire par le tuteur pendant 4 semaines…" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button className="bg-[#0852dd] hover:bg-[#082A52]" disabled={pending || decision.trim().length < 15} onClick={submit}>
                Notifier la décision
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AnomalyQuickActions({ kind, targetId, repairable, disabled }: { kind: "CONVENTION_PENDING" | "PROFILE_INCOMPLETE" | "TUTOR_MISSING" | "CONVENTION_MISSING"; targetId: string; repairable: boolean; disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function run(fn: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button size="sm" variant="outline" className="gap-1.5 border-[#0852dd]/40 text-[#0852dd] hover:bg-[#0852dd]/5" disabled={pending || disabled} onClick={() => run(() => sendAnomalyReminderAction(kind, targetId))} title="Envoyer une relance par e-mail Gmail">
        {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <MailIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        Relance Gmail
      </Button>
      {repairable ? (
        <Button size="sm" variant="outline" className="gap-1.5 border-[#27be1a]/50 text-[#27be1a] hover:bg-[#b4f2c4]/40" disabled={pending || disabled} onClick={() => run(() => repairConventionCodeAction(targetId))} title="Réparation automatique : régénérer le code QR">
          <WrenchIcon className="h-3.5 w-3.5" aria-hidden="true" /> Réparer
        </Button>
      ) : null}
    </div>
  );
}
