# StageTrack Control — Centre de Supervision & Gouvernance

Plateforme d'administration **séparée** du portail national de stages StageTrack (République du Bénin).
Connectée à la **même base PostgreSQL / Neon** que StageTrack, elle assure la supervision des acteurs,
la gouvernance des contenus, la traçabilité complète et la maintenance globale de l'écosystème.

> Palette institutionnelle **Bleu Marine `#0852dd`** inspirée de rapports.insti.edu.bj,
> accents **Vert Sauge `#b4f2c4`** (texte `#27be1a`) et **Or Académique `#35c03c`**,
> arrière-plan **Gris clair `#F8FAFC`**, cartes blanches `rounded-xl` bordées `slate-200/80`.

## Stack technique

| Domaine | Technologie |
| --- | --- |
| Framework | Next.js 16 (App Router, `src/proxy.ts`, params async) |
| Langage | TypeScript 5 strict — zéro `any` |
| Base de données | PostgreSQL / Neon — Prisma ORM (client `@prisma/client`) |
| UI | Tailwind CSS 4 + Shadcn UI (base-ui) + `@tabler/icons-react` |
| Graphiques | Recharts 3 |
| E-mails | Nodemailer (Gmail SMTP) |
| IA | SDK Groq (`groq-sdk` — suivi `AiUsageLog`) |
| Session | JWT `jose` — cookie HTTP-only `stagetrack_admin_session` (isolé du portail) |

## Les 12 modules

| Route | Module | Rôles en écriture |
| --- | --- | --- |
| `/dashboard` | Vue d'ensemble & santé technique (latence PostgreSQL réelle, Groq API, Gmail SMTP, mode d'exploitation) + 8 KPIs + graphiques | — |
| `/logs` | Journaux d'activité multi-acteurs : 8 onglets avec compteurs, filtres période/recherche, tiroir JSON + IP, export CSV | — |
| `/utilisateurs` | Gestion globale des comptes : suspension avec motif, réinitialisation de mot de passe (modale Copier + e-mail Gmail) | SUPER_ADMIN, MODERATOR |
| `/entreprises` | Certification des entreprises (`isVerified`) + modération anti-spam des offres (détection auto, quarantaine `isFlagged`, suppression) | SUPER_ADMIN, MODERATOR |
| `/universites` | Gouvernance des établissements : validation officielle, départements, matricules pré-certifiés (`AllowedMatricule`) | SUPER_ADMIN, MODERATOR |
| `/bibliotheque` | Bibliothèque numérique des mémoires soutenus (interface rapports.insti.edu.bj) : recherche, pilules Licence/Master, mentions, masquage/publication, exclusion `isConfidentialThesis` | SUPER_ADMIN, MODERATOR |
| `/anomalies` | Incidents de stage (`InternshipIncident`) avec arbitrage notifié Gmail + détecteur d'anomalies métier (conventions > 15 j, onboarding incomplet, stages sans tuteur/convention) avec relances et réparations | SUPER_ADMIN, MODERATOR |
| `/documents` | Contrôle des conventions & attestations : recherche par code QR/nom, prévisualisation d'authenticité, révocation `isRevoked` (invalide `/verifier/[code]`) | SUPER_ADMIN, MODERATOR (restauration : SUPER_ADMIN) |
| `/support` | Tickets du `/contact` public : filtres statut/catégorie, réponse par e-mail Gmail | SUPER_ADMIN, MODERATOR |
| `/monitoring-ia` | Pilotage Groq : appels par espace, répartition `gpt-oss-120b`/`gpt-oss-20b`, tendance 14 j, top entreprises recruteuses, taux d'insertion par université/ville, exports CSV | — |
| `/maintenance` | Interrupteurs `SystemConfig` (maintenance + message, bannière, IA Groq, offres externes) + diffusion de notifications/e-mails ciblés | SUPER_ADMIN |
| `/equipe-admin` | Création/désactivation des comptes SuperAdmin (3 rôles) + journal d'audit immuable `AdminAuditLog` | SUPER_ADMIN |

## Rôles

- **SUPER_ADMIN** — accès complet : maintenance, équipe admin, suppression, configuration.
- **MODERATOR** — validation entreprises/universités, tickets support, modération offres, incidents.
- **AUDITOR** — lecture seule : logs, bibliothèque des mémoires, statistiques et audits.

Chaque Server Action vérifie le rôle (`requireModerationRights` / `requireSuperAdmin`) avant écriture,
et journalise l'action dans `AdminAuditLog` (nom + rôle dénormalisés, immuables).

## Installation

```bash
npm install
# ou : bun install

# 1. Configurer .env (voir .env.example)
# DATABASE_URL / DIRECT_URL — Neon ou PostgreSQL local
# ADMIN_SESSION_SECRET — openssl rand -base64 48
# GMAIL_USER / GMAIL_APP_PASSWORD — mot de passe d'application Gmail
# GROQ_API_KEY — clé Groq
# STAGETRACK_PUBLIC_URL — URL publique du portail principal

# 2. Pousser le schéma Prisma
npm run db:push

# 3. Initialiser les comptes admin + données de démonstration
npm run seed:admin

# 4. Démarrer
npm run dev
```

## Comptes de démonstration (seed)

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| Super-Admin | `admin@stagetrack.bj` | `AdminStageTrack@2026!` |
| Modérateur | `moderateur@stagetrack.bj` | `Moderation@2026!` |
| Auditeur | `auditeur@stagetrack.bj` | `Audit@2026!` |

> Le compte principal **Clément Kouton** (Super-Admin) est créé par `scripts/seed-admin.ts`,
> avec `SystemConfig` (singleton `global`), des journaux d'activité pour les 7 catégories
> d'acteurs, des tickets support et des logs d'usage IA — tous les tableaux de bord sont
> immédiatement vivants.

## Sécurité

- Authentification **100 % isolée** de la table `User` (modèle `SuperAdmin`, mots de passe scrypt).
- Cookie de session distinct : `stagetrack_admin_session` (HTTP-only, SameSite Lax, 8 h).
- Anti-brute-force : **5 tentatives / 15 min** par e-mail, verrouillage temporaire.
- Protection globale par `src/proxy.ts` (Next 16 Proxy, ex-middleware) + double contrôle dans chaque page/layout.
- `SystemConfig` singleton (`id: "global"`) pour la maintenance, les bannières et les interrupteurs IA/externes.

## Déploiement (Vercel + Neon)

1. Définir les variables d'environnement (`DATABASE_URL`, `DIRECT_URL`, `ADMIN_SESSION_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `GROQ_API_KEY`, `STAGETRACK_PUBLIC_URL`).
2. `npx prisma db push` (ou `prisma migrate deploy` avec les migrations partagées du portail).
3. `npm run seed:admin` une seule fois (idempotent).
4. `npm run build && npm run start`.
