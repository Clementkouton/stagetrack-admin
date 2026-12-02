"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  IconLayoutDashboard,
  IconListDetails,
  IconUsers,
  IconBuildingFactory2,
  IconSchool,
  IconBooks,
  IconAlertTriangle,
  IconFileCertificate,
  IconTicket,
  IconTrash,
  IconCpu,
  IconSettings,
  IconUserShield,
  IconLogout,
  IconTriangleSquareCircle,
} from "@tabler/icons-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { logoutAdminAction } from "@/lib/admin/auth-actions";
import { ADMIN_ROLE_LABELS } from "@/lib/admin/constants";
import type { AdminRole } from "@prisma/client";

type NavIcon = React.ForwardRefExoticComponent<
  { className?: string; "aria-hidden"?: "true" | "false" } & React.RefAttributes<SVGSVGElement>
>;

type NavItem = {
  label: string;
  href: string;
  icon: NavIcon;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Supervision",
    items: [
      { label: "Vue d'ensemble", href: "/dashboard", icon: IconLayoutDashboard },
      { label: "Journaux d'activité", href: "/logs", icon: IconListDetails },
    ],
  },
  {
    label: "Acteurs & Contenus",
    items: [
      { label: "Utilisateurs", href: "/utilisateurs", icon: IconUsers },
      { label: "Entreprises & Offres", href: "/entreprises", icon: IconBuildingFactory2 },
      { label: "Universités & Écoles", href: "/universites", icon: IconSchool },
      { label: "Bibliothèque Mémoires", href: "/bibliotheque", icon: IconBooks },
    ],
  },
  {
    label: "Sécurité & Qualité",
    items: [
      { label: "Anomalies & Litiges", href: "/anomalies", icon: IconAlertTriangle },
      { label: "Vérification Documents", href: "/documents", icon: IconFileCertificate },
      { label: "Tickets Support", href: "/support", icon: IconTicket },
      { label: "Corbeille & Historique", href: "/corbeille", icon: IconTrash },
    ],
  },
  {
    label: "Système",
    items: [
      { label: "Monitoring IA & Stats", href: "/monitoring-ia", icon: IconCpu },
      { label: "Maintenance & Diffusion", href: "/maintenance", icon: IconSettings },
      { label: "Équipe Admin & Audit", href: "/equipe-admin", icon: IconUserShield },
    ],
  },
];

const ROLE_BADGE_CLASSES: Record<AdminRole, string> = {
  SUPER_ADMIN: "bg-[#3abd41]/25 text-[#F3D66A] border border-[#3abd41]/50",
  MODERATOR: "bg-[#d9f2b4]/20 text-[#d9f2b4] border border-[#d9f2b4]/40",
  AUDITOR: "bg-white/10 text-[#B9CCE4] border border-white/20",
};

export type AdminShellProps = {
  adminName: string;
  adminEmail: string;
  adminRole: AdminRole;
  maintenanceActive: boolean;
  trashCount: number;
  children: React.ReactNode;
};

function roleIcon(role: AdminRole): string {
  if (role === "SUPER_ADMIN") return "SA";
  if (role === "MODERATOR") return "MO";
  return "AU";
}

export function AdminShell({ adminName, adminEmail, adminRole, maintenanceActive, trashCount, children }: AdminShellProps) {
  const pathname = usePathname();
  const currentTitle =
    NAV_GROUPS.flatMap((group) => group.items).find((item) => pathname.startsWith(item.href))?.label ?? "Vue d'ensemble";

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="border-none">
        <SidebarHeader className="border-b border-white/10 bg-[#0852dd] py-4">
          <div className="flex items-center gap-2.5 px-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
              <Image src="/branding/logo-icon.svg" alt="Logo StageTrack" width={34} height={34} className="object-contain" />
            </span>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-bold text-white">StageTrack Control</p>
              <p className="truncate text-[10px] leading-tight text-[#8FA9C9]">Supervision &amp; Gouvernance</p>
            </div>
          </div>
          <div className="px-3 pt-3 group-data-[collapsible=icon]:hidden">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${ROLE_BADGE_CLASSES[adminRole]}`}
            >
              <IconTriangleSquareCircle className="h-3 w-3" aria-hidden="true" />
              {roleIcon(adminRole)} · {ADMIN_ROLE_LABELS[adminRole]}
            </span>
          </div>
        </SidebarHeader>

        <SidebarContent className="bg-[#0852dd] admin-scroll">
          {NAV_GROUPS.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-wider text-[#6E8DB4]">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const active = pathname.startsWith(item.href);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          render={<Link href={item.href} />}
                          isActive={active}
                          tooltip={item.label}
                          className={`data-[active=true]:bg-[#082a52] data-[active=true]:text-white data-[active=true]:border-l-2 data-[active=true]:border-[#3abd41] data-[active=true]:rounded-l-none hover:bg-[#082a52]/70 hover:text-white text-[#DCE8F7]`}
                        >
                          <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                          <span className="text-[13px]">{item.label}</span>
                          {item.href === "/corbeille" && trashCount > 0 ? (
                            <span className="ml-auto rounded-full bg-[#3abd41] px-1.5 py-0.5 text-[10px] font-bold text-white" title={`${trashCount} élément(s) dans la corbeille`}>
                              {trashCount}
                            </span>
                          ) : null}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="border-t border-white/10 bg-[#0852dd]">
          <div className="flex items-center gap-2 px-3 py-3 group-data-[collapsible=icon]:hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#082a52] text-xs font-bold text-[#d9f2b4]">
              {adminName
                .split(" ")
                .slice(0, 2)
                .map((part) => part.charAt(0))
                .join("")}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{adminName}</p>
              <p className="truncate text-[10px] text-[#8FA9C9]">{adminEmail}</p>
            </div>
            <form action={logoutAdminAction}>
              <button
                type="submit"
                title="Se déconnecter"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#8FA9C9] transition hover:bg-[#082a52] hover:text-white"
              >
                <IconLogout className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="bg-[#F8FAFC]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:px-6">
          <SidebarTrigger className="text-slate-500 hover:text-[#0852dd]" aria-label="Basculer la barre latérale" />
          <div className="h-5 w-px bg-slate-200" aria-hidden="true" />
          <h1 className="truncate text-sm font-semibold text-[#0852dd]">{currentTitle}</h1>
          <div className="ml-auto flex items-center gap-3">
            {maintenanceActive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                Maintenance active
              </span>
            ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d9f2b4] bg-[#d9f2b4]/40 px-2.5 py-1 text-[11px] font-semibold text-[#166534]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3abd41]" aria-hidden="true" />
                Production normale
              </span>
            )}
            <span className="hidden text-xs text-slate-400 md:inline">
              {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </span>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
