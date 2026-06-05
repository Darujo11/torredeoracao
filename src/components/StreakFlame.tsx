import { Flame } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchUserStreak } from "@/lib/prayer-data";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { progressToNext } from "@/lib/streak-milestones";

type StreakCache = { streak: number; prayedToday: boolean };
const streakCache = new Map<string, StreakCache>();

export const StreakFlame = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [prayedToday, setPrayedToday] = useState<boolean>(
    () => (user ? (streakCache.get(user.id)?.prayedToday ?? false) : false)
  );
  const [streak, setStreak] = useState<number>(
    () => (user ? (streakCache.get(user.id)?.streak ?? 0) : 0)
  );
  const [igniting, setIgniting] = useState(false);
  const prevPrayed = useRef(false);

  const load = useCallback(async () => {
    if (!user) { setPrayedToday(false); setStreak(0); return; }
    const cached = streakCache.get(user.id);
    if (cached) {
      setPrayedToday(cached.prayedToday);
      setStreak(cached.streak);
    }
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [{ count }, s] = await Promise.all([
      supabase
        .from("prayer_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("prayed_at", startOfDay.toISOString()),
      fetchUserStreak(user.id).catch(() => 0),
    ]);
    const next = (count ?? 0) > 0;
    if (!prevPrayed.current && next) {
      setIgniting(true);
      setTimeout(() => setIgniting(false), 900);
    }
    prevPrayed.current = next;
    streakCache.set(user.id, { streak: s, prayedToday: next });
    setPrayedToday(next);
    setStreak(s);
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onLogged = () => load();
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    window.addEventListener("prayer:logged", onLogged);
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(load, 60_000);
    return () => {
      window.removeEventListener("prayer:logged", onLogged);
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(t);
    };
  }, [load]);

  if (!user) return null;

  const { next: nextGoal, pct, remaining } = progressToNext(streak);

  const handleClick = () => {
    navigate("/dashboard#streak");
  };

  const trigger = (
    <button
      type="button"
      onClick={handleClick}
      aria-label={prayedToday
        ? `Sequência de ${streak} dia${streak === 1 ? "" : "s"} — orou hoje. Toque para ver sua jornada.`
        : "Acenda sua chama hoje. Toque para ver sua jornada."}
      className={cn(
        "relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all hover:scale-105 active:scale-95 cursor-pointer",
        prayedToday ? "border-secondary/40 bg-secondary/5 hover:border-secondary/70" : "border-border/40 hover:border-border"
      )}
    >
      <span className="relative inline-flex h-5 w-5 items-center justify-center">
        {igniting && (
          <>
            <span className="absolute inset-0 rounded-full bg-secondary/40 animate-ping" />
            <span className="absolute -inset-1 rounded-full bg-secondary/20 blur-sm" />
          </>
        )}
        <Flame
          fill="currentColor"
          className={cn(
            "h-5 w-5 transition-colors",
            prayedToday
              ? "text-secondary animate-flicker drop-shadow-[0_0_8px_hsl(var(--secondary)/0.7)]"
              : "text-muted-foreground/50",
            igniting && "animate-ignite"
          )}
        />
      </span>
      <span className={cn(
        "text-sm font-semibold tabular-nums",
        streak > 0 ? "text-gold" : "text-muted-foreground"
      )}>
        {streak}<span className="text-[10px] font-normal opacity-70">d</span>
      </span>
    </button>
  );

  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>{trigger}</HoverCardTrigger>
      <HoverCardContent
        align="end"
        sideOffset={10}
        className="hidden md:block w-72 glass border-border/60 p-4"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-secondary">Sua chama</p>
            <p className="font-serif text-2xl leading-none mt-1">
              {streak}
              <span className="text-base font-normal text-muted-foreground"> {streak === 1 ? "dia" : "dias"}</span>
            </p>
          </div>
          <Flame
            fill="currentColor"
            className={cn(
              "h-8 w-8 shrink-0",
              prayedToday ? "text-secondary drop-shadow-[0_0_10px_hsl(var(--secondary)/0.7)]" : "text-muted-foreground/40"
            )}
          />
        </div>

        <p className={cn(
          "text-sm mb-3",
          prayedToday ? "text-flag-green" : "text-muted-foreground"
        )}>
          {prayedToday ? "✓ Você já orou hoje" : "Acenda sua chama orando hoje"}
        </p>

        {nextGoal ? (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-muted-foreground">
                Próxima meta: <span className="text-foreground font-medium">{nextGoal.title}</span>
              </span>
              <span className="text-gold font-medium tabular-nums">{nextGoal.days}d</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-border/40 overflow-hidden">
              <div
                className="h-full bg-gradient-gold transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Faltam <span className="text-foreground font-medium">{remaining}</span> {remaining === 1 ? "dia" : "dias"}
            </p>
          </div>
        ) : (
          <p className="text-sm text-gold">Você alcançou todos os marcos. Glória!</p>
        )}

        <div className="mt-3 pt-3 border-t border-border/40">
          <span className="text-xs text-secondary hover:underline cursor-pointer" onClick={handleClick}>
            Ver minha jornada →
          </span>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};
