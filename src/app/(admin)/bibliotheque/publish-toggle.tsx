"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EyeOffIcon, EyeIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleLibraryPublishAction } from "./actions";

/** Bouton masquer / publier un rapport dans l'archive. */
export function LibraryPublishToggle({ internId, published, disabled }: { internId: string; published: boolean; disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    startTransition(async () => {
      const result = await toggleLibraryPublishAction(internId, !published);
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
      className={`gap-1.5 ${published ? "border-slate-300 text-slate-600 hover:bg-slate-50" : "border-[#166534]/50 text-[#166534] hover:bg-[#D9F2B4]/40"}`}
      onClick={toggle}
    >
      {pending ? (
        <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : published ? (
        <EyeOffIcon className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <EyeIcon className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {published ? "Masquer" : "Publier"}
    </Button>
  );
}
