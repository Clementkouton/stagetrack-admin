"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2Icon, LogInIcon } from "lucide-react";
import { loginAdminAction } from "@/lib/admin/auth-actions";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const from = searchParams.get("from");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await loginAdminAction(formData);
      if (!result.success) {
        setError(result.message);
        return;
      }
      router.replace(from && from.startsWith("/") ? from : "/dashboard");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Adresse e-mail administrateur
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          placeholder="admin@stagetrack.bj"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-slate-700">
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••••••"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0852dd] text-sm font-semibold text-white transition hover:bg-[#082A52] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogInIcon className="h-4 w-4" aria-hidden="true" />}
        {pending ? "Vérification en cours…" : "Se connecter au centre de supervision"}
      </button>

      <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        <summary className="cursor-pointer font-medium text-slate-600">Comptes de démonstration</summary>
        <ul className="mt-2 space-y-1">
          <li>
            Super-Admin : <code className="rounded bg-white px-1">admin@stagetrack.bj</code> — AdminStageTrack@2026!
          </li>
          <li>
            Modérateur : <code className="rounded bg-white px-1">moderateur@stagetrack.bj</code> — Moderation@2026!
          </li>
          <li>
            Auditeur : <code className="rounded bg-white px-1">auditeur@stagetrack.bj</code> — Audit@2026!
          </li>
        </ul>
      </details>
    </form>
  );
}
