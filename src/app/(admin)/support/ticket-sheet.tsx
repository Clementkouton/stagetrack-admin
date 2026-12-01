"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MailIcon, Loader2Icon, CheckCircle2Icon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { replyTicketAction, setTicketStatusAction } from "./actions";
import { TICKET_STATUS_LABELS } from "@/lib/admin/constants";

export type TicketRow = {
  id: string;
  senderName: string;
  senderEmail: string;
  profileType: string;
  subject: string;
  message: string;
  category: string;
  status: string;
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
};

const STATUS_CLASSES: Record<string, string> = {
  OPEN: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-[#B8A02E]/15 text-[#8A7414]",
  RESOLVED: "bg-[#D9F2B4]/60 text-[#166534]",
};

export function TicketReplySheet({ ticket, disabled }: { ticket: TicketRow; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [markResolved, setMarkResolved] = useState(true);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit() {
    startTransition(async () => {
      const result = await replyTicketAction(ticket.id, reply, markResolved);
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        setReply("");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  function changeStatus(status: "OPEN" | "IN_PROGRESS" | "RESOLVED") {
    startTransition(async () => {
      const result = await setTicketStatusAction(ticket.id, status);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-500 transition hover:border-[#0852dd]/50 hover:text-[#0852dd]"
        title="Traiter ce ticket"
      >
        Traiter
        <span className="sr-only">Traiter le ticket « {ticket.subject} »</span>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="text-[#0852dd]">{ticket.subject}</SheetTitle>
          <SheetDescription className="text-xs">
            {ticket.senderName} ({ticket.senderEmail}) · {ticket.createdAt}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline" className="rounded-full border-slate-200 text-slate-600">
              {ticket.profileType}
            </Badge>
            <Badge variant="outline" className="rounded-full border-slate-200 text-slate-600">
              {ticket.category}
            </Badge>
            <Badge className={`rounded-full ${STATUS_CLASSES[ticket.status]}`}>{TICKET_STATUS_LABELS[ticket.status] ?? ticket.status}</Badge>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Message du demandeur</p>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{ticket.message}</p>
          </div>

          {ticket.adminReply ? (
            <div className="rounded-xl border border-[#D9F2B4] bg-[#D9F2B4]/25 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#166534]">Réponse envoyée ({ticket.repliedAt})</p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#166534]">{ticket.adminReply}</p>
            </div>
          ) : null}

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Répondre par e-mail Gmail</p>
            <Textarea
              rows={5}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              placeholder="Bonjour, merci pour votre signalement… (envoyé à l'adresse du demandeur via Gmail SMTP)"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch id={`resolved-${ticket.id}`} checked={markResolved} onCheckedChange={(checked) => setMarkResolved(checked === true)} />
                <Label htmlFor={`resolved-${ticket.id}`} className="text-xs text-slate-600">
                  Marquer résolu après envoi
                </Label>
              </div>
              <Button size="sm" className="gap-1.5 bg-[#0852dd] hover:bg-[#082A52]" disabled={pending || reply.trim().length < 10} onClick={submit}>
                {pending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <MailIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                Envoyer la réponse
              </Button>
            </div>
          </div>

          {!disabled ? (
            <div className="flex flex-wrap justify-end gap-2">
              {ticket.status !== "IN_PROGRESS" ? (
                <Button size="sm" variant="outline" disabled={pending} onClick={() => changeStatus("IN_PROGRESS")}>
                  En traitement
                </Button>
              ) : null}
              {ticket.status !== "RESOLVED" ? (
                <Button size="sm" variant="outline" className="gap-1.5 border-[#166534]/50 text-[#166534]" disabled={pending} onClick={() => changeStatus("RESOLVED")}>
                  <CheckCircle2Icon className="h-3.5 w-3.5" aria-hidden="true" /> Résolu sans réponse écrite
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
