"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EyeIcon, ShieldCheckIcon, ShieldOffIcon, Loader2Icon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { setUniversityVerificationAction } from "./actions";

export type UniversityCardData = {
  id: string;
  acronym: string;
  name: string;
  logoUrl: string | null;
  city: string | null;
  isVerified: boolean;
  email: string;
  createdAt: string;
  students: number;
  interns: number;
  departments: Array<{ id: string; code: string; name: string; specialties: string[]; students: number }>;
  matricules: { total: number; imported: number; samples: Array<{ matricule: string; fullName: string | null; level: string | null }> };
  academicYear: string;
};

export function UniversityActions({ university, disabled }: { university: UniversityCardData; disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    startTransition(async () => {
      const result = await setUniversityVerificationAction(university.id, !university.isVerified);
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
      className={`gap-1.5 ${university.isVerified ? "border-slate-300 text-slate-600" : "border-[#3abd41]/50 text-[#3abd41] hover:bg-[#d9f2b4]/40"}`}
      onClick={toggle}
    >
      {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : university.isVerified ? <ShieldOffIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}
      {university.isVerified ? "Retirer la validation" : "Valider officiellement"}
    </Button>
  );
}

export function UniversityDetailSheet({ university }: { university: UniversityCardData }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-[#0852dd]/50 hover:text-[#0852dd]"
        title="Détails de l'établissement"
      >
        <EyeIcon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Détails de {university.acronym}</span>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="text-[#0852dd]">{university.acronym} — {university.name}</SheetTitle>
          <SheetDescription className="text-xs">Départements pédagogiques et matricules pré-certifiés</SheetDescription>
        </SheetHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Étudiants", String(university.students)],
              ["Stages", String(university.interns)],
              ["Matricules", `${university.matricules.imported}/${university.matricules.total}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-lg font-bold text-[#0852dd]">{value}</p>
                <p className="text-[10px] text-slate-400">{label}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Départements ({university.departments.length})</p>
            <div className="space-y-2">
              {university.departments.map((dept) => (
                <div key={dept.id} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700">
                      <Badge variant="outline" className="mr-1.5 border-[#0852dd]/40 text-[10px] text-[#0852dd]">{dept.code}</Badge>
                      {dept.name}
                    </p>
                    <span className="text-[10px] text-slate-400">{dept.students} étudiant(s)</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {dept.specialties.map((s) => (
                      <span key={s} className="rounded-full bg-[#0852dd]/10 px-2 py-0.5 text-[10px] text-[#0852dd]">{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Matricules pré-certifiés — {university.matricules.imported} revendiqué(s) / {university.matricules.total} importé(s)
            </p>
            {university.matricules.samples.length === 0 ? (
              <p className="text-xs italic text-slate-400">Aucun matricule pré-enregistré.</p>
            ) : (
              <ul className="space-y-1">
                {university.matricules.samples.map((m) => (
                  <li key={m.matricule} className="flex items-center justify-between rounded border border-slate-100 px-2 py-1.5 text-[11px]">
                    <code className="font-mono font-semibold text-[#0852dd]">{m.matricule}</code>
                    <span className="text-slate-600">{m.fullName ?? "—"}</span>
                    <span className="rounded bg-slate-100 px-1.5 text-slate-500">{m.level ?? "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
