import { Flame, Moon, HandHeart, ShieldCheck, type LucideIcon } from "lucide-react";
import { STREAK_MILESTONES } from "./streak-milestones";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  criterion?: string;
  imageUrl?: string;
  trackRepeats?: boolean;
  icon: LucideIcon;
  earned: boolean;
}

export interface AchievementInputs {
  streak: number;
  mySlots: { startMinutes: number }[];
  supportedCount: number;
}

export interface UnlockedAchievementView {
  id: string;
  title: string;
  description: string;
  criterion?: string;
  imageUrl?: string;
}

function streakDaysFromId(id: string): number | null {
  if (!id.startsWith("streak-")) return null;
  const raw = Number(id.replace("streak-", ""));
  return Number.isFinite(raw) ? raw : null;
}

function formatStreakCriterion(days: number): string {
  if (days < 30) return `${days} dias`;
  const months = Math.floor(days / 30);
  const remainingDays = days % 30;
  const monthLabel = months === 1 ? "mês" : "meses";
  if (remainingDays === 0) return `${months} ${monthLabel}`;
  return `${months} ${monthLabel} e ${remainingDays} dias`;
}

export function getStreakAchievementByDays(days: number): UnlockedAchievementView | null {
  const milestone = STREAK_MILESTONES.find((m) => m.days === days);
  if (!milestone) return null;
  return {
    id: `streak-${milestone.days}`,
    title: milestone.title,
    description: milestone.desc ?? `${milestone.days} dias seguidos`,
    criterion: formatStreakCriterion(milestone.days),
    imageUrl: ACHIEVEMENT_IMAGE_BY_ID[`streak-${milestone.days}`],
  };
}

export const ACHIEVEMENT_IMAGE_BY_ID: Record<string, string> = {
  "streak-3": "https://fotos.xn--torredeorao-i8a5c.com/i/EH82F11lat3P",
  "streak-7": "https://fotos.xn--torredeorao-i8a5c.com/i/lYMwXc17vUjb?w=1280&format=webp",
  "streak-14": "https://fotos.xn--torredeorao-i8a5c.com/i/0R427MbvZteU?w=1280&format=webp",
  "streak-21": "https://fotos.xn--torredeorao-i8a5c.com/i/8OVDcepb6iVl?w=1280&format=webp",
  "streak-30": "https://fotos.xn--torredeorao-i8a5c.com/i/4jaCYuWM311g?w=1280&format=webp",
  "streak-60": "https://fotos.xn--torredeorao-i8a5c.com/i/K9Mde1oY0q1G?w=1280&format=webp",
  "streak-90": "https://fotos.xn--torredeorao-i8a5c.com/i/eDSu9xYPB9VH?w=1280&format=webp",
  "streak-100": "https://fotos.xn--torredeorao-i8a5c.com/i/5Yy5PqRNKOxh?w=1280&format=webp",
  "streak-120": "https://fotos.xn--torredeorao-i8a5c.com/i/EkLWwtQurPhS?w=1280&format=webp",
  "streak-210": "https://fotos.xn--torredeorao-i8a5c.com/i/mE3OOeFyrh50?w=1280&format=webp",
  "streak-240": "https://fotos.xn--torredeorao-i8a5c.com/i/ZWOT8loCF4OX",
  "streak-300": "https://fotos.xn--torredeorao-i8a5c.com/i/6zQNQlvovu4Q?w=1280&format=webp",
  "streak-365": "https://fotos.xn--torredeorao-i8a5c.com/i/bQTyWyIjSu9q?w=1280&format=webp",
  "streak-330": "https://fotos.xn--torredeorao-i8a5c.com/i/24HTu5xcHmHN?w=1280&format=webp",
  "sentinela-madrugada": "https://fotos.xn--torredeorao-i8a5c.com/i/6gwbLuDSp1LD?w=1280&format=webp",
  "coracao-disponivel": "https://fotos.xn--torredeorao-i8a5c.com/i/NZ5CP3Q2WWBr?w=1280&format=webp",
  "guardiao-turnos": "https://fotos.xn--torredeorao-i8a5c.com/i/gT2sKCT79aom?w=1280&format=webp",
};

export function getAchievements({ streak, mySlots, supportedCount }: AchievementInputs): Achievement[] {
  const flames: Achievement[] = STREAK_MILESTONES.map((m) => ({
    id: `streak-${m.days}`,
    title: m.title,
    description: m.desc ?? `${m.days} dias seguidos`,
    criterion: formatStreakCriterion(m.days),
    imageUrl: ACHIEVEMENT_IMAGE_BY_ID[`streak-${m.days}`],
    trackRepeats: true,
    icon: Flame,
    earned: streak >= m.days,
  }));

  const themed: Achievement[] = [
    {
      id: "sentinela-madrugada",
      title: "Sentinela da Madrugada",
      description: "Reservou turno entre 00h e 05h",
      imageUrl: ACHIEVEMENT_IMAGE_BY_ID["sentinela-madrugada"],
      icon: Moon,
      earned: mySlots.some((s) => s.startMinutes < 5 * 60),
    },
    {
      id: "coracao-disponivel",
      title: "Coração Disponível",
      description: "Apoiou pedidos de outros intercessores",
      imageUrl: ACHIEVEMENT_IMAGE_BY_ID["coracao-disponivel"],
      icon: HandHeart,
      earned: supportedCount > 0,
    },
    {
      id: "guardiao-turnos",
      title: "Guardião dos Turnos",
      description: "Reservou 3 ou mais turnos de oração",
      criterion: `${Math.min(mySlots.length, 3)}/3`,
      imageUrl: ACHIEVEMENT_IMAGE_BY_ID["guardiao-turnos"],
      icon: ShieldCheck,
      earned: mySlots.length >= 3,
    },
  ];

  return [...flames, ...themed];
}

export function sortAchievementsByTime(items: Achievement[]): Achievement[] {
  return [...items].sort((a, b) => {
    const aDays = streakDaysFromId(a.id);
    const bDays = streakDaysFromId(b.id);
    if (aDays !== null && bDays !== null) return aDays - bDays;
    if (aDays !== null) return -1;
    if (bDays !== null) return 1;
    return a.title.localeCompare(b.title);
  });
}
