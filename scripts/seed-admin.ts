/**
 * ============================================================
 * StageTrack Control — Script d'initialisation administrateur
 * ------------------------------------------------------------
 *   bunx tsx scripts/seed-admin.ts
 *
 * Crée :
 *   1. Le compte Super-Admin principal : Clément Kouton
 *      (admin@stagetrack.bj / AdminStageTrack@2026!)
 *      + 1 Modérateur et 1 Auditeur de démonstration ;
 *   2. La configuration système globale (SystemConfig id "global") ;
 *   3. Un jeu de données réaliste (universités, entreprises,
 *      offres, stages, conventions, mémoires soutenus) ;
 *   4. Des ActivityLog couvrant les 7 catégories d'acteurs,
 *      des SupportTicket et des AiUsageLog pour que tous les
 *      tableaux de bord soient immédiatement vivants.
 *
 * Le script est idempotent : les entités uniques sont créées par
 * upsert, et les journaux ne sont générés que s'ils sont vides.
 * ============================================================
 */

import { PrismaClient, type AdminRole, type LogActorCategory } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const db = new PrismaClient();

// ------------------------------------------------------------
// Utilitaires de hachage (identiques à la plateforme StageTrack)
// ------------------------------------------------------------
function hashPassword(password: string): string {
  const saltHex = randomBytes(16).toString("hex");
  const hashHex = scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${hashHex}`;
}

function daysAgo(n: number, hourOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9 + hourOffset, (n * 7) % 60, 0, 0);
  return d;
}

// ------------------------------------------------------------
// Comptes administrateurs
// ------------------------------------------------------------
const ADMIN_ACCOUNTS: Array<{
  fullName: string;
  email: string;
  password: string;
  role: AdminRole;
}> = [
  {
    fullName: "Clément Kouton",
    email: "admin@stagetrack.bj",
    password: "AdminStageTrack@2026!",
    role: "SUPER_ADMIN",
  },
  {
    fullName: "Sèdjro Ahouansou",
    email: "moderateur@stagetrack.bj",
    password: "Moderation@2026!",
    role: "MODERATOR",
  },
  {
    fullName: "Marie-Claire Agbodjan",
    email: "auditeur@stagetrack.bj",
    password: "Audit@2026!",
    role: "AUDITOR",
  },
];

// ------------------------------------------------------------
// Données de référence réalistes (République du Bénin)
// ------------------------------------------------------------
const UNIVERSITIES = [
  {
    acronym: "INSTI",
    name: "Institut des Sciences et Technologies de l'Innovation (INSTI) — Lokossa",
    city: "Lokossa",
    email: "direction@insti.edu.bj",
    departments: [
      { name: "Génie Électrique et Informatique", code: "GEI", specialties: ["Informatique Industrielle", "Réseaux & Télécoms", "Automatisation"] },
      { name: "Génie Mécanique et Productique", code: "GMP", specialties: ["Maintenance Industrielle", "Productique"] },
    ],
  },
  {
    acronym: "IFRI",
    name: "Institut de Formation et de Recherche en Informatique (IFRI)",
    city: "Cotonou",
    email: "direction@ifri.bj",
    departments: [
      { name: "Informatique Fondamentale & Appliquée", code: "IFA", specialties: ["Génie Logiciel", "Data Science", "Sécurité Informatique"] },
      { name: "Systèmes d'Information & Réseaux", code: "SIR", specialties: ["Administration Réseaux", "Cloud & DevOps"] },
    ],
  },
  {
    acronym: "ENEAM",
    name: "École Nationale d'Économie Appliquée et de Management (ENEAM)",
    city: "Cotonou",
    email: "direction@eneam.uac.bj",
    departments: [
      { name: "Gestion des Entreprises", code: "GE", specialties: ["Ressources Humaines", "Marketing", "Finance"] },
      { name: "Statistique & Planification", code: "SP", specialties: ["Statistique Appliquée", "Démographie"] },
    ],
  },
  {
    acronym: "EPAC",
    name: "École Polytechnique d'Abomey-Calavi (EPAC)",
    city: "Abomey-Calavi",
    email: "direction@epac.uac.bj",
    departments: [
      { name: "Génie Civil", code: "GC", specialties: ["Bâtiment & Travaux Publics", "Hydrologie"] },
      { name: "Génie Électrique", code: "GE", specialties: ["Électrotechnique", "Automatismes"] },
    ],
  },
];

const COMPANIES = [
  { name: "MTN Bénin", sector: "Télécommunications", city: "Cotonou", email: "rh@mtn-benin.bj", verified: true },
  { name: "Moov Africa Bénin", sector: "Télécommunications", city: "Cotonou", email: "rh@moov-africa.bj", verified: true },
  { name: "Orabank Bénin", sector: "Banque & Finance", city: "Cotonou", email: "stages@orabank-benin.bj", verified: true },
  { name: "Arise IIP — Zone Industrielle de Sèmè", sector: "Industrie & Logistique", city: "Sèmè-Podji", email: "hr@ariseip.bj", verified: true },
  { name: "Société Béninoise d'Énergie Électrique (SBEE)", sector: "Énergie", city: "Cotonou", email: "stages@sbee.bj", verified: true },
  { name: "Etrilabs", sector: "Technologie & Innovation", city: "Cotonou", email: "contact@etrilabs.bj", verified: true },
  { name: "AgroBiotech SA", sector: "Agro-industrie", city: "Bohicon", email: "info@agrobiotech.bj", verified: false },
  { name: "DigitalBoost Consulting", sector: "Conseil en Numérique", city: "Porto-Novo", email: "admin@digitalboost.bj", verified: false },
];

const STUDENTS: Array<{ matricule: string; fullName: string; email: string; uni: string; dept: string; level: string; specialty: string }> = [
  { matricule: "24A034GEI", fullName: "Ayélé Kpossou", email: "ayele.kpossou@insti.edu.bj", uni: "INSTI", dept: "GEI", level: "Licence 3", specialty: "Réseaux & Télécoms" },
  { matricule: "23B112GEI", fullName: "Rodrigue Amoussou", email: "rodrigue.amoussou@insti.edu.bj", uni: "INSTI", dept: "GEI", level: "Master 2", specialty: "Informatique Industrielle" },
  { matricule: "22C058GMP", fullName: "Fidèle Adjovi", email: "fidele.adjovi@insti.edu.bj", uni: "INSTI", dept: "GMP", level: "Master 1", specialty: "Maintenance Industrielle" },
  { matricule: "23IFRI0412", fullName: "Chimène Dossou", email: "chimene.dossou@ifri.bj", uni: "IFRI", dept: "IFA", level: "Master 2", specialty: "Génie Logiciel" },
  { matricule: "24IFRI0231", fullName: "Yannick Tossou", email: "yannick.tossou@ifri.bj", uni: "IFRI", dept: "SIR", level: "Licence 3", specialty: "Cloud & DevOps" },
  { matricule: "22IFRI0178", fullName: "Grâce Ahounou", email: "grace.ahounou@ifri.bj", uni: "IFRI", dept: "IFA", level: "Master 2", specialty: "Data Science" },
  { matricule: "23ENEAM0765", fullName: "Sylvain Houénou", email: "sylvain.houenou@eneam.uac.bj", uni: "ENEAM", dept: "GE", level: "Master 1", specialty: "Ressources Humaines" },
  { matricule: "24ENEAM0451", fullName: "Inès Bio Yerima", email: "ines.bioyerima@eneam.uac.bj", uni: "ENEAM", dept: "SP", level: "Licence 3", specialty: "Statistique Appliquée" },
  { matricule: "23EPAC0233", fullName: "Nourou Dine Sanni", email: "nourou.sanni@epac.uac.bj", uni: "EPAC", dept: "GC", level: "Master 2", specialty: "Bâtiment & Travaux Publics" },
  { matricule: "24EPAC0310", fullName: "Pélagie Zinsou", email: "pelagie.zinsou@epac.uac.bj", uni: "EPAC", dept: "GE", level: "Licence 3", specialty: "Électrotechnique" },
  { matricule: "23B093GEI", fullName: "Ibrahim Lokossou", email: "ibrahim.lokossou@insti.edu.bj", uni: "INSTI", dept: "GEI", level: "Master 2", specialty: "Automatisation" },
  { matricule: "24IFRI0355", fullName: "Béatrice Agbodjeto", email: "beatrice.agbodjeto@ifri.bj", uni: "IFRI", dept: "IFA", level: "Licence 3", specialty: "Sécurité Informatique" },
];

const OFFERS: Array<{ company: string; title: string; sector: string; city: string; duration: string; workMode: string; contractType: string; gratification: string; suspicious?: string }> = [
  { company: "MTN Bénin", title: "Stagiaire Ingénieur Réseaux & Infrastructure", sector: "Télécommunications", city: "Cotonou", duration: "6 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "90 000 FCFA / mois" },
  { company: "MTN Bénin", title: "Stagiaire Data Analyst — Customer Intelligence", sector: "Télécommunications", city: "Cotonou", duration: "4 mois", workMode: "HYBRIDE", contractType: "STAGE_ACADEMIQUE", gratification: "85 000 FCFA / mois" },
  { company: "Moov Africa Bénin", title: "Stagiaire DevOps & Automatisation Réseaux", sector: "Télécommunications", city: "Cotonou", duration: "6 mois", workMode: "SUR_SITE", contractType: "PRE_EMBAUCHE", gratification: "100 000 FCFA / mois" },
  { company: "Orabank Bénin", title: "Stagiaire Développeur Application Bancaire", sector: "Banque & Finance", city: "Cotonou", duration: "6 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "75 000 FCFA / mois" },
  { company: "Orabank Bénin", title: "Stagiaire Analyste Risques & Conformité", sector: "Banque & Finance", city: "Cotonou", duration: "3 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "70 000 FCFA / mois" },
  { company: "Arise IIP — Zone Industrielle de Sèmè", title: "Stagiaire Maintenance Électrotechnique", sector: "Industrie & Logistique", city: "Sèmè-Podji", duration: "5 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "80 000 FCFA / mois" },
  { company: "Société Béninoise d'Énergie Électrique (SBEE)", title: "Stagiaire Technicien Supérieur Distribution Électrique", sector: "Énergie", city: "Cotonou", duration: "4 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "60 000 FCFA / mois" },
  { company: "Etrilabs", title: "Stagiaire Développeur Full-Stack (Next.js)", sector: "Technologie & Innovation", city: "Cotonou", duration: "6 mois", workMode: "HYBRIDE", contractType: "PRE_EMBAUCHE", gratification: "95 000 FCFA / mois" },
  { company: "Etrilabs", title: "Stagiaire Ingénieur Machine Learning", sector: "Technologie & Innovation", city: "Cotonou", duration: "6 mois", workMode: "TELETRAVAIL", contractType: "STAGE_ACADEMIQUE", gratification: "90 000 FCFA / mois" },
  { company: "AgroBiotech SA", title: "Stagiaire Quality Control & Process", sector: "Agro-industrie", city: "Bohicon", duration: "4 mois", workMode: "SUR_SITE", contractType: "STAGE_ACADEMIQUE", gratification: "55 000 FCFA / mois" },
  { company: "DigitalBoost Consulting", title: "Emploi immédiat — gagnez de l'argent facile depuis chez vous", sector: "Conseil en Numérique", city: "Porto-Novo", duration: "1 mois", workMode: "TELETRAVAIL", contractType: "PRE_EMBAUCHE", gratification: "500 000 FCFA / semaine", suspicious: "Mots-clés suspects détectés : « argent facile », « gains rapides » + lien abrégé externe bit.ly dans la description" },
];

const THESES: Array<{ matricule: string; title: string; company: string; mention: string | null; grade: number | null; supervisor: string }> = [
  { matricule: "23B112GEI", title: "Conception d'un système de supervision IoT pour l'automatisation des réseaux électriques de distribution à Lokossa", company: "Société Béninoise d'Énergie Électrique (SBEE)", mention: "Très Bien", grade: 16.4, supervisor: "Dr. Éric Sènou" },
  { matricule: "23IFRI0412", title: "Architecture micro-services sécurisée pour les transactions bancaires mobiles en zone UEMOA", company: "Orabank Bénin", mention: "Bien", grade: 15.2, supervisor: "Dr. Nathalie Kpadonou" },
  { matricule: "22IFRI0178", title: "Analyse prédictive du churn client par apprentissage automatique dans le secteur des télécoms béninois", company: "MTN Bénin", mention: "Très Bien", grade: 17.0, supervisor: "Dr. Éric Sènou" },
  { matricule: "23EPAC0233", title: "Étude hydrologique et dimensionnement des ouvrages de drainage du bassin de Sèmè-Podji", company: "Arise IIP — Zone Industrielle de Sèmè", mention: "Bien", grade: 14.8, supervisor: "Ing. Rachidatou Bio" },
  { matricule: "23ENEAM0765", title: "Impact de l'onboarding digital sur la fidélisation des talents jeunes dans les entreprises béninoises", company: "Moov Africa Bénin", mention: "Assez Bien", grade: 13.5, supervisor: "Dr. Paul Agbo" },
  { matricule: "22C058GMP", title: "Optimisation de la maintenance préventive des lignes de conditionnement agro-industrielles", company: "AgroBiotech SA", mention: "Bien", grade: 15.0, supervisor: "Ing. Rachidatou Bio" },
  { matricule: "24A034GEI", title: "Déploiement d'une infrastructure Wi-Fi maillée haute densité pour campus connectés", company: "MTN Bénin", mention: null, grade: null, supervisor: "Dr. Éric Sènou" },
  { matricule: "24IFRI0231", title: "Pipelines CI/CD souverains pour applications gouvernementales hébergées au Bénin", company: "Etrilabs", mention: null, grade: null, supervisor: "Dr. Nathalie Kpadonou" },
];

// ------------------------------------------------------------
// Journaux d'activité par catégorie
// ------------------------------------------------------------
const ACTIVITY_TEMPLATES: Record<Exclude<LogActorCategory, "SYSTEM">, Array<{ action: string; description: string; target?: string }>> = {
  STUDENT: [
    { action: "AUTH_LOGIN", description: "Connexion à l'espace étudiant depuis Chrome / Android" },
    { action: "CV_UPDATED", description: "Mise à jour du CV et des compétences techniques", target: "StudentProfile" },
    { action: "CANDIDATURE_SENT", description: "Candidature envoyée à une offre de stage", target: "Candidature" },
    { action: "JOURNAL_SUBMITTED", description: "Journal hebdomadaire de stage déposé (semaine 6)", target: "WeeklyJournal" },
    { action: "THESIS_UPLOADED", description: "Nouvelle version du mémoire téléversée (v2 — chapitres 1 & 2)", target: "ThesisRevision" },
    { action: "CONVENTION_SIGNED", description: "Signature numérique de la convention de stage apposée", target: "Convention" },
  ],
  COMPANY_ADMIN: [
    { action: "OFFER_PUBLISHED", description: "Publication d'une nouvelle offre de stage", target: "Offer" },
    { action: "CANDIDATURE_ACCEPTED", description: "Candidature acceptée — stage confirmé", target: "Candidature" },
    { action: "PRESENCE_VALIDATED", description: "Feuille de présence hebdomadaire validée", target: "PresenceSheet" },
    { action: "EVALUATION_FINALIZED", description: "Évaluation finale du stagiaire renseignée", target: "Evaluation" },
    { action: "INCIDENT_REPORTED", description: "Signalement d'incident transmis à l'université", target: "InternshipIncident" },
  ],
  TUTOR: [
    { action: "TASK_ASSIGNED", description: "Nouvelle tâche attribuée au stagiaire (semaine 5)", target: "InternshipTask" },
    { action: "JOURNAL_FEEDBACK", description: "Retour écrit laissé sur le journal hebdomadaire", target: "WeeklyJournal" },
    { action: "MESSAGE_SENT", description: "Message envoyé dans le fil de la messagerie tripartite", target: "StageMessage" },
    { action: "SCOPING_APPROVED", description: "Cahier des charges du stage co-validé", target: "Intern" },
  ],
  UNIVERSITY_ADMIN: [
    { action: "STUDENT_IMPORTED", description: "Import CSV de matricules pré-certifiés d'une promotion", target: "AllowedMatricule" },
    { action: "DEPARTMENT_CREATED", description: "Nouveau département pédagogique créé", target: "Department" },
    { action: "CALENDAR_UPDATED", description: "Calendrier académique mis à jour (fenêtre de démarrage des stages)", target: "UniversityProfile" },
  ],
  HEAD_OF_DEPT: [
    { action: "CONVENTION_PEDAGOGICAL_VISA", description: "Visa pédagogique apposé sur une convention de stage", target: "Convention" },
    { action: "DEFENSE_SCHEDULED", description: "Soutenance programmée (date, salle et jury confirmés)", target: "Intern" },
    { action: "REQUEST_APPROVED", description: "Demande de prolongation de stage approuvée", target: "DepartmentRequest" },
    { action: "TRANSFER_APPROVED", description: "Transfert d'étudiant entre départements arbitré", target: "DepartmentTransferRequest" },
  ],
  SUPERVISOR: [
    { action: "THESIS_TOPIC_APPROVED", description: "Thème de mémoire validé par le Maître de Mémoire", target: "Intern" },
    { action: "SUPERVISION_SESSION_PLANNED", description: "Séance d'encadrement planifiée (visioconférence)", target: "SupervisionSession" },
    { action: "REVISION_REQUESTED", description: "Corrections demandées sur la version du mémoire", target: "ThesisRevision" },
    { action: "READY_TO_DEFEND", description: "Bon à soutenir délivré au stagiaire", target: "Intern" },
  ],
};

const SYSTEM_ACTIONS = [
  { action: "BACKUP_COMPLETED", description: "Sauvegarde automatique des données terminée avec succès" },
  { action: "AI_BATCH_ANALYSIS", description: "Analyse IA groupée des nouvelles candidatures exécutée" },
  { action: "EXTERNAL_OFFERS_SYNC", description: "Synchronisation des offres externes partenaires exécutée" },
  { action: "EMAIL_BATCH_SENT", description: "Envoi groupé de notifications email aux acteurs planifiés" },
];

// ------------------------------------------------------------
// Helpers d'idempotence relationnelle
// ------------------------------------------------------------
async function ensureUser(email: string, password: string, fullName: string, role: "STUDENT" | "COMPANY" | "UNIVERSITY", createdAt: Date) {
  return db.user.upsert({
    where: { email },
    update: { fullName, role },
    create: { email, passwordHash: hashPassword(password), fullName, role, profileCompleted: true, createdAt },
  });
}

async function main() {
  console.log("Seed StageTrack Control — démarrage…");

  // ==========================================================
  // 1. Comptes SuperAdmin
  // ==========================================================
  for (const account of ADMIN_ACCOUNTS) {
    await db.superAdmin.upsert({
      where: { email: account.email },
      update: { fullName: account.fullName, role: account.role, isActive: true },
      create: {
        fullName: account.fullName,
        email: account.email,
        passwordHash: hashPassword(account.password),
        role: account.role,
        isActive: true,
        lastLoginAt: null,
        createdAt: daysAgo(120),
      },
    });
  }
  console.log("3 comptes SuperAdmin (Super-Admin, Modérateur, Auditeur)");

  // ==========================================================
  // 2. Configuration système globale
  // ==========================================================
  const existingConfig = await db.systemConfig.findUnique({ where: { id: "global" } });
  if (!existingConfig) {
    await db.systemConfig.create({ data: { id: "global" } });
    console.log("SystemConfig (singleton global) initialisée");
  } else {
    console.log("SystemConfig déjà présente — inchangée");
  }

  // ==========================================================
  // 3. Universités, départements, matricules pré-certifiés
  // ==========================================================
  const uniMap = new Map<string, { uniId: string; deptIds: Record<string, string> }>();
  for (const [i, u] of UNIVERSITIES.entries()) {
    const user = await ensureUser(u.email, "StageTrack@2026", `Direction ${u.acronym}`, "UNIVERSITY", daysAgo(110 - i * 5));
    const uni = await db.universityProfile.upsert({
      where: { acronym: u.acronym },
      update: { name: u.name, city: u.city, isVerified: true },
      create: { userId: user.id, name: u.name, acronym: u.acronym, city: u.city, isVerified: true, createdAt: daysAgo(110 - i * 5) },
    });
    const deptIds: Record<string, string> = {};
    for (const d of u.departments) {
      const dep = await db.department.upsert({
        where: { universityId_code: { universityId: uni.id, code: d.code } },
        update: { name: d.name, specialties: d.specialties },
        create: { universityId: uni.id, name: d.name, code: d.code, specialties: d.specialties, createdAt: daysAgo(105 - i * 5) },
      });
      deptIds[d.code] = dep.id;
    }
    // Un chef de département sur le premier département (journaux HEAD_OF_DEPT)
    const headEmail = `chef.dept@${u.email.split("@")[1]}`;
    const headUser = await ensureUser(headEmail, "StageTrack@2026", `Chef de Département ${u.departments[0].code} ${u.acronym}`, "UNIVERSITY", daysAgo(100 - i * 5));
    const existingHead = await db.universityMember.findFirst({ where: { userId: headUser.id } });
    if (!existingHead) {
      await db.universityMember.create({
        data: {
          userId: headUser.id,
          universityId: uni.id,
          departmentId: deptIds[u.departments[0].code],
          role: "HEAD_OF_DEPARTMENT",
          title: `Chef du Département ${u.departments[0].code}`,
          createdAt: daysAgo(100 - i * 5),
        },
      });
    }
    uniMap.set(u.acronym, { uniId: uni.id, deptIds });
  }
  console.log(`${UNIVERSITIES.length} universités + départements + chefs de département`);

  // Matricules pré-certifiés
  const matriculeCount = await db.allowedMatricule.count();
  if (matriculeCount === 0) {
    const MATRICS: Array<{ uni: string; dept: string; matricule: string; fullName: string; level: string }> = [
      { uni: "INSTI", dept: "GEI", matricule: "25A001GEI", fullName: "Kossi Adande", level: "L1" },
      { uni: "INSTI", dept: "GEI", matricule: "25A002GEI", fullName: "Manuela Kiki", level: "L1" },
      { uni: "INSTI", dept: "GEI", matricule: "25A003GEI", fullName: "Bertin Adjallé", level: "L2" },
      { uni: "INSTI", dept: "GMP", matricule: "25B001GMP", fullName: "Sarah Tchakpé", level: "L1" },
      { uni: "INSTI", dept: "GMP", matricule: "25B002GMP", fullName: "Oscar Gbedemah", level: "L3" },
      { uni: "IFRI", dept: "IFA", matricule: "25IFRI0011", fullName: "Loïc Ahounou", level: "L1" },
      { uni: "IFRI", dept: "IFA", matricule: "25IFRI0012", fullName: "Trésor Dové", level: "L2" },
      { uni: "IFRI", dept: "SIR", matricule: "25IFRI0013", fullName: "Awa Soumanou", level: "L3" },
      { uni: "IFRI", dept: "SIR", matricule: "25IFRI0014", fullName: "Junior Kanhonou", level: "M1" },
      { uni: "IFRI", dept: "IFA", matricule: "25IFRI0015", fullName: "Carmelle Bocco", level: "M1" },
      { uni: "ENEAM", dept: "GE", matricule: "25ENEAM0101", fullName: "Rachelle Djenontin", level: "L2" },
      { uni: "ENEAM", dept: "GE", matricule: "25ENEAM0102", fullName: "Wilfried Amoussouga", level: "L3" },
      { uni: "ENEAM", dept: "SP", matricule: "25ENEAM0103", fullName: "Halima Chitou", level: "M2" },
      { uni: "EPAC", dept: "GC", matricule: "25EPAC0501", fullName: "Fragis Houngbédji", level: "L1" },
      { uni: "EPAC", dept: "GC", matricule: "25EPAC0502", fullName: "Donatien Ayélévi", level: "L2" },
      { uni: "EPAC", dept: "GE", matricule: "25EPAC0503", fullName: "Yasmine Gbaguidi", level: "L3" },
    ];
    for (const m of MATRICS) {
      const ctx = uniMap.get(m.uni);
      if (!ctx) continue;
      await db.allowedMatricule.create({
        data: {
          universityId: ctx.uniId,
          departmentId: ctx.deptIds[m.dept],
          matricule: m.matricule,
          fullName: m.fullName,
          level: m.level,
          imported: false,
          createdAt: daysAgo(40),
        },
      });
    }
    console.log(`${MATRICS.length} matricules pré-certifiés`);
  }

  // ==========================================================
  // 4. Entreprises + membres d'équipe
  // ==========================================================
  const companyMap = new Map<string, { companyId: string; rhUserId: string; tutorId: string; tutorName: string; rhEmail: string }>();
  for (const [i, c] of COMPANIES.entries()) {
    const company = await db.company.upsert({
      where: { name: c.name },
      update: { sector: c.sector, city: c.city, isVerified: c.verified },
      create: {
        name: c.name,
        sector: c.sector,
        city: c.city,
        description: `${c.name} — entreprise béninoise active dans le secteur « ${c.sector} » à ${c.city}, partenaire du programme de stages StageTrack.`,
        website: null,
        isVerified: c.verified,
        createdAt: daysAgo(95 - i * 4),
      },
    });
    const rhUser = await ensureUser(c.email, "StageTrack@2026", `Admin RH — ${c.name}`, "COMPANY", daysAgo(95 - i * 4));
    const team = await db.teamMember.findFirst({ where: { companyId: company.id, role: "ADMIN_RH" } });
    if (!team) {
      await db.teamMember.create({
        data: { companyId: company.id, userId: rhUser.id, name: `Admin RH — ${c.name}`, email: c.email, role: "ADMIN_RH", position: "Responsable des ressources humaines", active: true, createdAt: daysAgo(95 - i * 4) },
      });
    }
    const tutorEmail = `tuteur@${c.email.split("@")[1]}`;
    const tutorUser = await ensureUser(tutorEmail, "StageTrack@2026", `Tuteur technique — ${c.name}`, "COMPANY", daysAgo(95 - i * 4));
    let tutor = await db.teamMember.findFirst({ where: { companyId: company.id, role: "TUTEUR" } });
    if (!tutor) {
      tutor = await db.teamMember.create({
        data: { companyId: company.id, userId: tutorUser.id, name: `Tuteur technique — ${c.name}`, email: tutorEmail, role: "TUTEUR", position: "Tuteur technique", active: true, createdAt: daysAgo(95 - i * 4) },
      });
    }
    companyMap.set(c.name, { companyId: company.id, rhUserId: rhUser.id, tutorId: tutor.id, tutorName: `Tuteur technique — ${c.name}`, rhEmail: c.email });
  }
  console.log(`${COMPANIES.length} entreprises + équipes RH / tuteurs`);

  // ==========================================================
  // 5. Étudiants (User + StudentProfile)
  // ==========================================================
  const studentMap = new Map<string, { userId: string; profileId: string }>();
  for (const [i, s] of STUDENTS.entries()) {
    const ctx = uniMap.get(s.uni);
    const user = await ensureUser(s.email, "StageTrack@2026", s.fullName, "STUDENT", daysAgo(90 - i * 3));
    const profile = await db.studentProfile.upsert({
      where: { matricule: s.matricule },
      update: { universityId: ctx?.uniId, departmentId: ctx ? ctx.deptIds[s.dept] : null, level: s.level, specialty: s.specialty, fieldOfStudy: s.dept, schoolName: s.uni },
      create: {
        userId: user.id,
        matricule: s.matricule,
        universityId: ctx?.uniId,
        departmentId: ctx ? ctx.deptIds[s.dept] : null,
        schoolName: s.uni,
        fieldOfStudy: s.dept,
        specialty: s.specialty,
        level: s.level,
        phone: `+229 9${(70000000 + i * 1234567).toString().slice(0, 8)}`,
        skills: ["Communication", "Travail d'équipe", s.specialty],
        createdAt: daysAgo(90 - i * 3),
      },
    });
    studentMap.set(s.matricule, { userId: user.id, profileId: profile.id });
  }
  console.log(`${STUDENTS.length} étudiants avec profils complets`);

  // ==========================================================
  // 6. Offres + candidatures
  // ==========================================================
  const offerMap = new Map<string, string>();
  for (const [i, o] of OFFERS.entries()) {
    const ctx = companyMap.get(o.company);
    if (!ctx) continue;
    const existing = await db.offer.findFirst({ where: { companyId: ctx.companyId, title: o.title } });
    if (existing) {
      offerMap.set(o.title, existing.id);
      continue;
    }
    const offer = await db.offer.create({
      data: {
        companyId: ctx.companyId,
        title: o.title,
        sector: o.sector,
        city: o.city,
        duration: o.duration,
        workMode: o.workMode,
        contractType: o.contractType,
        gratification: o.gratification,
        description: o.suspicious
          ? "Opportunity exceptionnelle ! Travaillez depuis chez vous et gagnez de l'argent facile. Inscription sur http://bit.ly/argent-facile-bj — places limitées, contactez notre agent WhatsApp."
          : `Dans le cadre de notre croissance, ${o.company} recherche un(e) stagiaire motivé(e) pour le poste « ${o.title} ». Vous participerez à des projets structurants aux côtés d'équipes expérimentées, avec un accompagnement tutoral formalisé via StageTrack.`,
        missions: o.suspicious
          ? "Prospection commerciale par messages\nRecrutement de nouveaux membres\nAtteinte d'objectifs hebdomadaires de gains"
          : "Participer aux projets techniques de l'équipe\nRédiger des livrables documentés\nAssister les responsables métier dans les analyses",
        skills: o.suspicious
          ? "Aucune compétence requise\nMotivation et sérieux"
          : "Bases solides du domaine\nEsprit d'analyse et de synthèse\nAutonomie et rigueur",
        status: "PUBLIEE",
        isFlagged: Boolean(o.suspicious),
        flagReason: o.suspicious ?? null,
        createdAt: daysAgo(60 - i * 3),
      },
    });
    offerMap.set(o.title, offer.id);
  }
  console.log(`${OFFERS.length} offres (dont 1 en quarantaine automatique)`);

  // Candidatures (2 par offre saine)
  const candidatureCount = await db.candidature.count();
  if (candidatureCount < 10) {
    const healthyOffers = OFFERS.filter((o) => !o.suspicious);
    for (const [i, o] of healthyOffers.entries()) {
      const offerId = offerMap.get(o.title);
      const ctx = companyMap.get(o.company);
      if (!offerId || !ctx) continue;
      const s1 = STUDENTS[i % STUDENTS.length];
      const s2 = STUDENTS[(i + 5) % STUDENTS.length];
      for (const [j, s] of [s1, s2].entries()) {
        const stu = studentMap.get(s.matricule);
        if (!stu) continue;
        await db.candidature.create({
          data: {
            companyId: ctx.companyId,
            offerId,
            studentId: stu.profileId,
            studentName: s.fullName,
            matricule: s.matricule,
            university: s.uni,
            email: s.email,
            phone: `+229 9${(71000000 + j * 9900001 + i * 12345).toString().slice(0, 8)}`,
            cvSummary: `${s.level} ${s.specialty} à l'${s.uni}. Projets académiques en ${s.specialty}, forte motivation pour le secteur « ${o.sector} ».`,
            coverLetter: `Madame, Monsieur,\n\nÉtudiant(e) en ${s.level} (${s.specialty}) à l'${s.uni}, je souhaite rejoindre ${o.company} pour un stage de ${o.duration}. Mon parcours académique en ${s.specialty} correspond au profil recherché.\n\nCordialement,\n${s.fullName}`,
            status: j === 0 ? (i % 3 === 0 ? "ACCEPTEE" : i % 3 === 1 ? "PRESELECTIONNEE" : "NOUVELLE") : "NOUVELLE",
            aiScore: 62 + ((i * 7 + j * 13) % 30),
            aiSummary: `Profil ${s.level} cohérent avec l'offre. Points forts : ${s.specialty}. À confirmer en entretien technique.`,
            aiQuestions: "Présentez un projet académique marquant.\nComment gérez-vous les priorités conflictuelles en équipe ?\nQue savez-vous de notre secteur d'activité ?",
            createdAt: daysAgo(45 - i * 2 - j),
          },
        });
      }
    }
    console.log("Candidatures de démonstration créées");
  }

  // ==========================================================
  // 7. Stages (Intern) + conventions + attestations + évaluations
  // ==========================================================
  for (const [i, t] of THESES.entries()) {
    const stu = STUDENTS.find((s) => s.matricule === t.matricule);
    const ctx = companyMap.get(t.company);
    const stuCtx = studentMap.get(t.matricule);
    const uniCtx = stu ? uniMap.get(stu.uni) : undefined;
    if (!stu || !ctx || !stuCtx || !uniCtx) continue;
    const defended = t.mention !== null;

    const existingIntern = await db.intern.findFirst({ where: { matricule: t.matricule, companyId: ctx.companyId, thesisTitle: t.title } });
    let intern = existingIntern;
    if (!intern) {
      const startOffset = defended ? 220 - i * 5 : 45 - i * 4;
      intern = await db.intern.create({
        data: {
          companyId: ctx.companyId,
          studentId: stuCtx.profileId,
          universityId: uniCtx.uniId,
          departmentId: uniCtx.deptIds[stu.dept],
          name: stu.fullName,
          matricule: t.matricule,
          university: stu.uni,
          email: stu.email,
          position: t.title.startsWith("Stagiaire") ? t.title : `Stagiaire — ${t.title.slice(0, 60)}`,
          tutorId: ctx.tutorId,
          thesisTitle: t.title,
          thesisTopic: `Problématique : ${t.title.charAt(0).toLowerCase() + t.title.slice(1, 90)} — quelles solutions durables et mesurables ?`,
          thesisPlan: "Chapitre 1 : Contexte et problématique\nChapitre 2 : État de l'art\nChapitre 3 : Méthodologie\nChapitre 4 : Résultats & discussion\nChapitre 5 : Conclusion et perspectives",
          thesisStatus: defended ? "READY_TO_DEFEND" : "TOPIC_APPROVED",
          approvedToDefendAt: defended ? daysAgo(30) : null,
          academicYear: "2025-2026",
          rapporteurWritingScore: defended ? 4 : null,
          rapporteurMethodScore: defended ? 4 : null,
          rapporteurResultsScore: defended ? 4 : null,
          rapporteurReport: defended ? "Rapport de lecture globalement satisfaisant, contributions techniques clairement documentées." : null,
          isConfidentialThesis: i === 3,
          finalReportUrl: defended ? "https://drive.stagetrack.bj/memoires/rapport-final.pdf" : null,
          depositedAt: defended ? daysAgo(35) : null,
          defenseStatus: defended ? "DEFENDED" : "NOT_DEPOSITED",
          defenseDate: defended ? daysAgo(20) : null,
          defenseRoom: defended ? "Amphi A — Campus principal" : null,
          juryPresident: defended ? "Dr. Léon Wanvoegbe" : null,
          juryExaminer: defended ? "Ing. Carine Tossou" : null,
          finalDefenseGrade: t.grade,
          finalMention: t.mention,
          publishedInLibrary: true,
          startDate: daysAgo(startOffset),
          endDate: daysAgo(defended ? Math.max(startOffset - 90, 1) : Math.max(startOffset - 120, 1)),
          totalWeeks: 12,
          status: defended ? "TERMINE" : "ACTIF",
          createdAt: daysAgo(startOffset),
        },
      });
    }

    // Convention liée
    const reference = `CV-${t.matricule}-${2026 + (i % 2)}`;
    await db.convention.upsert({
      where: { reference },
      update: {},
      create: {
        companyId: ctx.companyId,
        internId: intern.id,
        reference,
        studentName: stu.fullName,
        university: stu.uni,
        position: intern.position,
        status: defended || i % 3 !== 2 ? "SIGNEE" : "EN_ATTENTE",
        verificationCode: `STK-${t.matricule}-${1000 + i}`,
        signedStudent: true,
        signedCompany: defended || i % 3 !== 2,
        pedagogicalApproved: defended || i % 3 !== 2,
        signedUniversity: defended || i % 3 !== 2,
        departmentId: uniCtx.deptIds[stu.dept],
        startDate: intern.startDate,
        endDate: intern.endDate,
        createdAt: daysAgo(defended ? 240 - i * 5 : 40),
      },
    });

    // Attestation + évaluation pour les stages terminés
    if (defended) {
      const attRef = `AT-${t.matricule}-2026`;
      await db.attestation.upsert({
        where: { reference: attRef },
        update: {},
        create: {
          internId: intern.id,
          reference: attRef,
          verificationCode: `ATV-${t.matricule}-${1000 + i}`,
          content: `Nous attestons que ${stu.fullName} (${t.matricule}) a effectué un stage de 12 semaines au sein de ${t.company}, sous le thème « ${t.title} ». Mention obtenue : ${t.mention}.`,
          generatedAt: daysAgo(15),
        },
      });
      await db.evaluation.upsert({
        where: { internId: intern.id },
        update: {},
        create: {
          internId: intern.id,
          technique: 4,
          ponctualite: 5,
          autonomie: 4,
          espritEquipe: 5,
          appreciation: "Stagiaire rigoureux et autonome, contributions techniques immédiatement exploitables.",
          recommandation: "RECOMMANDE",
          finalized: true,
        },
      });
    }
  }
  console.log(`${THESES.length} stages avec conventions, mémoires et attestations`);

  // Une convention longue en attente (> 15 jours) pour le détecteur d'anomalies
  const pendingOld = await db.convention.findFirst({ where: { status: "EN_ATTENTE", createdAt: { lt: daysAgo(15) } } });
  if (!pendingOld) {
    const ctx = companyMap.get("Société Béninoise d'Énergie Électrique (SBEE)");
    if (ctx) {
      await db.convention.create({
        data: {
          companyId: ctx.companyId,
          reference: "CV-24A034GEI-2027",
          studentName: "Ayélé Kpossou",
          university: "INSTI",
          position: "Stagiaire — Support Réseaux",
          status: "EN_ATTENTE",
          verificationCode: "STK-24A034GEI-1902",
          signedStudent: true,
          departmentId: uniMap.get("INSTI")?.deptIds["GEI"],
          startDate: daysAgo(10),
          endDate: daysAgo(-80),
          createdAt: daysAgo(22),
        },
      });
      console.log("Convention en attente > 15 jours (détecteur d'anomalies)");
    }
  }

  // Comptes étudiants sans onboarding terminé (détecteur d'anomalies)
  const incompleteUsers = await db.user.count({ where: { profileCompleted: false } });
  if (incompleteUsers === 0) {
    await ensureUser("nouvel-etudiant1@insti.edu.bj", "StageTrack@2026", "Estelle Adjalla", "STUDENT", daysAgo(9));
    await db.user.update({ where: { email: "nouvel-etudiant1@insti.edu.bj" }, data: { profileCompleted: false } });
    await ensureUser("nouvel-etudiant2@ifri.bj", "StageTrack@2026", "Marius Kponton", "STUDENT", daysAgo(8));
    await db.user.update({ where: { email: "nouvel-etudiant2@ifri.bj" }, data: { profileCompleted: false } });
    console.log("2 comptes avec onboarding incomplet (détecteur d'anomalies)");
  }

  // Incidents de stage sur deux stages actifs
  const activeInterns = await db.intern.findMany({ where: { status: "ACTIF" }, take: 2, orderBy: { createdAt: "asc" } });
  const incidentSeeds: Array<{ idx: number; severity: string; description: string; days: number }> = [
    { idx: 0, severity: "HIGH", description: "Le stagiaire n'a pas honoré trois séances de travail consécutives sans justification. Un échange avec l'équipe pédagogique est demandé pour clarifier la situation.", days: 6 },
    { idx: 1, severity: "MEDIUM", description: "Retards répétés le matin (plus de 20 minutes, 4 jours sur 5 cette semaine). Une médiation pédagogique est souhaitée.", days: 3 },
  ];
  for (const inc of incidentSeeds) {
    const intern = activeInterns[inc.idx];
    if (!intern) continue;
    const existing = await db.internshipIncident.count({ where: { internshipId: intern.id, resolved: false } });
    if (existing === 0) {
      await db.internshipIncident.create({
        data: { internshipId: intern.id, reportedByName: "Tuteur technique — entreprise d'accueil", severity: inc.severity, description: inc.description, resolved: false, createdAt: daysAgo(inc.days) },
      });
    }
  }
  console.log("Incidents de stage de démonstration");

  // ==========================================================
  // 8. ActivityLog (7 catégories) — uniquement si vide
  // ==========================================================
  const logCount = await db.activityLog.count();
  if (logCount === 0) {
    const catList: Exclude<LogActorCategory, "SYSTEM">[] = ["STUDENT", "COMPANY_ADMIN", "TUTOR", "UNIVERSITY_ADMIN", "HEAD_OF_DEPT", "SUPERVISOR"];
    const identities: Record<string, Array<{ name: string; email: string }>> = {
      STUDENT: STUDENTS.slice(0, 8).map((s) => ({ name: s.fullName, email: s.email })),
      COMPANY_ADMIN: COMPANIES.slice(0, 5).map((c) => ({ name: `Admin RH — ${c.name}`, email: c.email })),
      TUTOR: COMPANIES.slice(0, 4).map((c) => ({ name: `Tuteur technique — ${c.name}`, email: `tuteur@${c.email.split("@")[1]}` })),
      UNIVERSITY_ADMIN: UNIVERSITIES.map((u) => ({ name: `Direction ${u.acronym}`, email: u.email })),
      HEAD_OF_DEPT: UNIVERSITIES.map((u) => ({ name: `Chef de Département — ${u.acronym}`, email: `chef.dept@${u.email.split("@")[1]}` })),
      SUPERVISOR: [
        { name: "Dr. Éric Sènou", email: "eric.senou@insti.edu.bj" },
        { name: "Dr. Nathalie Kpadonou", email: "nathalie.kpadonou@ifri.bj" },
        { name: "Dr. Paul Agbo", email: "paul.agbo@eneam.uac.bj" },
      ],
    };
    let seeded = 0;
    for (let day = 0; day < 30; day++) {
      for (const cat of catList) {
        const people = identities[cat];
        const person = people[(day + seeded) % people.length];
        const templates = ACTIVITY_TEMPLATES[cat];
        const tpl = templates[(day * 3 + seeded) % templates.length];
        const nLogs = 1 + ((day + seeded) % 2);
        for (let k = 0; k < nLogs; k++) {
          await db.activityLog.create({
            data: {
              category: cat,
              actorUserId: null,
              actorName: person.name,
              actorEmail: person.email,
              action: tpl.action,
              description: tpl.description,
              targetType: tpl.target ?? null,
              targetId: null,
              ipAddress: `41.${79 + (day % 6)}.${(seeded * 7) % 255}.${(day * 13) % 255}`,
              metadata: { source: "stagetrack", seeded: true, day: 30 - day },
              createdAt: daysAgo(day, k * 2),
            },
          });
          seeded++;
        }
      }
      const sysTpl = SYSTEM_ACTIONS[day % SYSTEM_ACTIONS.length];
      await db.activityLog.create({
        data: {
          category: "SYSTEM",
          actorUserId: null,
          actorName: "Système StageTrack",
          actorEmail: null,
          action: sysTpl.action,
          description: sysTpl.description,
          targetType: "System",
          ipAddress: null,
          metadata: { source: "cron" },
          createdAt: daysAgo(day, 5),
        },
      });
      seeded++;
    }
    console.log(`${seeded} journaux d'activité (7 catégories, 30 derniers jours)`);
  } else {
    console.log(`${logCount} journaux déjà présents — activité inchangée`);
  }

  // ==========================================================
  // 9. AdminAuditLog initial
  // ==========================================================
  const auditCount = await db.adminAuditLog.count();
  if (auditCount === 0) {
    const main = await db.superAdmin.findUnique({ where: { email: "admin@stagetrack.bj" } });
    if (main) {
      const initialActions: Array<{ action: string; targetSummary: string; details: string; days: number }> = [
        { action: "PLATFORM_SEEDED", targetSummary: "Plateforme StageTrack", details: "Initialisation du jeu de données de démonstration et de la configuration globale.", days: 30 },
        { action: "COMPANY_CERTIFIED", targetSummary: "Entreprise MTN Bénin", details: "Certification officielle de l'entreprise après vérification des documents légaux (IFU, RCCM).", days: 21 },
        { action: "UNIVERSITY_VERIFIED", targetSummary: "Université INSTI Lokossa", details: "Validation officielle du compte établissement après contrôle de l'arrêté de création.", days: 18 },
        { action: "OFFER_QUARANTINED", targetSummary: "Offre « Emploi immédiat — gagnez de l'argent facile »", details: "Mise en quarantaine automatique puis confirmée manuellement : mots-clés frauduleux et lien abrégé douteux.", days: 4 },
      ];
      for (const a of initialActions) {
        await db.adminAuditLog.create({
          data: { adminId: main.id, adminName: main.fullName, adminRole: main.role, action: a.action, targetSummary: a.targetSummary, details: a.details, createdAt: daysAgo(a.days) },
        });
      }
      console.log("4 entrées initiales du journal d'audit admin");
    }
  }

  // ==========================================================
  // 10. SupportTicket
  // ==========================================================
  const ticketCount = await db.supportTicket.count();
  if (ticketCount === 0) {
    const tickets: Array<{ senderName: string; senderEmail: string; profileType: string; subject: string; message: string; category: string; status: string; days: number }> = [
      { senderName: "Ayélé Kpossou", senderEmail: "ayele.kpossou@insti.edu.bj", profileType: "STUDENT", subject: "Matricule non reconnu à l'inscription", message: "Bonjour, mon matricule 24A034GEI est indiqué comme non autorisé alors que mon département l'a pré-enregistré. Merci de vérifier.", category: "ACCOUNT", status: "OPEN", days: 2 },
      { senderName: "Admin RH — Etrilabs", senderEmail: "contact@etrilabs.bj", profileType: "COMPANY", subject: "Impossible de téléverser le logo", message: "Le téléversement du logo échoue systématiquement (fichier PNG < 1 Mo). Le problème semble venir du navigateur Safari.", category: "BUG", status: "IN_PROGRESS", days: 4 },
      { senderName: "Direction IFRI", senderEmail: "direction@ifri.bj", profileType: "UNIVERSITY", subject: "Partenariat cadre avec MTN Bénin", message: "Nous souhaitons officialiser un accord-cadre avec MTN Bénin pour l'accueil de 15 stagiaires par an. Pouvons-nous planifier un échange ?", category: "PARTNERSHIP", status: "OPEN", days: 6 },
      { senderName: "Sylvain Houénou", senderEmail: "sylvain.houenou@eneam.uac.bj", profileType: "STUDENT", subject: "Erreur 500 sur la page mon-stage", message: "Depuis hier, la page « Mon stage » affiche une erreur 500 après le dépôt de mon journal hebdomadaire.", category: "BUG", status: "OPEN", days: 1 },
      { senderName: "Tuteur — Orabank Bénin", senderEmail: "tuteur@orabank-benin.bj", profileType: "COMPANY", subject: "Question sur la validation des feuilles de présence", message: "Les feuilles de présence du mois dernier restent « A_VALIDER ». Est-ce bloquant pour l'attestation finale ?", category: "OTHER", status: "RESOLVED", days: 12 },
      { senderName: "Pélagie Zinsou", senderEmail: "pelagie.zinsou@epac.uac.bj", profileType: "STUDENT", subject: "Réinitialisation du mot de passe impossible", message: "Je ne reçois pas l'email de réinitialisation (testé sur Gmail et Yahoo). Mon adresse : pelagie.zinsou@epac.uac.bj.", category: "ACCOUNT", status: "IN_PROGRESS", days: 8 },
      { senderName: "Arise IIP — DRH", senderEmail: "hr@ariseip.bj", profileType: "COMPANY", subject: "Convention de confidentialité pour mémoire industriel", message: "Le mémoire de notre stagiaire contient des données industrielles sensibles. Comment activer la clause de confidentialité ?", category: "OTHER", status: "RESOLVED", days: 15 },
      { senderName: "Salon de l'emploi de Cotonou", senderEmail: "salon.emploi@cotonou-events.bj", profileType: "VISITOR", subject: "Présentation de StageTrack lors de notre salon", message: "Nous organisons le salon de l'emploi en mars 2027 et aimerions vous présenter aux entreprises participantes.", category: "PARTNERSHIP", status: "OPEN", days: 3 },
    ];
    for (const t of tickets) {
      await db.supportTicket.create({
        data: {
          senderName: t.senderName,
          senderEmail: t.senderEmail,
          profileType: t.profileType,
          subject: t.subject,
          message: t.message,
          category: t.category,
          status: t.status,
          adminReply: t.status === "RESOLVED" ? "Bonjour, votre demande a été traitée par notre équipe support. Le comportement est désormais corrigé côté plateforme. Cordialement, le support StageTrack." : null,
          repliedAt: t.status === "RESOLVED" ? daysAgo(t.days - 1) : null,
          createdAt: daysAgo(t.days),
        },
      });
    }
    console.log(`${tickets.length} tickets support`);
  }

  // ==========================================================
  // 11. AiUsageLog (consommation Groq sur 14 jours)
  // ==========================================================
  const aiCount = await db.aiUsageLog.count();
  if (aiCount === 0) {
    const FEATURES: Array<{ space: string; feature: string; model: string; baseTokens: number }> = [
      { space: "STUDENT", feature: "Assistant rédaction de candidature", model: "gpt-oss-20b", baseTokens: 900 },
      { space: "STUDENT", feature: "Analyse de mémoire (version n)", model: "gpt-oss-120b", baseTokens: 3200 },
      { space: "COMPANY", feature: "Génération d'offre d'emploi", model: "gpt-oss-120b", baseTokens: 1500 },
      { space: "COMPANY", feature: "Pré-sélection automatique des candidatures", model: "gpt-oss-20b", baseTokens: 1100 },
      { space: "COMPANY", feature: "Suggestions de plan d'onboarding", model: "gpt-oss-20b", baseTokens: 800 },
      { space: "UNIVERSITY", feature: "Synthèse des rapports de soutenance", model: "gpt-oss-120b", baseTokens: 2800 },
      { space: "ADMIN", feature: "Détection anti-spam des offres", model: "gpt-oss-20b", baseTokens: 600 },
    ];
    let n = 0;
    for (let day = 13; day >= 0; day--) {
      const daily = 6 + ((day * 5) % 7);
      for (let k = 0; k < daily; k++) {
        const f = FEATURES[(day + k) % FEATURES.length];
        n++;
        await db.aiUsageLog.create({
          data: {
            space: f.space,
            feature: f.feature,
            model: f.model,
            tokensEstimate: f.baseTokens + ((n * 173) % 600),
            success: n % 14 !== 0,
            createdAt: daysAgo(day, k % 10),
          },
        });
      }
    }
    console.log(`${n} journaux d'utilisation IA Groq`);
  }

  // ==========================================================
  // 12bis. Rattachement des Maîtres de Mémoire (encadreurs)
  // ==========================================================
  const supervisors = await db.universityMember.findMany({ include: { user: true } });
  const internsMissingSupervisor = await db.intern.findMany({ where: { thesisSupervisorId: null }, include: { universityRef: true } });
  for (const intern of internsMissingSupervisor) {
    const supervisor = supervisors.find((s) => s.universityId === intern.universityId) ?? null;
    if (supervisor) {
      await db.intern.update({ where: { id: intern.id }, data: { thesisSupervisorId: supervisor.id } });
    }
  }
  console.log("Encadreurs (Maîtres de Mémoire) rattachés aux stages");

  // ==========================================================
  // 12. Notifications de démonstration
  // ==========================================================
  const notifCount = await db.notification.count();
  if (notifCount === 0) {
    const stu = studentMap.get("23B112GEI");
    if (stu) {
      await db.notification.createMany({
        data: [
          { userId: stu.userId, type: "SOUTENANCE", title: "Soutenance programmée", message: "Votre soutenance est programmée dans 20 jours (Amphi A). Préparez votre présentation finale.", link: "/etudiant/mon-stage", createdAt: daysAgo(5) },
          { userId: stu.userId, type: "THESE", title: "Bon à soutenir délivré", message: "Votre Maître de Mémoire a délivré le bon à soutenir pour votre mémoire.", link: "/etudiant/ma-these", createdAt: daysAgo(28), read: true },
        ],
      });
    }
    console.log("Notifications de démonstration");
  }

  console.log("\nSeed StageTrack Control termine avec succes !");
  console.log("   Super-Admin  : admin@stagetrack.bj / AdminStageTrack@2026!");
  console.log("   Moderateur   : moderateur@stagetrack.bj / Moderation@2026!");
  console.log("   Auditeur     : auditeur@stagetrack.bj / Audit@2026!");
}

main()
  .catch((e) => {
    console.error("Erreur du seed :", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
