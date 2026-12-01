import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { IconShieldCheck } from "@tabler/icons-react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Connexion — StageTrack Control",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-stretch">
      {/* Colonne gauche — identité institutionnelle */}
      <div className="bg-navy-gradient relative hidden w-1/2 flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
            <Image src="/branding/logo-icon.svg" alt="Logo StageTrack" width={40} height={40} className="object-contain" />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight">StageTrack Control</p>
            <p className="text-xs text-[#D9F2B4]">Centre de Supervision &amp; Gouvernance</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-snug">
            La plateforme nationale de stages, sous supervision institutionnelle.
          </h1>
          <p className="text-sm leading-relaxed text-[#B9CCE4]">
            Supervision des acteurs, certification des entreprises et établissements,
            journaux d&apos;activité multi-acteurs, contrôle des documents officiels,
            monitoring de l&apos;IA Groq et maintenance globale — connecté en direct à
            la base PostgreSQL / Neon de StageTrack.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            {["Vue d'ensemble", "Journaux d'activité", "Modération", "Documents & QR", "Monitoring IA", "Maintenance"].map(
              (item) => (
                <span key={item} className="rounded-full bg-white/10 px-3 py-1 text-[#E2ECF9]">
                  {item}
                </span>
              ),
            )}
          </div>
        </div>

        <p className="text-xs text-[#8FA9C9]">
          République du Bénin — Année académique 2026-2027 · Conformité rapports.insti.edu.bj
        </p>
      </div>

      {/* Colonne droite — formulaire */}
      <div className="flex w-full items-center justify-center bg-[#F8FAFC] p-6 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <Image
              src="/branding/logo-full.svg"
              alt="Logo StageTrack"
              width={200}
              height={67}
              className="h-auto w-52 object-contain"
              priority
            />
            <h1 className="mt-4 text-xl font-bold text-[#0B3B70]">StageTrack Control</h1>
            <p className="mt-1 text-xs text-slate-500">Centre de Supervision &amp; Gouvernance</p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-8 shadow-sm">
            <div className="mb-6 space-y-1.5">
              <h2 className="text-lg font-bold text-[#0B3B70]">Accès réservé aux administrateurs</h2>
              <p className="text-sm text-slate-500">
                Authentification 100 % isolée du portail principal — comptes SuperAdmin actifs uniquement.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="flex h-56 items-center justify-center text-sm text-slate-400" role="status" aria-live="polite">
                  Chargement du formulaire de connexion…
                </div>
              }
            >
              <LoginForm />
            </Suspense>

            <div className="mt-6 flex items-start gap-2 rounded-lg border border-[#B8A02E]/30 bg-[#B8A02E]/10 p-3 text-xs text-[#6B5B12]">
              <IconShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Protection anti-brute-force active : 5 tentatives maximum par période de 15 minutes.
                Toute connexion réussie est enregistrée dans le journal d&apos;audit.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Portail principal StageTrack ?{" "}
            <Link href="/" className="font-medium text-[#0B3B70] hover:underline">
              Revenir à l&apos;application publique
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
