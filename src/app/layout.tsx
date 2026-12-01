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
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900">
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
