"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserPlusIcon, PowerIcon, Loader2Icon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createAdminAction, toggleAdminActiveAction } from "./actions";

export function CreateAdminDialog({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"SUPER_ADMIN" | "MODERATOR" | "AUDITOR">("MODERATOR");
  const router = useRouter();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createAdminAction(fullName, email, password, role);
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        setFullName("");
        setEmail("");
        setPassword("");
        setRole("MODERATOR");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <>
      <Button size="sm" className="gap-1.5 bg-[#0852dd] text-white hover:bg-[#082A52]" disabled={disabled} onClick={() => setOpen(true)}>
        <UserPlusIcon className="h-4 w-4" aria-hidden="true" /> Nouvel administrateur
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-[#0852dd]">Créer un compte administrateur</DialogTitle>
            <DialogDescription>
              Le mot de passe est haché via scrypt natif. L&apos;accès est 100 % isolé de la table User du portail principal.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="admin-name">Nom complet</Label>
              <Input id="admin-name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Ex : Sèdjro Ahouansou" required minLength={3} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-email">Adresse e-mail professionnelle</Label>
              <Input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ex : moderateur@stagetrack.bj" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Mot de passe (min. 10 caractères)</Label>
              <Input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••" required minLength={10} />
            </div>
            <div className="space-y-1.5">
              <Label>Rôle attribué</Label>
              <Select value={role} onValueChange={(value) => setRole(value as "SUPER_ADMIN" | "MODERATOR" | "AUDITOR")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choisir un rôle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MODERATOR">Modérateur — validations, tickets, modération offres, incidents</SelectItem>
                  <SelectItem value="AUDITOR">Auditeur — lecture seule (logs, bibliothèque, statistiques)</SelectItem>
                  <SelectItem value="SUPER_ADMIN">Super-Admin — accès complet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#0852dd] hover:bg-[#082A52]" disabled={pending}>
                {pending ? <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Créer le compte
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AdminActiveToggle({ adminId, isActive, disabled }: { adminId: string; isActive: boolean; disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    startTransition(async () => {
      const result = await toggleAdminActiveAction(adminId, !isActive);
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
      variant="outline"
      disabled={pending || disabled}
      className={`gap-1.5 ${isActive ? "border-red-200 text-red-600 hover:bg-red-50" : "border-[#27be1a]/50 text-[#27be1a] hover:bg-[#b4f2c4]/40"}`}
      onClick={toggle}
    >
      {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <PowerIcon className="h-3.5 w-3.5" aria-hidden="true" />}
      {isActive ? "Désactiver" : "Réactiver"}
    </Button>
  );
}
