import { Check, Flame } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PrayerWeekDay } from "@/lib/prayer-data";

interface PrayerStreakCelebrationProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  streak: number;
  week: PrayerWeekDay[];
}

export function PrayerStreakCelebration({
  open,
  onClose,
  userName,
  streak,
  week,
}: PrayerStreakCelebrationProps) {
  const dayLabel = streak === 1 ? "dia" : "dias";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm border-secondary/35 bg-background p-0 overflow-hidden">
        <div className="relative px-6 pt-8 pb-7 text-center">
          <div
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              background:
                "radial-gradient(ellipse at 50% 16%, hsl(34 100% 55% / 0.20) 0%, transparent 62%)",
            }}
            aria-hidden
          />

          <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-b from-yellow-300 via-orange-400 to-rose-500 shadow-[0_0_40px_rgba(249,115,22,0.45)]">
            <Flame className="h-12 w-12 text-background" fill="currentColor" />
          </div>

          <DialogTitle className="sr-only">Celebração de dias de oração</DialogTitle>

          <p className="relative text-6xl font-extrabold leading-none text-orange-500 tabular-nums">
            {streak}
          </p>
          <p className="relative mt-1 text-3xl font-semibold text-orange-500">{dayLabel} de oração</p>

          <div className="relative mt-6 flex items-end justify-between gap-2 rounded-2xl border border-border/50 bg-muted/25 px-3 py-3">
            {week.map((day) => (
              <div key={day.dateKey} className="flex flex-col items-center gap-2">
                <span
                  className={cn(
                    "text-xs font-semibold",
                    day.isToday ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {day.label}
                </span>
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                    day.prayed
                      ? "border-yellow-300 bg-gradient-to-br from-yellow-300 via-orange-400 to-rose-500 text-background shadow-[0_0_18px_rgba(249,115,22,0.45)]"
                      : "border-border/70 bg-background text-muted-foreground/50"
                  )}
                >
                  {day.prayed ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
                </span>
              </div>
            ))}
          </div>

          <p className="relative mt-5 text-base text-muted-foreground">
            Parabéns, <span className="font-semibold text-foreground">{userName}</span>, pelos seus{" "}
            <span className="font-semibold text-orange-500">{streak}</span> {dayLabel} de oração seguidos.
          </p>

          <Button
            onClick={onClose}
            className="relative mt-6 h-11 w-full rounded-xl bg-sky-500 font-semibold text-white hover:bg-sky-500/90"
          >
            Glória a Deus!
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
