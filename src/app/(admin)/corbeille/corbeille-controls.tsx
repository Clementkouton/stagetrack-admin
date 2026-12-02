"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2Icon, RotateCcwIcon, Trash2Icon, HistoryIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { restoreTrashItemAction, hardDeleteTrashItemAction, rollbackSnapshotAction } from "./actions";
import type { AdminRole } from "@prisma/client";

type RowRef = { entityType: string; id: string; label: string };

function useRunner() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  function run(fn: () => Promise<{ success: boolean; message: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        toast.success(result.message);
        after?.();
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }
  return { pending, run };
}

/** Bouton « Restaurer » de la corbeille (Super-Admin + Modérateur). */
export function RestoreTrashButton({ row, disabled }: { row: RowRef; disabled?: boolean }) {
  const { pending, run } = useRunner();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={pending || disabled}
        className="gap-1.5 border-[#3abd41]/50 text-[#166534] hover:bg-[#d9f2b4]/40"
        onClick={() => setOpen(true)}
        title="Restaurer cet élément — il redevient actif sur le portail"
      >
        {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RotateCcwIcon className="h-3.5 w-3.5" aria-hidden="true" />}
        Restaurer
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#166534]">Restaurer cet élément ?</DialogTitle>
            <DialogDescription>
              « {row.label} » sera immédiatement remis en état actif sur le portail StageTrack (corbeille vidée pour cet élément, suspension levée le cas échéant). L&apos;action est journalisée dans l&apos;audit.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button className="bg-[#3abd41] text-white hover:bg-[#166534]" disabled={pending} onClick={() => run(() => restoreTrashItemAction(row.entityType, row.id), () => setOpen(false))}>
              Confirmer la restauration
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Bouton « Supprimer définitivement » (Super-Admin uniquement, mot de passe « SUPPRIMER » exigé). */
export function HardDeleteTrashButton({ row, role }: { row: RowRef; role: AdminRole }) {
  const { pending, run } = useRunner();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  if (role !== "SUPER_ADMIN") return null;
  return (
    <>
      <Button size="sm" variant="destructive" className="gap-1.5" disabled={pending} onClick={() => setOpen(true)} title="Suppression définitive en base (irréversible)">
        <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" /> Supprimer définitivement
      </Button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setConfirmation(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-700">Suppression définitive — action irréversible</DialogTitle>
            <DialogDescription>
              « {row.label} » sera effacé de la base de données Neon. Cette action ne peut pas être annulée. Pour valider, tapez <span className="font-mono font-bold text-red-700">SUPPRIMER</span> ci-dessous.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="SUPPRIMER" className="font-mono uppercase tracking-widest" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button variant="destructive" disabled={pending || confirmation.trim() !== "SUPPRIMER"} onClick={() => run(() => hardDeleteTrashItemAction(row.entityType, row.id, confirmation), () => setOpen(false))}>
                Confirmer la suppression définitive
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Inspecteur de l'état antérieur (Sheet) + bouton « Marche arrière ». */
export function SnapshotInspector({
  snapshotId,
  entityLabel,
  actionType,
  previousData,
  restored,
}: {
  snapshotId: string;
  entityLabel: string;
  actionType: string;
  previousData: unknown;
  restored: boolean;
}) {
  const { pending, run } = useRunner();
  const json = JSON.stringify(previousData, null, 2);

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <Sheet>
        <SheetTrigger
          render={
            <Button size="sm" variant="outline" className="gap-1.5 border-[#0852dd]/40 text-[#0852dd] hover:bg-[#eff6ff]" />
          }
        >
          <HistoryIcon className="h-3.5 w-3.5" aria-hidden="true" /> Inspecter l&apos;état antérieur
        </SheetTrigger>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle className="text-[#0852dd]">État antérieur — {entityLabel}</SheetTitle>
            <SheetDescription>
              Action : <span className="font-semibold">{actionType}</span>. Voici l&apos;instantané complet archivé AVANT l&apos;opération (données JSON telles qu&apos;en base au moment T).
            </SheetDescription>
          </SheetHeader>
          <pre className="admin-scroll mt-2 max-h-[70vh] overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-[#d9f2b4]">{json}</pre>
        </SheetContent>
      </Sheet>
      {restored ? (
        <span className="rounded-full border border-[#d9f2b4] bg-[#d9f2b4]/40 px-2.5 py-1 text-[11px] font-semibold text-[#166534]">Déjà rétabli</span>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 border-[#3abd41]/50 text-[#166534] hover:bg-[#d9f2b4]/40"
          disabled={pending}
          onClick={() => run(() => rollbackSnapshotAction(snapshotId))}
          title="Rétablir l'entité à l'état exact archivé dans ce snapshot"
        >
          {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RotateCcwIcon className="h-3.5 w-3.5" aria-hidden="true" />}
          Marche arrière (Rétablir)
        </Button>
      )}
    </div>
  );
}
