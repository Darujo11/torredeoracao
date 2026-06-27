import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Flame, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchUserStreak,
  fetchUserPrayerWeek,
  currentSlotIndex,
  userHasAnyReservation,
  type PrayerWeekDay,
} from "@/lib/prayer-data";
import { getSlotDuration, useSlotDuration } from "@/lib/prayer-settings";
import { progressToNext, STREAK_MILESTONES } from "@/lib/streak-milestones";
import { getStreakAchievementByDays, type UnlockedAchievementView } from "@/lib/achievements";
import { Button } from "@/components/ui/button";
import { PrayerStreakCelebration } from "@/components/PrayerStreakCelebration";
import { cn } from "@/lib/utils";

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"] as const;

const buildWeekFallback = (): PrayerWeekDay[] => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(start);
    d.setDate(start.getDate() + index);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return {
      dateKey: key,
      label: WEEKDAY_SHORT_PT[d.getDay()],
      prayed: false,
      isToday: key === todayKey,
    };
  });
};

const Checkin = () => {
  const { user } = useAuth();
  useSlotDuration();
  const navigate = useNavigate();
  const [prayedToday, setPrayedToday] = useState<boolean | null>(null);
  const [hasReservation, setHasReservation] = useState<boolean | null>(null);
  const [streak, setStreak] = useState(0);
  const [marking, setMarking] = useState(false);
  const [justMarked, setJustMarked] = useState(false);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [week, setWeek] = useState<PrayerWeekDay[]>([]);
  const [displayName, setDisplayName] = useState("irmão(ã)");
  const [unlockedAchievement, setUnlockedAchievement] = useState<UnlockedAchievementView | null>(null);

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari
      (window.navigator as any).standalone === true);

  const resolveDisplayName = async () => {
    const metaName =
      ((user?.user_metadata as any)?.full_name as string | undefined) ??
      ((user?.user_metadata as any)?.name as string | undefined);
    const fallback = metaName?.trim() ? metaName : "irmão(ã)";
    if (!user) return fallback;
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();
    return data?.full_name?.trim() || fallback;
  };

  const load = async () => {
    if (!user) return;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [{ count }, s, hasRes, name] = await Promise.all([
      supabase
        .from("prayer_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("prayed_at", startOfDay.toISOString()),
      fetchUserStreak(user.id).catch(() => 0),
      userHasAnyReservation(user.id).catch(() => false),
      resolveDisplayName(),
    ]);
    setPrayedToday((count ?? 0) > 0);
    setStreak(s);
    setHasReservation(hasRes);
    setDisplayName(name);
  };

  useEffect(() => {
    load();
    const onLogged = () => load();
    window.addEventListener("prayer:logged", onLogged);
    return () => window.removeEventListener("prayer:logged", onLogged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const checkin = async () => {
    if (!user || marking) return;
    let allowed = hasReservation;
    if (allowed === null) {
      allowed = await userHasAnyReservation(user.id).catch(() => false);
      setHasReservation(allowed);
    }
    if (!allowed) {
      toast.info("Reserve um turno antes de marcar sua oração", {
        description: "Escolha pelo menos 1 horário na agenda da Torre.",
        action: { label: "Ir à agenda", onClick: () => navigate("/torre#agenda") },
      });
      return;
    }
    setMarking(true);
    try {
      const idx = currentSlotIndex();
      const startMin = idx * getSlotDuration();
      const { data: slotRow } = await supabase
        .from("prayer_slots")
        .select("id")
        .eq("start_minutes", startMin)
        .maybeSingle();
      let slotId = (slotRow as any)?.id ?? null;
      if (!slotId) {
        const { data: any1 } = await supabase
          .from("prayer_slots")
          .select("id")
          .limit(1)
          .maybeSingle();
        slotId = (any1 as any)?.id ?? null;
      }
      if (!slotId) throw new Error("Nenhum turno disponível.");

      const { error } = await supabase.from("prayer_logs").insert({
        user_id: user.id,
        slot_id: slotId,
        prayed_at: new Date().toISOString(),
      } as any);
      if (error) {
        if (error.code === "23505") { setPrayedToday(true); window.dispatchEvent(new CustomEvent("prayer:logged")); return; }
        throw error;
      }

      setPrayedToday(true);
      setJustMarked(true);
      window.dispatchEvent(new CustomEvent("prayer:logged"));
      toast.success("Sua chama está acesa hoje 🔥");
      const streakBefore = streak;
      const [streakNow, weekNow, nameNow] = await Promise.all([
        fetchUserStreak(user.id).catch(() => streak),
        fetchUserPrayerWeek(user.id).catch(() => buildWeekFallback()),
        resolveDisplayName(),
      ]);
      const newlyUnlockedMilestone = STREAK_MILESTONES.find((m) => m.days === streakNow && streakNow > streakBefore);
      setStreak(streakNow);
      setWeek(weekNow);
      setDisplayName(nameNow);
      setUnlockedAchievement(newlyUnlockedMilestone ? getStreakAchievementByDays(newlyUnlockedMilestone.days) : null);
      setCelebrationOpen(true);
      load();
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível registrar a oração");
    } finally {
      setMarking(false);
    }
  };

  const close = () => {
    if (isStandalone) {
      // Em PWA standalone, tentar fechar; fallback navega
      window.close();
      setTimeout(() => navigate("/torre"), 100);
    } else {
      navigate("/torre");
    }
  };

  const { next: nextGoal, remaining } = progressToNext(streak);
  const ready = prayedToday !== null;

  return (
    <>
      <PrayerStreakCelebration
        open={celebrationOpen}
        onClose={() => setCelebrationOpen(false)}
        userName={displayName}
        streak={streak}
        week={week}
        unlockedAchievement={unlockedAchievement}
      />
      <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background via-background to-[hsl(222_60%_8%)] px-6 py-12 text-center">
        <Link to="/torre" className="absolute top-6 left-6 text-xs text-muted-foreground hover:text-foreground">
          ← Torre
        </Link>

        <div className="relative mb-8">
          <span
            className={cn(
              "absolute inset-0 rounded-full blur-2xl transition-opacity",
              prayedToday ? "bg-secondary/40 opacity-100" : "bg-muted/20 opacity-50",
            )}
          />
          <Flame
            fill="currentColor"
            className={cn(
              "relative h-32 w-32 transition-all duration-500",
              prayedToday
                ? "text-secondary animate-flicker drop-shadow-[0_0_30px_hsl(var(--secondary)/0.85)]"
                : "text-muted-foreground/40",
              justMarked && "animate-ignite",
            )}
          />
        </div>

        <p className="text-xs uppercase tracking-[0.2em] text-secondary mb-2">Sua chama</p>
        <h1 className="font-serif text-5xl mb-1 tabular-nums">
          {streak}
          <span className="text-2xl text-muted-foreground"> {streak === 1 ? "dia" : "dias"}</span>
        </h1>

        {ready && (
          prayedToday ? (
            <>
              <p className="text-flag-green text-lg mt-4 mb-2 flex items-center justify-center gap-2">
                <Check className="h-5 w-5" /> Você já orou hoje
              </p>
              {nextGoal && (
                <p className="text-sm text-muted-foreground mb-8">
                  Faltam <span className="text-foreground font-medium">{remaining}</span>{" "}
                  {remaining === 1 ? "dia" : "dias"} para <span className="text-gold">{nextGoal.title}</span>
                </p>
              )}
              <div className="flex flex-col gap-2 w-full max-w-xs">
                <Button onClick={() => navigate("/torre")} className="bg-gradient-gold text-secondary-foreground">
                  Ir para a Torre <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
                {isStandalone && (
                  <Button variant="ghost" onClick={close} className="text-muted-foreground">
                    Fechar
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-muted-foreground text-base mt-4 mb-8 max-w-sm">
                {hasReservation === false
                  ? "Reserve pelo menos 1 turno na agenda da Torre antes de marcar sua oração."
                  : "Acenda sua chama hoje. Um toque é suficiente para registrar sua vigília."}
              </p>
              <Button
                onClick={hasReservation === false ? () => navigate("/torre#agenda") : checkin}
                disabled={marking}
                size="lg"
                className="bg-gradient-gold text-secondary-foreground shadow-glow text-base px-8 h-14 rounded-full"
              >
                <Flame className="mr-2 h-5 w-5" fill="currentColor" />
                {marking ? "Acendendo…" : hasReservation === false ? "Ir à agenda" : "Acendi minha chama hoje"}
              </Button>
              {nextGoal && (
                <p className="text-xs text-muted-foreground mt-6">
                  Próxima meta: <span className="text-gold">{nextGoal.title}</span> · faltam {remaining}{" "}
                  {remaining === 1 ? "dia" : "dias"}
                </p>
              )}
            </>
          )
        )}

        {!ready && <p className="text-muted-foreground mt-6">Carregando…</p>}
      </main>
    </>
  );
};

export default Checkin;
