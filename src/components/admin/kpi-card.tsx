import type { ReactNode } from "react";

const TONES = {
  navy: { card: "border-slate-200/80", value: "text-[#0B3B70]", chip: "bg-[#0B3B70]/10 text-[#0B3B70]" },
  lime: { card: "border-[#D9F2B4]/70 bg-[#D9F2B4]/15", value: "text-[#166534]", chip: "bg-[#D9F2B4]/50 text-[#166534]" },
  gold: { card: "border-[#B8A02E]/40 bg-[#B8A02E]/10", value: "text-[#8A7414]", chip: "bg-[#B8A02E]/20 text-[#8A7414]" },
  slate: { card: "border-slate-200/80", value: "text-slate-700", chip: "bg-slate-100 text-slate-600" },
  red: { card: "border-red-200 bg-red-50/60", value: "text-red-700", chip: "bg-red-100 text-red-700" },
} as const;

export type KpiCardProps = {
  label: string;
  value: number | string;
  hint?: string;
  icon: ReactNode;
  tone?: keyof typeof TONES;
};

export function KpiCard({ label, value, hint, icon, tone = "navy" }: KpiCardProps) {
  const styles = TONES[tone];
  return (
    <div className={`rounded-xl border ${styles.card} bg-white p-4 shadow-sm transition hover:shadow-md`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${styles.chip}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${styles.value}`}>{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-slate-400">{hint}</p> : null}
    </div>
  );
}
