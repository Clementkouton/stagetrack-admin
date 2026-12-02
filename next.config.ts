import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages d'administration dynamiques (cookies de session, données temps réel) :
  // le Cache Components expérimental est désactivé pour garantir un rendu
  // toujours frais de la console de supervision.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Logos officiels servis en SVG vectoriel (assets statiques internes de
    // confiance) — configuration durcie recommandée par la documentation Next.js.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Avatars & logos réels stockés en base (URLs https : randomuser.me,
    // avatars GitHub, favicon Google, Vercel Blob…) générés par le seed du
    // portail StageTrack — affichés via <EntityLogo /> et <UserAvatar />.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;
