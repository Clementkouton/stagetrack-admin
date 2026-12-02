import { IconSettings, IconSpeakerphone, IconExternalLink } from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { ConfigToggle, ConfigTextEditor, BroadcastForm } from "./config-controls";
import { requireAdmin } from "@/lib/admin/guard";
import { db } from "@/lib/db";
import { STAGETRACK_PUBLIC_URL } from "@/lib/admin/constants";
import { formatDateTime } from "@/lib/admin/format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MaintenancePage() {
  const session = await requireAdmin();
  const config = await db.systemConfig.findUnique({ where: { id: "global" } });
  const isSuperAdmin = session.role === "SUPER_ADMIN";

  if (!config) {
    return (
      <Card className="rounded-xl border-slate-200/80 bg-white p-10 text-center shadow-sm">
        <p className="text-sm text-slate-500">Configuration système introuvable — exécutez le script de seed (bunx tsx scripts/seed-admin.ts).</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Maintenance & Diffusion"
        description={`Configuration globale de la plateforme (dernière modification : ${formatDateTime(config.updatedAt)}). Ces interrupteurs pilotent le portail principal StageTrack en temps réel.`}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 border-[#0852dd]/40 text-[#0852dd] hover:bg-[#eff6ff]"
            render={
              <a href={STAGETRACK_PUBLIC_URL} target="_blank" rel="noopener noreferrer" />
            }
          >
            Ouvrir le portail public pour vérifier
            <IconExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        }
      />

      {!isSuperAdmin ? (
        <Card className="rounded-xl border-[#3abd41]/40 bg-[#3abd41]/10 p-8 text-center shadow-sm">
          <IconSettings className="mx-auto mb-2 h-8 w-8 text-[#166534]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#166534]">Accès restreint au Super-Admin</p>
          <p className="mt-1 text-xs text-[#166534]/80">
            Votre rôle ({session.role}) autorise la consultation mais pas la modification de la configuration globale.
          </p>
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <ConfigToggle
                field="maintenanceMode"
                label="Mode Maintenance Global"
                description="Bloque l'accès au portail principal avec un message d'information — à activer pendant les opérations techniques."
                checked={config.maintenanceMode}
                disabled={false}
              />
              <ConfigTextEditor
                field="maintenanceMessage"
                label="Message de maintenance personnalisé"
                description="Affiché sur toutes les pages du portail pendant la maintenance."
                initialText={config.maintenanceMessage}
                disabled={!isSuperAdmin}
                placeholder="Maintenance technique programmée en cours. Merci de réessayer dans quelques minutes."
              />
            </div>
            <div className="space-y-4">
              <ConfigToggle
                field="globalBannerActive"
                label="Bannière d'Annonce Globale"
                description="Affiche un bandeau d'information en haut de toutes les pages de StageTrack."
                checked={config.globalBannerActive}
                disabled={false}
              />
              <ConfigTextEditor
                field="globalBannerText"
                label="Texte de la bannière"
                description="Ex : « Campagne de conventions : date limite le 30 janvier 2027 »."
                initialText={config.globalBannerText ?? ""}
                disabled={!isSuperAdmin}
                placeholder="Annonce importante pour tous les utilisateurs de la plateforme…"
              />
              <ConfigToggle
                field="aiEnabled"
                label="Activation IA Groq"
                description="Active ou coupe globalement les fonctions IA (génération d'offres, analyse de candidatures, assistance mémoire)."
                checked={config.aiEnabled}
                disabled={false}
              />
              <ConfigToggle
                field="externalOffersEnabled"
                label="Synchronisation Offres Externes"
                description="Import automatique des offres des partenaires externes vers le portail."
                checked={config.externalOffersEnabled}
                disabled={false}
              />
            </div>
          </div>

          <Card className="rounded-xl border-slate-200/80 bg-white shadow-sm">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0852dd]">
                <IconSpeakerphone className="h-4 w-4" aria-hidden="true" /> Diffusion de Notification / E-mail ciblé
              </CardTitle>
              <CardDescription className="text-xs">
                Envoie une notification in-app (cloche StageTrack) à la cible choisie, avec e-mail Gmail optionnel. Toute diffusion est journalisée dans l&apos;audit.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BroadcastForm disabled={false} />
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
