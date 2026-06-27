import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PrayerClock } from "@/components/PrayerClock";
import {
  verseOfDay,
  formatSlotTime,
  fetchUserStreak,
  fetchUserPrayerWeek,
  fetchSlotsWithReservations,
  fetchBatonForUser,
  fetchPrayerEcho,
  type PrayerSlot,
  type BatonInfo,
  type PrayerEcho,
  type PrayerWeekDay,
} from "@/lib/prayer-data";
import { BatonBanner } from "@/components/BatonBanner";
import { PrayerEchoCard } from "@/components/PrayerEchoCard";
import { PartnerCard } from "@/components/PartnerCard";
import { FavoritesSection } from "@/components/bible/FavoritesSection";
import { NotesSection } from "@/components/bible/NotesSection";
import { EngagementPanel } from "@/components/EngagementPanel";
import { Calendar, Check, Clock, Flame, Heart, Megaphone, Trophy, Undo2 } from "lucide-react";
import { AchievementBadge } from "@/components/AchievementBadge";
import { AchievementCelebrationModal } from "@/components/AchievementCelebrationModal";
import { PrayerStreakCelebration } from "@/components/PrayerStreakCelebration";
import { getAchievements, type Achievement } from "@/lib/achievements";
import { progressToNext } from "@/lib/streak-milestones";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

interface NextSlot {
  id: string;
  startMinutes: number;
  inMinutes: number;
}

