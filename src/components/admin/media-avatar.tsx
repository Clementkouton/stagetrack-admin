"use client";

import { useState } from "react";
import { initials, avatarColor } from "@/lib/admin/format";

/**
 * Avatars & logos réels (URLs stockées en base par le seed du portail
 * StageTrack : portraits randomuser.me / GitHub, logos officiels des
 * entreprises et universités).
 *
 * Rendu avec un <img> standard (pas next/image) pour rester compatible avec
 * toutes les origines distantes, et avec un repli élégant : en cas d'URL
 * null, vide ou en échec de chargement (onError), on affiche une pastille
 * colorée avec les initiales — jamais d'image cassée.
 */

type MediaProps = {
  src: string | null | undefined;
  label: string; // Nom complet utilisé pour les initiales de repli
  size?: number; // Taille en px (défaut 32)
  className?: string;
};

function FallbackCircle({ label, size, rounded }: { label: string; size: number; rounded: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center font-bold text-white ${rounded}`}
      style={{ width: size, height: size, backgroundColor: avatarColor(label), fontSize: Math.max(10, size * 0.34) }}
      aria-hidden="true"
    >
      {initials(label)}
    </span>
  );
}

/** Logo d'entité (entreprise / université) : fond blanc + object-contain. */
export function EntityLogo({ src, label, size = 32, className = "" }: MediaProps) {
  const [failed, setFailed] = useState(false);
  const usable = typeof src === "string" && src.trim().length > 0 && !failed;
  if (!usable) return <FallbackCircle label={label} size={size} rounded="rounded-lg" />;
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`Logo ${label}`}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain p-1"
      />
    </span>
  );
}

/** Avatar utilisateur (photo de profil) : object-cover, rond. */
export function UserAvatar({ src, label, size = 32, className = "" }: MediaProps) {
  const [failed, setFailed] = useState(false);
  const usable = typeof src === "string" && src.trim().length > 0 && !failed;
  if (!usable) return <FallbackCircle label={label} size={size} rounded="rounded-full" />;
  return (
    <span className={`shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white ${className}`} style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`Photo de ${label}`}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
