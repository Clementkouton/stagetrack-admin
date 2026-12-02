"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2Icon, PowerOffIcon, PowerIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { updateSystemConfigAction } from "@/app/(admin)/maintenance/actions";

/**
 * Bouton d'accès direct « Activer / Désactiver la maintenance »
 * (carte Mode d'exploitation du dashboard, Super-Admin uniquement).
 * Réutilise l'action système de la page Maintenance : même snapshot,
 * même journal d'audit, même revalidation globale.
 */
export function MaintenanceShortcutButton({ active, disabled }: { active: boolean; disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    startTransition(async () => {
      const result = await updateSystemConfigAction("maintenanceMode", !active);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <Button
      size="sm"
      variant={active ? "outline" : "destructive"}
      disabled={pending || disabled}
      onClick={toggle}
      className="gap-1.5"
      title={active ? "Rétablir la production normale (portail public rouvert)" : "Bloquer le portail public pendant les opérations techniques"}
    >
      {pending ? (
        <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : active ? (
        <PowerIcon className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <PowerOffIcon className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {active ? "Désactiver la maintenance" : "Activer la maintenance"}
    </Button>
  );
}
