import { Flame } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchUserStreak } from "@/lib/prayer-data";

export const StreakFlame = () => {
  const { user } = useAuth();
  const [prayedToday, setPrayedToday] = useState(false);
  const [streak, setStreak] = useState(0);
  const [igniting, setIgniting] = useState(false);
  const prevPrayed = useRef(false);

  const load = useCallback(async () => {
    if (!user) { setPrayedToday(false); setStreak(0); return; }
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
    setPrayedToday(next);
    setStreak(s);
  }, [user]);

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

  return (
    <div
      aria-label={prayedToday
        ? `Sequência de ${streak} dia${streak === 1 ? "" : "s"} — orou hoje`
        : "Marque sua oração para acender a chama"}
      title={prayedToday
        ? `🔥 ${streak} dia${streak === 1 ? "" : "s"} de vigília — orou hoje`
        : "Marque como orado para acender sua chama"}
      className={cn(
        "relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors",
        prayedToday ? "border-secondary/40 bg-secondary/5" : "border-border/40"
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
    </div>
  );
};
