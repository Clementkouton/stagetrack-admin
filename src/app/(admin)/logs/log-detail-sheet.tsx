"use client";

import { useState } from "react";
import { EyeIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

export type LogDetailSheetProps = {
  title: string;
  fields: Array<[string, string]>;
  details: string;
  metadata: unknown;
  ipAddress: string | null;
};

/** Tiroir de détail d'une entrée de journal : champs structurés, description, métadonnées JSON et IP. */
export function LogDetailSheet({ title, fields, details, metadata, ipAddress }: LogDetailSheetProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-[#0852dd]/50 hover:text-[#0852dd]"
        title="Afficher le détail"
      >
        <EyeIcon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Afficher le détail de {title}</span>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-[#0852dd]">{title}</SheetTitle>
          <SheetDescription className="text-xs">Détail complet de l&apos;entrée, métadonnées techniques et adresse IP.</SheetDescription>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-8rem)] pr-4">
          <div className="space-y-4">
            <dl className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              {fields.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3 text-xs">
                  <dt className="shrink-0 font-medium text-slate-500">{label}</dt>
                  <dd className="text-right font-semibold text-slate-700">{value}</dd>
                </div>
              ))}
              <div className="flex items-start justify-between gap-3 text-xs">
                <dt className="font-medium text-slate-500">Adresse IP</dt>
                <dd className="font-mono font-semibold text-slate-700">{ipAddress ?? "—"}</dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Description</p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{details}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Métadonnées (JSON)</p>
              {metadata === null || metadata === undefined ? (
                <p className="text-xs italic text-slate-400">Aucune métadonnée enregistrée.</p>
              ) : (
                  <pre className="admin-scroll max-h-72 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-[#b4f2c4]">
                  {JSON.stringify(metadata, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
