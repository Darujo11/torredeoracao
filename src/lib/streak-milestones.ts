// Marcos de sequência da chama. Fonte única usada pelo header e pelo dashboard.
export interface StreakMilestone {
  days: number;
  title: string;
  desc?: string;
}

export const STREAK_MILESTONES: StreakMilestone[] = [
  { days: 3, title: "Primeira fagulha", desc: "3 dias seguidos" },
  { days: 7, title: "Semana de fogo", desc: "1 semana inteira" },
  { days: 14, title: "Quinzena fiel", desc: "14 dias seguidos" },
  { days: 21, title: "Hábito formado", desc: "21 dias seguidos" },
  { days: 30, title: "Atalaia Fiel", desc: "30 dias consecutivos" },
  { days: 60, title: "Vigília firme", desc: "2 meses sem apagar" },
  { days: 100, title: "Centena de fogo", desc: "100 dias seguidos" },
  { days: 180, title: "Meio ano em chamas", desc: "180 dias seguidos" },
  { days: 365, title: "Ano da Torre", desc: "365 dias consecutivos" },
];

export function nextMilestone(streak: number): StreakMilestone | null {
  return STREAK_MILESTONES.find((m) => m.days > streak) ?? null;
}

export function previousMilestoneDays(streak: number): number {
  let prev = 0;
  for (const m of STREAK_MILESTONES) {
    if (m.days <= streak) prev = m.days;
    else break;
  }
  return prev;
}

export function progressToNext(streak: number): { next: StreakMilestone | null; pct: number; remaining: number } {
  const next = nextMilestone(streak);
  if (!next) return { next: null, pct: 100, remaining: 0 };
  const prev = previousMilestoneDays(streak);
  const span = Math.max(1, next.days - prev);
  const done = Math.max(0, streak - prev);
  return { next, pct: Math.min(100, Math.round((done / span) * 100)), remaining: next.days - streak };
}
