"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const NAVY = "#0852dd";
const NAVY_LIGHT = "#1D5CA8";
const GOLD = "#35c03c";
const LIME = "#86C55B";
const SLATE = "#64748B";

const AXIS_PROPS = { fontSize: 11, fill: "#64748b" } as const;

const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid #e2e8f0",
  fontSize: 12,
  boxShadow: "0 4px 12px rgba(11,59,112,0.08)",
} as const;

const GRID_STROKE = "#E9EEF4";

/* ---------------- Inscriptions par profil (6 mois) ---------------- */

export type RegistrationsPoint = { month: string; STUDENT: number; COMPANY: number; UNIVERSITY: number };

export function RegistrationsChart({ data }: { data: RegistrationsPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="gradStudent" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={NAVY} stopOpacity={0.35} />
            <stop offset="95%" stopColor={NAVY} stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="gradCompany" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={GOLD} stopOpacity={0.3} />
            <stop offset="95%" stopColor={GOLD} stopOpacity={0.04} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
        <XAxis dataKey="month" tick={AXIS_PROPS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS_PROPS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="STUDENT" name="Étudiants" stroke={NAVY} strokeWidth={2} fill="url(#gradStudent)" />
        <Area type="monotone" dataKey="COMPANY" name="Entreprises" stroke={GOLD} strokeWidth={2} fill="url(#gradCompany)" />
        <Line type="monotone" dataKey="UNIVERSITY" name="Universités" stroke={LIME} strokeWidth={2} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* ---------------- Stages par université ---------------- */

export type UniversityBar = { university: string; stages: number; termines: number };

export function UniversityDistributionChart({ data }: { data: UniversityBar[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barSize={26}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
        <XAxis dataKey="university" tick={AXIS_PROPS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS_PROPS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(11,59,112,0.05)" }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="stages" name="Stages" fill={NAVY} radius={[6, 6, 0, 0]} />
        <Bar dataKey="termines" name="Terminés" fill={LIME} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------- Consommation IA par espace ---------------- */

export type AiSpacePoint = { space: string; appels: number };

const SPACE_COLORS: Record<string, string> = {
  "Espace Étudiant": NAVY,
  "Espace Entreprise": NAVY_LIGHT,
  "Espace Université": GOLD,
  "Espace Admin": SLATE,
};

export function AiSpaceChart({ data }: { data: AiSpacePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="appels" nameKey="space" innerRadius={55} outerRadius={90} paddingAngle={3}>
          {data.map((entry) => (
            <Cell key={entry.space} fill={SPACE_COLORS[entry.space] ?? SLATE} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} appels`, "appels"] as [string, string]} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/* ---------------- Répartition par modèle Groq ---------------- */

export type AiModelPoint = { model: string; appels: number; tokens: number };

export function AiModelChart({ data }: { data: AiModelPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barSize={44}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
        <XAxis dataKey="model" tick={AXIS_PROPS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS_PROPS} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(11,59,112,0.05)" }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="appels" name="Appels" fill={NAVY} radius={[6, 6, 0, 0]} />
        <Bar dataKey="tokens" name="Tokens (est.)" fill={GOLD} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------- Tendance quotidienne IA ---------------- */

export type AiTrendPoint = { day: string; appels: number; echecs: number };

export function AiTrendChart({ data }: { data: AiTrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
        <XAxis dataKey="day" tick={AXIS_PROPS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS_PROPS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="appels" name="Appels" stroke={NAVY} strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="echecs" name="Échecs" stroke="#DC2626" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
