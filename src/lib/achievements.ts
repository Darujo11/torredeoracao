import { Flame, Moon, HandHeart, ShieldCheck, type LucideIcon } from "lucide-react";
import { STREAK_MILESTONES } from "./streak-milestones";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  criterion?: string;
  icon: LucideIcon;
  earned: boolean;
}

export interface AchievementInputs {
  streak: number;
  mySlots: { startMinutes: number }[];
  supportedCount: number;
}

export function getAchievements({ streak, mySlots, supportedCount }: AchievementInputs): Achievement[] {
  const flames: Achievement[] = STREAK_MILESTONES.map((m) => ({
    id: `streak-${m.days}`,
    title: m.title,
    description: m.desc ?? `${m.days} dias seguidos`,
    criterion: `${m.days}d`,
    icon: Flame,
    earned: streak >= m.days,
  }));

  const themed: Achievement[] = [
    {
      id: "sentinela-madrugada",
      title: "Sentinela da Madrugada",
      description: "Reservou turno entre 00h e 05h",
      icon: Moon,
      earned: mySlots.some((s) => s.startMinutes < 5 * 60),
    },
    {
      id: "coracao-disponivel",
      title: "Coração Disponível",
      description: "Apoiou pedidos de outros intercessores",
      icon: HandHeart,
      earned: supportedCount > 0,
    },
    {
      id: "guardiao-turnos",
      title: "Guardião dos Turnos",
      description: "Reservou 3 ou mais turnos de oração",
      criterion: `${Math.min(mySlots.length, 3)}/3`,
      icon: ShieldCheck,
      earned: mySlots.length >= 3,
    },
  ];

  return [...flames, ...themed];
}
