import { useEffect, useMemo, useState } from "react";
import { Check, Flame, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PrayerWeekDay } from "@/lib/prayer-data";
import { supabase } from "@/integrations/supabase/client";
import { STREAK_MILESTONES } from "@/lib/streak-milestones";

interface PrayerStreakCelebrationProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  streak: number;
  week: PrayerWeekDay[];
}

interface RankingItem {
  user_id: string;
  full_name: string;
  streak: number;
}

export function PrayerStreakCelebration({
  open,
  onClose,
  userName,
  streak,
  week,
}: PrayerStreakCelebrationProps) {
  const [view, setView] = useState<"celebration" | "ranking" | "achievement">("celebration");
  const [ranking, setRanking] = useState<RankingItem[]>([]);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [rankingError, setRankingError] = useState<string | null>(null);
  const dayLabel = streak === 1 ? "dia" : "dias";
  const currentAchievement = useMemo(
    () =>
      [...STREAK_MILESTONES]
        .reverse()
        .find((milestone) => streak >= milestone.days) ?? null,
    [streak]
  );
  const nextAchievement = useMemo(
    () => STREAK_MILESTONES.find((milestone) => milestone.days > streak) ?? null,
    [streak]
  );
  const remainingToNext = nextAchievement ? Math.max(0, nextAchievement.days - streak) : 0;
  const sortedRanking = useMemo(
    () => [...ranking].sort((a, b) => b.streak - a.streak || a.full_name.localeCompare(b.full_name)),
    [ranking]
  );

  useEffect(() => {
    if (open) {
      setView("celebration");
      setRanking([]);
      setRankingError(null);
      setLoadingRanking(false);
    }
  }, [open]);

  const loadRanking = async () => {
    setLoadingRanking(true);
    setRankingError(null);
    const { data, error } = await supabase.rpc("get_prayer_streak_ranking", { limit_n: 10 });
    if (error) {
      setView("ranking");
      setRankingError(
        "Ranking indisponível no momento. Verifique se a função get_prayer_streak_ranking foi aplicada no banco."
      );
      setLoadingRanking(false);
      return;
    }
    setRanking((data ?? []) as RankingItem[]);
    setLoadingRanking(false);
    setView("ranking");
  };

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

          <DialogTitle className="sr-only">
            {view === "celebration" ? "Celebração de dias de oração" : "Ranking de dias seguidos"}
          </DialogTitle>

          {view === "celebration" ? (
            <>
              <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-b from-yellow-300 via-orange-400 to-rose-500 shadow-[0_0_40px_rgba(249,115,22,0.45)]">
                <Flame className="h-12 w-12 text-background" fill="currentColor" />
              </div>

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
                onClick={loadRanking}
                disabled={loadingRanking}
                className="relative mt-6 h-11 w-full rounded-xl bg-sky-500 font-semibold text-white hover:bg-sky-500/90"
              >
                {loadingRanking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Glória a Deus!
              </Button>
            </>
          ) : view === "ranking" ? (
            <>
              <h3 className="relative text-2xl font-semibold text-orange-500 mb-5">
                Dias seguidos de oração dos Irmãos
              </h3>

              <div className="relative rounded-2xl border border-border/50 bg-muted/20 p-3 text-left max-h-[340px] overflow-auto">
                {rankingError ? (
                  <p className="text-sm text-destructive text-center py-3">{rankingError}</p>
                ) : sortedRanking.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-3">Ainda não há dados para o ranking.</p>
                ) : (
                  <ul className="space-y-2">
                    {sortedRanking.map((item, index) => (
                      <li
                        key={item.user_id}
                        className="flex items-center justify-between rounded-xl border border-border/40 bg-background/80 px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-muted-foreground w-6">{index + 1}.</span>
                          <span className="text-sm font-medium text-foreground truncate">{item.full_name}</span>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-orange-500 tabular-nums">
                          🔥 {item.streak}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Button
                onClick={() => {
                  if (currentAchievement) setView("achievement");
                  else onClose();
                }}
                className="relative mt-6 h-11 w-full rounded-xl bg-sky-500 font-semibold text-white hover:bg-sky-500/90"
              >
                {currentAchievement ? "Ver minha conquista" : "Continuar"}
              </Button>
            </>
          ) : (
            <>
              <h3 className="relative text-2xl font-semibold text-orange-500 mb-4">
                Que bênção, {userName}!
              </h3>

              <div className="relative rounded-2xl border border-orange-300/40 bg-gradient-to-b from-orange-500/10 to-transparent p-4 text-left">
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Conquista alcançada</p>
                <p className="text-lg font-semibold text-foreground">
                  {currentAchievement ? currentAchievement.title : "Continue firme na oração"}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {currentAchievement
                    ? `Parabéns! Você alcançou "${currentAchievement.title}" com ${streak} ${dayLabel} seguidos de oração.`
                    : "Você está no caminho. Permaneça constante para desbloquear sua primeira conquista."}
                </p>
              </div>

              <div className="relative mt-4 rounded-2xl border border-border/50 bg-muted/20 p-4 text-left">
                <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Próxima conquista</p>
                {nextAchievement ? (
                  <>
                    <p className="text-base font-semibold text-foreground">{nextAchievement.title}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Para alcançar, ore por mais{" "}
                      <span className="font-semibold text-orange-500">{remainingToNext}</span>{" "}
                      {remainingToNext === 1 ? "dia seguido" : "dias seguidos"}.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-foreground">
                    Você já alcançou todas as conquistas de sequência. Glória a Deus!
                  </p>
                )}
              </div>

              <Button
                onClick={onClose}
                className="relative mt-6 h-11 w-full rounded-xl bg-sky-500 font-semibold text-white hover:bg-sky-500/90"
              >
                Continuar
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
