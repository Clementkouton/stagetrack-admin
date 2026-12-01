"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2Icon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { updateSystemConfigAction, updateConfigTextAction } from "./actions";

export function ConfigToggle({
  field,
  label,
  description,
  checked,
  disabled,
}: {
  field: "maintenanceMode" | "globalBannerActive" | "aiEnabled" | "externalOffersEnabled";
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle(next: boolean) {
    startTransition(async () => {
      const result = await updateSystemConfigAction(field, next);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {pending ? <Loader2Icon className="h-4 w-4 animate-spin text-slate-400" aria-hidden="true" /> : null}
        <Switch checked={checked} disabled={disabled} onCheckedChange={(value) => toggle(value === true)} aria-label={label} />
      </div>
    </div>
  );
}

export function ConfigTextEditor({
  field,
  label,
  description,
  initialText,
  disabled,
  placeholder,
}: {
  field: "maintenanceMessage" | "globalBannerText";
  label: string;
  description: string;
  initialText: string;
  disabled: boolean;
  placeholder: string;
}) {
  const [text, setText] = useState(initialText);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function save() {
    startTransition(async () => {
      const result = await updateConfigTextAction(field, text);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <p className="text-sm font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
      <Textarea rows={3} value={text} disabled={disabled} onChange={(event) => setText(event.target.value)} placeholder={placeholder} />
      <div className="flex justify-end">
        <Button size="sm" className="bg-[#0B3B70] hover:bg-[#082A52]" disabled={pending || disabled} onClick={save}>
          {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          Enregistrer le texte
        </Button>
      </div>
    </div>
  );
}

export function BroadcastForm({ disabled }: { disabled: boolean }) {
  const [target, setTarget] = useState<"ALL" | "STUDENTS" | "COMPANIES" | "UNIVERSITIES">("ALL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const { broadcastAction } = await import("./actions");
      const result = await broadcastAction(target, title, message, sendEmail);
      if (result.success) {
        toast.success(result.message);
        setTitle("");
        setMessage("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <Label className="text-sm font-semibold text-slate-700">Cible de la diffusion</Label>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { key: "ALL", label: "Tous les utilisateurs" },
            { key: "STUDENTS", label: "Tous les Étudiants" },
            { key: "COMPANIES", label: "Toutes les Entreprises" },
            { key: "UNIVERSITIES", label: "Toutes les Universités" },
          ].map((option) => (
            <button
              key={option.key}
              type="button"
              disabled={disabled}
              onClick={() => setTarget(option.key as "ALL" | "STUDENTS" | "COMPANIES" | "UNIVERSITIES")}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                target === option.key ? "border-[#0B3B70] bg-[#0B3B70] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0B3B70]/40"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="broadcast-title" className="text-xs font-medium text-slate-600">
          Titre de la notification
        </Label>
        <input
          id="broadcast-title"
          value={title}
          disabled={disabled}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ex : Ouverture officielle de la campagne de stages 2026-2027"
          className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-[#0B3B70] focus:ring-2 focus:ring-[#0B3B70]/25"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="broadcast-message" className="text-xs font-medium text-slate-600">
          Message détaillé
        </Label>
        <Textarea
          id="broadcast-message"
          rows={4}
          value={message}
          disabled={disabled}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Le message sera visible dans la cloche de notifications des utilisateurs ciblés, et éventuellement envoyé par e-mail."
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2">
          <Switch id="broadcast-email" checked={sendEmail} disabled={disabled} onCheckedChange={(checked) => setSendEmail(checked === true)} />
          <Label htmlFor="broadcast-email" className="text-xs text-slate-600">
            Envoyer également un e-mail Gmail aux utilisateurs ciblés
          </Label>
        </div>
        <Button type="submit" className="bg-[#0B3B70] hover:bg-[#082A52]" disabled={pending || disabled || title.trim().length < 5 || message.trim().length < 10}>
          {pending ? <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Diffuser maintenant
        </Button>
      </div>
    </form>
  );
}
