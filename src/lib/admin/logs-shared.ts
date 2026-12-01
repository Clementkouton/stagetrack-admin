import type { LogActorCategory } from "@prisma/client";

/** Onglets du module Journaux : ALL + 6 catégories + audit admin. */
export type LogTab = "ALL" | LogActorCategory | "ADMIN_AUDIT";

export const LOG_TABS: LogTab[] = [
  "ALL",
  "STUDENT",
  "COMPANY_ADMIN",
  "TUTOR",
  "UNIVERSITY_ADMIN",
  "HEAD_OF_DEPT",
  "SUPERVISOR",
  "ADMIN_AUDIT",
];
