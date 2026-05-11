import { Clock, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentSlotIndex, formatSlotTime, type PrayerSlot } from "@/lib/prayer-data";
import { getSlotsPerDay } from "@/lib/prayer-settings";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface OrphanInfo {
  slot: PrayerSlot;
  minutesUntilStart: number;
  isCurrent: boolean;
}

export function findNearestOrphanSlot(slots: PrayerSlot[], maxAheadMinutes = 360): OrphanInfo | null {
  if (!slots || slots.length === 0) return null;
  const byIndex = new Map<number, PrayerSlot>();
  slots.forEach((s) => byIndex.set(s.index, s));
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const nowIdx = currentSlotIndex();

  // Slot atual vago tem prioridade
  const cur = byIndex.get(nowIdx);
  if (cur && cur.intercessors.length === 0) {
    return { slot: cur, minutesUntilStart: 0, isCurrent: true };
  }

  const total = getSlotsPerDay();
  for (let step = 1; step <= total; step++) {
    const idx = (nowIdx + step) % total;
    const s = byIndex.get(idx);
    if (!s) continue;
    const minutesUntilStart = s.startMinutes - minutesNow;
    const adjusted = minutesUntilStart < 0 ? minutesUntilStart + 24 * 60 : minutesUntilStart;
    if (adjusted > maxAheadMinutes) return null;
    if (s.intercessors.length === 0) {
      return { slot: s, minutesUntilStart: adjusted, isCurrent: false };
    }
  }
  return null;
}

interface Props {
  slots: PrayerSlot[];
  onCover?: (slot: PrayerSlot) => void;
  onSeeAll?: () => void;
  className?: string;
}

export const OrphanSlotCallout = ({ slots, onCover, onSeeAll, className }: Props) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const orphan = findNearestOrphanSlot(slots);
  if (!orphan) return null;

  const time = formatSlotTime(orphan.slot.startMinutes).split(" – ")[0];
  const headline = orphan.isCurrent
    ? <>O turno <span className="text-secondary">{time}</span> começou agora e está <span className="text-destructive">descoberto</span>.</>
    : orphan.minutesUntilStart <= 0
      ? <>Turno <span className="text-secondary">{time}</span> começa em instantes e está vago.</>
      : <>Faltam <span className="text-secondary">{orphan.minutesUntilStart} {orphan.minutesUntilStart === 1 ? "minuto" : "minutos"}</span> para o turno <span className="text-secondary">{time}</span> começar — e ele está vago.</>;

  return (
    <aside
      className={cn(
        "relative rounded-2xl border border-destructive/40 bg-destructive/5 p-5 md:p-6 overflow-hidden",
        "shadow-[0_0_30px_hsl(var(--destructive)/0.15)]",
        className,
      )}
      role="region"
      aria-label="Convocação para turno vago"
    >
      <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-destructive/10 blur-3xl pointer-events-none" />
      <div className="flex items-start gap-4 relative">
        <div className="shrink-0 h-11 w-11 rounded-full bg-destructive/15 ring-1 ring-destructive/30 flex items-center justify-center">
          <Clock className="h-5 w-5 text-destructive animate-pulse" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.25em] text-destructive/90 mb-2 flex items-center gap-2">
            <Flame className="h-3 w-3 animate-flicker" /> Convocação urgente
          </p>
          <h3 className="font-serif text-xl md:text-2xl leading-snug text-foreground">
            {headline}
          </h3>
          <p className="text-sm text-muted-foreground mt-2">
            Aceita cobrir? Quinze minutos da sua oração mantêm a muralha de pé.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button
              onClick={() => onCover?.(orphan.slot)}
              className="bg-gradient-gold text-secondary-foreground shadow-glow hover:opacity-90"
            >
              Cobrir este turno
            </Button>
            {onSeeAll && (
              <Button variant="outline" onClick={onSeeAll} className="glass border-secondary/30">
                Ver outros vagos
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