const Dashboard = () => {
  const verse = verseOfDay();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [streak, setStreak] = useState<number>(0);
  const [totalPrayers, setTotalPrayers] = useState<number>(0);
  const [supportedCount, setSupportedCount] = useState<number>(0);
  const [mySlots, setMySlots] = useState<{ id: string; startMinutes: number }[]>([]);
  const [next, setNext] = useState<NextSlot | null>(null);
  const [marking, setMarking] = useState(false);
  const [prayedToday, setPrayedToday] = useState(false);
  const [justMarked, setJustMarked] = useState(false);
  const [lastLog, setLastLog] = useState<{ id: string; slotId: string | null; expiresAt: number } | null>(null);
  const [undoLeft, setUndoLeft] = useState(0);
  const [allSlots, setAllSlots] = useState<PrayerSlot[]>([]);
  const [selected, setSelected] = useState<PrayerSlot | null>(null);
  const [baton, setBaton] = useState<BatonInfo | null>(null);
  const [echo, setEcho] = useState<PrayerEcho | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);
  const [celebratingAchievement, setCelebratingAchievement] = useState<Achievement | null>(null);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [celebrationWeek, setCelebrationWeek] = useState<PrayerWeekDay[]>([]);
  const [displayName, setDisplayName] = useState("irmão(ã)");

  const getCelebratedIds = () =>
    new Set<string>(JSON.parse(localStorage.getItem("torre:celebrated") ?? "[]"));
  const markCelebrated = (id: string) => {
    const ids = getCelebratedIds();
    ids.add(id);
    localStorage.setItem("torre:celebrated", JSON.stringify([...ids]));
  };

  const resolveDisplayName = useCallback(async () => {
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
  }, [user]);

  const loadAll = useCallback(async (): Promise<{
    streak: number;
    mySlots: { id: string; startMinutes: number }[];
    supportedCount: number;
    totalPrayers: number;
  } | undefined> => {
    if (!user) return;
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const [streakVal, totalRes, supRes, slotsRes, todayRes] = await Promise.all([
        fetchUserStreak(user.id),
        supabase.from("prayer_logs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("request_supporters").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase
          .from("slot_reservations")
          .select("id, prayer_slots(id, start_minutes)")
          .eq("user_id", user.id),
        supabase
          .from("prayer_logs")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .gte("prayed_at", startOfDay.toISOString()),
      ]);
      setStreak(streakVal);
      setTotalPrayers(totalRes.count ?? 0);
      setSupportedCount(supRes.count ?? 0);
      setPrayedToday((todayRes.count ?? 0) > 0);

      const slots = (slotsRes.data ?? [])
        .map((r: any) => ({
          id: r.prayer_slots?.id,
          startMinutes: r.prayer_slots?.start_minutes,
        }))
        .filter((s) => s.id != null && s.startMinutes != null)
        .sort((a, b) => a.startMinutes - b.startMinutes);
      setMySlots(slots);

      // calcula próximo turno (a partir de agora, no fuso local)
      if (slots.length > 0) {
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        const upcoming = slots.find((s) => s.startMinutes > nowMin) ?? slots[0];
        const diff = upcoming.startMinutes > nowMin
          ? upcoming.startMinutes - nowMin
          : 24 * 60 - nowMin + upcoming.startMinutes;
        setNext({ id: upcoming.id, startMinutes: upcoming.startMinutes, inMinutes: diff });
      } else {
        setNext(null);
      }

      try { setBaton(await fetchBatonForUser(user.id)); }
      catch (e) { console.warn("baton:", e); }

      try { setEcho(await fetchPrayerEcho(user.id)); }
      catch (e) { console.warn("echo:", e); }

      return {
        streak: streakVal,
        mySlots: slots,
        supportedCount: supRes.count ?? 0,
        totalPrayers: totalRes.count ?? 0,
      };
    } catch (err: any) {
      console.error("Erro ao carregar painel:", err);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login");
      return;
    }
    if (user) loadAll();
  }, [user, authLoading, navigate, loadAll]);

  // Refresh do echo quando o listener global avisar
  useEffect(() => {
    if (!user) return;
    const handler = () => {
      fetchPrayerEcho(user.id).then(setEcho).catch(() => {});
    };
    window.addEventListener("prayer:echo-refresh", handler);
    return () => window.removeEventListener("prayer:echo-refresh", handler);
  }, [user?.id]);

  // Carrega slots para o círculo + realtime
  useEffect(() => {
    if (!user) return;
    const load = () => fetchSlotsWithReservations().then(setAllSlots).catch(console.error);
    load();
    const ch = supabase
      .channel("dashboard-slots")
      .on("postgres_changes", { event: "*", schema: "public", table: "slot_reservations" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  const markAsPrayed = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setMarking(true);
    try {
      // snapshot conquistas antes do insert
      const earnedBefore = new Set(
        getAchievements({ streak, mySlots, supportedCount })
          .filter((a) => a.earned)
          .map((a) => a.id)
      );

      const slotId = next?.id ?? null;
      const { data, error } = await supabase.from("prayer_logs").insert({
        user_id: user.id,
        slot_id: slotId,
        prayed_at: new Date().toISOString(),
      } as any).select("id").single();
      if (error) {
        if (error.code === "23505") { setJustMarked(true); window.dispatchEvent(new CustomEvent("prayer:logged")); await loadAll(); return; }
        throw error;
      }
      toast.success("Oração registrada — Deus ouviu sua vigília 🔥");
      setJustMarked(true);
      setTimeout(() => setJustMarked(false), 1400);
      const [streakNow, weekNow, nameNow] = await Promise.all([
        fetchUserStreak(user.id).catch(() => streak),
        fetchUserPrayerWeek(user.id).catch(() => buildWeekFallback()),
        resolveDisplayName(),
      ]);
      setStreak(streakNow);
      setCelebrationWeek(weekNow);
      setDisplayName(nameNow);
      setCelebrationOpen(true);
      if (slotId) {
        window.dispatchEvent(new CustomEvent("prayer:flash-slot", { detail: { slotId } }));
      }
      window.dispatchEvent(new CustomEvent("prayer:logged"));
      if (data?.id) {
        setLastLog({ id: data.id, slotId, expiresAt: Date.now() + 8000 });
      }

      const fresh = await loadAll();
      if (fresh) {
        const celebrated = getCelebratedIds();
        const newlyEarned = getAchievements(fresh).filter(
          (a) => a.earned && !earnedBefore.has(a.id) && !celebrated.has(a.id)
        );
        if (newlyEarned.length > 0) {
          markCelebrated(newlyEarned[0].id);
          setCelebratingAchievement(newlyEarned[0]);
        }
      }
    } catch (err: any) {
      toast.error(err.message ?? "Não foi possível registrar a oração");
    } finally {
      setMarking(false);
    }
  };

  const undoMarkAsPrayed = async () => {
    if (!lastLog) return;
    const { id, slotId } = lastLog;
    setLastLog(null);
    setJustMarked(false);
    try {
      const { error } = await supabase.from("prayer_logs").delete().eq("id", id);
      if (error) throw error;
      if (slotId) {
        window.dispatchEvent(new CustomEvent("prayer:flash-cancel", { detail: { slotId } }));
      }
      window.dispatchEvent(new CustomEvent("prayer:logged"));
      toast("Marcação desfeita");
      await loadAll();
    } catch (err: any) {
      toast.error(err.message ?? "Não foi possível desfazer");
    }
  };

  // Countdown da janela de desfazer
  useEffect(() => {
    if (!lastLog) { setUndoLeft(0); return; }
    const tick = () => {
      const left = Math.max(0, Math.ceil((lastLog.expiresAt - Date.now()) / 1000));
      setUndoLeft(left);
      if (left <= 0) setLastLog(null);
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [lastLog]);

  return (
    <div className="min-h-screen">
      <PrayerStreakCelebration
        open={celebrationOpen}
        onClose={() => setCelebrationOpen(false)}
        userName={displayName}
        streak={streak}
        week={celebrationWeek}
      />
      <Header />
      <div className="container py-6 md:py-12 px-3 sm:px-6 max-w-6xl">
        <div className="mb-6 md:mb-10 flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Shalom, irmão(ã)</p>
            <h1 className="font-serif text-3xl md:text-5xl">Seu painel de vigília</h1>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="glass border-secondary/30"
          >
            <Link to="/avisos">
              <Megaphone className="mr-2 h-4 w-4" /> Avisos
            </Link>
          </Button>
        </div>

        <PrayerEchoCard data={echo} />
        {user && (
          <div className="mb-6 md:mb-8">
            <EngagementPanel userId={user.id} />
          </div>
        )}
        <PartnerCard />
        <BatonBanner info={baton} />

        {/* Próximo turno */}
        <div className="glass rounded-2xl p-5 md:p-8 mb-6 md:mb-8 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-radial-glow opacity-50 pointer-events-none" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-5 md:gap-6 md:items-center">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Seu próximo turno</p>
              {next ? (
                <>
                  <h2 className={`font-serif text-4xl md:text-5xl mb-2 inline-flex items-center gap-3 ${prayedToday ? `text-flag-green drop-shadow-[0_0_18px_hsl(var(--flag-green)/0.55)] ${justMarked ? "animate-scale-in" : ""}` : "text-gold"}`}>
                    {formatSlotTime(next.startMinutes)}
                    {prayedToday && <Check className={`h-7 w-7 text-flag-green ${justMarked ? "animate-pulse" : ""}`} />}
                  </h2>
                  <p className={prayedToday ? "text-flag-green/80" : "text-muted-foreground"}>
                    {prayedToday ? "Turno orado hoje 🔥" : `em aproximadamente ${next.inMinutes} minutos`}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-serif text-2xl md:text-3xl text-gold mb-2">Nenhum turno reservado</h2>
                  <p className="text-muted-foreground">
                    <Link to="/torre" className="underline hover:text-secondary">Reserve seu turno na Torre</Link>
                  </p>
                </>
              )}
            </div>
            <Button
              onClick={markAsPrayed}
              disabled={marking || !user || prayedToday}
              className={
                prayedToday
                  ? `h-14 md:h-12 w-full md:w-auto px-6 bg-success/15 text-success border border-success/40 hover:bg-success/15 cursor-default ${justMarked ? "animate-scale-in shadow-[0_0_24px_hsl(var(--success)/0.45)]" : ""}`
                  : "h-14 md:h-12 w-full md:w-auto px-6 bg-gradient-gold text-secondary-foreground shadow-glow"
              }
            >
              {prayedToday ? (
                <>
                  <Check className={`mr-2 h-4 w-4 ${justMarked ? "animate-pulse" : ""}`} /> Orado hoje
                </>
              ) : (
                <>
                  <Flame className="mr-2 h-4 w-4" />
                  {marking ? "Registrando…" : "Marcar como Orado"}
                </>
              )}
            </Button>
            {lastLog && undoLeft > 0 && (
              <button
                onClick={undoMarkAsPrayed}
                className="md:absolute md:right-6 md:top-6 inline-flex items-center justify-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-secondary/60 transition-colors animate-fade-in self-start"
                aria-label={`Desfazer marcação (${undoLeft}s)`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                Desfazer · {undoLeft}s
              </button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div id="streak" className="grid grid-cols-3 gap-2 sm:gap-4 mb-6 md:mb-8 scroll-mt-24">
          <StatCard icon={Flame} label="Sequência" value={`${streak}${streak === 1 ? "d" : "d"}`} fullLabel={`Sequência atual`} fullValue={`${streak} ${streak === 1 ? "dia" : "dias"}`} />
          <StatCard icon={Trophy} label="Orações" value={String(totalPrayers)} fullLabel="Total de orações" fullValue={String(totalPrayers)} />
          <StatCard icon={Heart} label="Apoiados" value={String(supportedCount)} fullLabel="Pedidos apoiados" fullValue={String(supportedCount)} />
        </div>

        <div className="grid lg:grid-cols-2 gap-4 md:gap-6">
          {/* Versículo */}
          <div className="glass rounded-xl p-5 md:p-8">
            <p className="text-xs uppercase tracking-wider text-secondary mb-3 md:mb-4">Versículo do dia</p>
            <p className="verse text-xl md:text-2xl mb-3 leading-relaxed">"{verse.text}"</p>
            <p className="text-sm text-gold">— {verse.ref}</p>
          </div>

          {/* Conquistas */}
          {(() => {
            const achievements = getAchievements({ streak, mySlots, supportedCount });
            const earnedCount = achievements.filter((a) => a.earned).length;
            const { next, pct, remaining } = progressToNext(streak);
            return (
              <div className="glass rounded-xl p-5 md:p-8">
                <div className="flex items-baseline justify-between mb-4 md:mb-5">
                  <p className="text-xs uppercase tracking-wider text-secondary">Conquistas</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="text-gold font-semibold">{earnedCount}</span>/{achievements.length}
                  </p>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 md:gap-4">
                  {achievements.map((a, i) => (
                    <AchievementBadge
                      key={a.id}
                      icon={a.icon}
                      title={a.title}
                      description={a.description}
                      criterion={a.criterion}
                      earned={a.earned}
                      index={i}
                      onClick={() => setSelectedAchievement(a)}
                    />
                  ))}
                </div>
                {next && (
                  <div className="mt-5 pt-4 border-t border-border/50">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-muted-foreground">
                        Faltam <span className="text-foreground font-medium">{remaining}</span>{" "}
                        {remaining === 1 ? "dia" : "dias"} para{" "}
                        <span className="text-gold">{next.title}</span>
                      </span>
                      <span className="text-gold font-semibold">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        <NotesSection className="mt-4 md:mt-6" />
        <FavoritesSection className="mt-4 md:mt-6" />

        {/* Círculo de Oração 24h */}
        <div className="glass rounded-xl p-5 md:p-8 mt-4 md:mt-6">
          <div className="flex justify-between items-center mb-4 md:mb-6 flex-wrap gap-2">
            <div>
              <p className="text-xs uppercase tracking-wider text-secondary">Círculo de Oração · 24h</p>
              <p className="text-sm text-muted-foreground mt-1">
                Toque em um setor para ver os intercessores daquele turno.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/torre">Ver Torre</Link>
            </Button>
          </div>
          <div className="max-w-[320px] md:max-w-none mx-auto">
            <PrayerClock slots={allSlots} onSelect={setSelected} />
          </div>
        </div>

        {/* Meus turnos */}
        <div className="glass rounded-xl p-5 md:p-8 mt-4 md:mt-6">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <p className="text-xs uppercase tracking-wider text-secondary">Meus turnos</p>
            <Button asChild variant="ghost" size="sm">
              <Link to="/torre">Adicionar turno</Link>
            </Button>
          </div>
          {mySlots.length === 0 ? (
            <p className="text-sm text-muted-foreground">Você ainda não reservou nenhum turno.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {mySlots.map((s) => (
                <div key={s.id} className="rounded-lg border border-border/60 p-3 md:p-4">
                  <p className="font-serif text-lg md:text-xl text-gold flex items-center gap-2">
                    <Clock className="h-4 w-4" /> {formatSlotTime(s.startMinutes)}
                  </p>
                  <p className="text-[10px] md:text-xs text-muted-foreground mt-1">Recorrência: diária</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="glass border-secondary/30">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif text-3xl">
                  {formatSlotTime(selected.startMinutes)}
                </DialogTitle>
                <DialogDescription>Turno de 15 minutos de intercessão</DialogDescription>
              </DialogHeader>
              {selected.intercessors.length > 0 ? (
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Intercessores</p>
                  {selected.intercessors.map((i) => (
                    <div key={i.id} className="flex items-center gap-3 py-2">
                      <div className="h-9 w-9 rounded-full bg-gradient-gold flex items-center justify-center text-secondary-foreground font-medium">
                        {i.name[0]}
                      </div>
                      <span>{i.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-2">
                  <p className="verse text-muted-foreground mb-4">
                    "A seara é grande, mas os trabalhadores são poucos." — Lucas 10:2
                  </p>
                  <Button asChild className="w-full bg-gradient-gold text-secondary-foreground shadow-glow">
                    <Link to="/torre">Reservar na Torre</Link>
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog de detalhes da conquista */}
      <Dialog open={!!selectedAchievement} onOpenChange={() => setSelectedAchievement(null)}>
        <DialogContent className="glass border-secondary/30 max-w-sm">
          {selectedAchievement && (() => {
            const A = selectedAchievement;
            const Icon = A.icon;
            return (
              <>
                <DialogHeader className="items-center text-center pt-2">
                  <div className={`h-20 w-20 rounded-full flex items-center justify-center mb-3 mx-auto ${
                    A.earned
                      ? "bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 ring-2 ring-gold/40 shadow-[0_0_28px_-4px_hsl(var(--hl-gold)/0.6)]"
                      : "bg-gradient-to-br from-muted to-muted/60 ring-1 ring-border opacity-70"
                  }`}>
                    <Icon className={`h-9 w-9 ${A.earned ? "text-background drop-shadow-sm" : "text-muted-foreground"}`} strokeWidth={A.earned ? 2.2 : 1.8} />
                  </div>
                  <DialogTitle className="font-serif text-2xl">{A.title}</DialogTitle>
                  <DialogDescription asChild>
                    <div className="space-y-3 mt-1">
                      {A.earned ? (
                        <div>
                          <div className="flex items-center justify-center gap-2 text-sm font-medium text-flag-green">
                            <Check className="h-4 w-4" />
                            Conquista desbloqueada!
                          </div>
                          <p className="text-xs text-muted-foreground mt-2 text-center">{A.description}</p>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-border/50 bg-background/30 px-4 py-3 text-left">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-secondary/70 mb-1">Como conquistar</p>
                          <p className="text-sm text-foreground">{A.description}</p>
                        </div>
                      )}
                    </div>
                  </DialogDescription>
                </DialogHeader>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Modal de celebração de conquista */}
      {celebratingAchievement && (() => {
        const achievements = getAchievements({ streak, mySlots, supportedCount });
        const earnedCount = achievements.filter((a) => a.earned).length;
        return (
          <AchievementCelebrationModal
            achievement={celebratingAchievement}
            streak={streak}
            totalPrayers={totalPrayers}
            earnedCount={earnedCount}
            onClose={() => setCelebratingAchievement(null)}
          />
        );
      })()}
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, fullLabel, fullValue }: any) => (
  <div className="glass rounded-xl p-3 sm:p-6">
    <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-secondary mb-2 sm:mb-3" />
    <p className="font-serif text-xl sm:text-3xl">
      <span className="sm:hidden">{value}</span>
      <span className="hidden sm:inline">{fullValue ?? value}</span>
    </p>
    <p className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground mt-1">
      <span className="sm:hidden">{label}</span>
      <span className="hidden sm:inline">{fullLabel ?? label}</span>
    </p>
  </div>
);

export default Dashboard;
