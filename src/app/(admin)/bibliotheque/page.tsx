import { IconBooks, IconSearch, IconUser, IconSchool, IconBuilding, IconTrophy } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/admin/page-header";
import { LibraryPublishToggle } from "./publish-toggle";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/guard";
import { formatDate } from "@/lib/admin/format";
import { EntityLogo } from "@/components/admin/media-avatar";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ q?: string; level?: string; uni?: string; filiere?: string; annee?: string }>;

const MENTION_STYLES: Record<string, string> = {
  "Très Bien": "bg-[#d9f2b4]/60 text-[#3abd41] border border-[#d9f2b4]",
  Bien: "bg-[#0852dd]/10 text-[#0852dd] border border-[#0852dd]/30",
  "Assez Bien": "bg-[#3abd41]/15 text-[#166534] border border-[#3abd41]/40",
  Passable: "bg-slate-100 text-slate-600 border border-slate-200",
};

export default async function BibliothequePage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const level = params.level ?? "TOUS";
  const uni = params.uni ?? "TOUS";
  const filiere = params.filiere ?? "TOUS";
  const annee = params.annee ?? "TOUS";

  const where = {
    deletedAt: null, // masquer les stages mis à la corbeille
    defenseStatus: "DEFENDED" as const,
    ...(q
      ? {
          OR: [
            { thesisTitle: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } },
            { matricule: { contains: q, mode: "insensitive" as const } },
            { company: { name: { contains: q, mode: "insensitive" as const } } },
            { thesisSupervisor: { user: { fullName: { contains: q, mode: "insensitive" as const } } } },
          ],
        }
      : {}),
    ...(uni !== "TOUS" ? { universityId: uni } : {}),
    ...(filiere !== "TOUS" ? { departmentId: filiere } : {}),
    ...(annee !== "TOUS" ? { academicYear: annee } : {}),
  };

  const [interns, universities, departments, years, confidentialCount] = await Promise.all([
    db.intern.findMany({
      where,
      orderBy: [{ finalDefenseGrade: "desc" }],
      take: 60,
      include: {
        company: { select: { name: true, city: true, logoUrl: true } },
        universityRef: { select: { acronym: true, name: true } },
        department: { select: { code: true, name: true } },
        student: { select: { level: true, specialty: true } },
        thesisSupervisor: { include: { user: { select: { fullName: true } } } },
      },
    }),
    db.universityProfile.findMany({ where: { deletedAt: null }, select: { id: true, acronym: true }, orderBy: { acronym: "asc" } }),
    db.department.findMany({ select: { id: true, code: true, universityId: true }, orderBy: { code: "asc" } }),
    db.intern.findMany({ where: { deletedAt: null, defenseStatus: "DEFENDED" }, select: { academicYear: true }, distinct: ["academicYear"] }),
    db.intern.count({ where: { deletedAt: null, isConfidentialThesis: true, defenseStatus: "DEFENDED" } }),
  ]);

  // Comptages de pilules (Licence / Master) sur l'ensemble de l'archive
  const [licenceTotal, masterTotal, allTotal] = await Promise.all([
    db.intern.count({ where: { deletedAt: null, defenseStatus: "DEFENDED", isConfidentialThesis: false, student: { level: { contains: "Licence" } } } }),
    db.intern.count({ where: { deletedAt: null, defenseStatus: "DEFENDED", isConfidentialThesis: false, student: { level: { contains: "Master" } } } }),
    db.intern.count({ where: { deletedAt: null, defenseStatus: "DEFENDED", isConfidentialThesis: false } }),
  ]);

  const visibleInterns = interns.filter((i) => !i.isConfidentialThesis);
  const levelFor = (studentLevel: string | null): string => {
    if (studentLevel?.includes("Master")) return "Master";
    if (studentLevel?.includes("Licence")) return "Licence";
    return "Autre";
  };
  const filteredByLevel = level === "TOUS" ? visibleInterns : visibleInterns.filter((i) => levelFor(i.student?.level ?? null) === level);
  const relevantDepartments = uni !== "TOUS" ? departments.filter((d) => d.universityId === uni) : departments;

  const pill = (key: string, label: string, count: number, active: boolean, extra: string) => (
    <a
      key={key}
      href={`/bibliotheque?${extra}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
        active ? "border-[#0852dd] bg-[#0852dd] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#0852dd]/40"
      }`}
    >
      {label}
      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${active ? "bg-white/20" : "bg-slate-100"}`}>{count}</span>
    </a>
  );

  return (
    <>
      <PageHeader
        title="Bibliothèque des Mémoires Soutenus"
        description="Archive numérique nationale inspirée de rapports.insti.edu.bj : tous les rapports et mémoires soutenus au Bénin, hors mémoires sous clause de confidentialité."
      />

      {/* Recherche institutionnelle */}
      <form action="/bibliotheque" className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <input type="hidden" name="level" value={level} />
        <div className="relative flex-1">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#0852dd]/60" aria-hidden="true" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Rechercher par thème, auteur, encadreur ou entreprise d'accueil…"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-[#0852dd] focus:ring-2 focus:ring-[#0852dd]/25"
          />
        </div>
        {[
          { name: "uni", value: uni, options: universities.map((u) => ({ value: u.id, label: u.acronym })) },
          { name: "filiere", value: filiere, options: relevantDepartments.map((d) => ({ value: d.id, label: d.code })) },
          { name: "annee", value: annee, options: years.map((y) => ({ value: y.academicYear, label: y.academicYear })) },
        ].map((select) => (
          <select
            key={select.name}
            name={select.name}
            defaultValue={select.value}
            className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-600 outline-none transition focus:border-[#0852dd]"
            aria-label={`Filtre ${select.name}`}
          >
            <option value="TOUS">{select.name === "uni" ? "Tous établissements" : select.name === "filiere" ? "Toutes filières" : "Toutes années"}</option>
            {select.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}
        <button type="submit" className="h-11 rounded-xl bg-[#0852dd] px-5 text-sm font-semibold text-white transition hover:bg-[#082A52]">
          Rechercher
        </button>
      </form>

      {/* Pilules de comptage par niveau */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {pill("TOUS", "Tous", allTotal, level === "TOUS", `level=TOUS&uni=${uni}&filiere=${filiere}&annee=${annee}${q ? `&q=${encodeURIComponent(q)}` : ""}`)}
        {pill("LICENCE", "Licence", licenceTotal, level === "LICENCE", `level=LICENCE&uni=${uni}&filiere=${filiere}&annee=${annee}${q ? `&q=${encodeURIComponent(q)}` : ""}`)}
        {pill("MASTER", "Master", masterTotal, level === "MASTER", `level=MASTER&uni=${uni}&filiere=${filiere}&annee=${annee}${q ? `&q=${encodeURIComponent(q)}` : ""}`)}
        <span className="ml-auto text-xs text-slate-400">
          {filteredByLevel.length} mémoire(s) affiché(s)
          {confidentialCount > 0 ? ` · ${confidentialCount} exclu(s) pour clause de confidentialité` : ""}
        </span>
      </div>

      {/* Cartes mémoires */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredByLevel.map((intern) => {
          const studentLevel = levelFor(intern.student?.level ?? null);
          const mention = intern.finalMention ?? "En attente de publication";
          return (
            <Card key={intern.id} className={`flex flex-col rounded-xl border-slate-200/80 bg-white shadow-sm transition hover:shadow-md ${!intern.publishedInLibrary ? "opacity-75" : ""}`}>
              <CardHeader className="pb-2">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="rounded-full border-[#0852dd]/40 text-[10px] font-semibold text-[#0852dd]">
                    {studentLevel}
                  </Badge>
                  {intern.department ? (
                    <Badge variant="outline" className="rounded-full border-[#3abd41]/50 text-[10px] font-semibold text-[#166534]">
                      {intern.department.code}
                    </Badge>
                  ) : null}
                  <Badge variant="outline" className="rounded-full border-slate-200 text-[10px] text-slate-500">
                    {intern.universityRef?.acronym ?? intern.university}
                  </Badge>
                  {!intern.publishedInLibrary ? (
                    <Badge className="rounded-full bg-slate-600 text-[10px] text-white">Masqué</Badge>
                  ) : null}
                </div>
                <CardTitle className="line-clamp-3 text-sm font-bold leading-snug text-slate-800">{intern.thesisTitle}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-3">
                <div className="space-y-1.5 text-[11px] text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <IconUser className="h-3.5 w-3.5 text-[#0852dd]/70" aria-hidden="true" />
                    <span className="font-semibold text-slate-700">{intern.name}</span>
                    <span className="text-slate-400">({intern.matricule})</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <IconSchool className="h-3.5 w-3.5 text-[#0852dd]/70" aria-hidden="true" />
                    Encadreur : <span className="font-medium">{intern.thesisSupervisor?.user.fullName ?? "Non renseigné"}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <EntityLogo src={intern.company.logoUrl} label={intern.company.name} size={18} />
                    <IconBuilding className="h-3.5 w-3.5 text-[#0852dd]/70" aria-hidden="true" />
                    Entreprise d&apos;accueil : <span className="font-medium">{intern.company.name}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${MENTION_STYLES[mention] ?? "bg-slate-100 text-slate-500 border border-slate-200"}`}>
                    Mention : {mention}
                  </span>
                  <LibraryPublishToggle internId={intern.id} published={intern.publishedInLibrary} disabled={admin.role === "AUDITOR"} />
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filteredByLevel.length === 0 ? (
          <Card className="col-span-full rounded-xl border-slate-200/80 bg-white p-12 text-center shadow-sm">
            <IconBooks className="mx-auto mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-500">Aucun mémoire soutenu ne correspond à votre recherche.</p>
            <p className="mt-1 text-xs text-slate-400">Essayez un autre thème, auteur ou établissement.</p>
          </Card>
        ) : null}
      </div>
    </>
  );
}
