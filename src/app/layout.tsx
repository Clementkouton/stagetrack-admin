import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StageTrack Control — Centre de Supervision & Gouvernance",
  description:
    "Plateforme d'administration séparée de StageTrack : supervision des acteurs, gouvernance des contenus, journaux d'activité, monitoring IA et maintenance de la plateforme nationale de stages de la République du Bénin.",
  // favicon : fichier conventionnel src/app/icon.svg (logo officiel vectorisé)
};

export const viewport: Viewport = {
  themeColor: "#0852dd",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full scroll-smooth antialiased" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Police de marque chargée en CDN : si le réseau est indisponible,
            la pile système définie dans --font-jakarta prend le relais. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap"/>
        {/* PWA — thème Vert Sapin StageTrack */}
        <meta name="theme-color" content="#0B3B70" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900">
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
