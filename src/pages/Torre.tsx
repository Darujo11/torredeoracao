import { Header } from "@/components/Header";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  currentSlotIndex,
  fetchPrayedSlotIdsToday,
  fetchPrayedSlotIdsHistory,
  fetchSlotsWithReservations,
  fetchUserPrayerWeek,
  fetchUserStreak,
  formatSlotTime,
  reserveSlot,
  cancelReservation,
  CHURCH_JEOVA_ID,
  type PrayedSlotHistoryEntry,
  type PrayerSlot,
  type PrayerWeekDay,
} from "@/lib/prayer-data";
import { useSlotDuration } from "@/lib/prayer-settings";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Users, Flame, Check, Sparkle, BookOpen, ChevronRight, Moon, Sunrise, Sun, Sunset, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { detectGender } from "@/lib/gender";
import { OrphanSlotCallout } from "@/components/OrphanSlotCallout";
import { PrayingNowMural } from "@/components/PrayingNowMural";
import { VerseRotator } from "@/components/VerseRotator";
import { AdminAnnouncementBanner } from "@/components/AdminAnnouncementBanner";
import { MobilizationAlertCard } from "@/components/MobilizationAlertCard";
import { AlvosOracao } from "@/components/AlvosOracao";
import { PrayerStreakCelebration } from "@/components/PrayerStreakCelebration";
import { STREAK_MILESTONES } from "@/lib/streak-milestones";
import { getStreakAchievementByDays, type UnlockedAchievementView } from "@/lib/achievements";

// Faixas do dia (minutos desde 00:00)
const PERIODS = [
  { key: "madrugada", label: "Madrugada", hint: "00h – 06h", icon: Moon,    start: 0,    end: 360  },
  { key: "manha",     label: "Manhã",     hint: "06h – 12h", icon: Sunrise, start: 360,  end: 720  },
  { key: "tarde",     label: "Tarde",     hint: "12h – 18h", icon: Sun,     start: 720,  end: 1080 },
  { key: "noite",     label: "Noite",     hint: "18h – 24h", icon: Sunset,  start: 1080, end: 1440 },
] as const;

const SLOTS_CACHE_KEY = "torre:slots-cache:v1";
const CACHE_TTL_MS = 60_000;
const REALTIME_RELOAD_COOLDOWN_MS = 1200;
const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"] as const;

type CachedShape = {
  ts: number;
  slots: PrayerSlot[];
  prayedSlotIds: string[];
  mySlotIds: string[];
};

const readCache = (): CachedShape | null => {
  try {
    const raw = sessionStorage.getItem(SLOTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedShape;
    if (!parsed?.ts || Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed;
  } catch { return null; }
};

const writeCache = (data: Omit<CachedShape, "ts">) => {
  try {
    sessionStorage.setItem(SLOTS_CACHE_KEY, JSON.stringify({ ts: Date.now(), ...data }));
  } catch { /* ignore */ }
};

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

const Torre = () => {
  const duration = useSlotDuration();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();

  // Hidratação síncrona a partir do sessionStorage para sensação instantânea
  const initialCache = useMemo(() => readCache(), []);
  const [slots, setSlots] = useState<PrayerSlot[]>(initialCache?.slots ?? []);
  const [selected, setSelected] = useState<PrayerSlot | null>(null);
  const [loading, setLoading] = useState<boolean>(!initialCache);
  const [nowIndex, setNowIndex] = useState(currentSlotIndex());
  const [gender, setGender] = useState<"f" | "m">("f");
  const mountedAt = useRef<number>(Date.now());
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const didScroll = useRef(false);
  const [mySlotIds, setMySlotIds] = useState<Set<string>>(new Set(initialCache?.mySlotIds ?? []));
  const [flashSlotIds, setFlashSlotIds] = useState<Set<string>>(new Set());
  const [prayedSlotIds, setPrayedSlotIds] = useState<Set<string>>(new Set(initialCache?.prayedSlotIds ?? []));
  const [prayedHistory, setPrayedHistory] = useState<Map<string, PrayedSlotHistoryEntry>>(new Map());
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [celebrationWeek, setCelebrationWeek] = useState<PrayerWeekDay[]>([]);
  const [celebrationStreak, setCelebrationStreak] = useState(0);
  const [displayName, setDisplayName] = useState("irmão(ã)");
  const [unlockedAchievement, setUnlockedAchievement] = useState<UnlockedAchievementView | null>(null);
  const flashTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  // Cache de nomes em memória para evitar consulta a profiles em cada evento realtime
  const nameCache = useRef<Map<string, string>>(new Map());
  const lastRealtimeReloadRef = useRef<number>(0);

  const flashSlot = useCallback((slotId: string) => {
    if (!slotId) return;
    setFlashSlotIds((prev) => {
      const next = new Set(prev);
      next.add(slotId);
      return next;
    });
    const existing = flashTimers.current.get(slotId);
    if (existing) clearTimeout(existing);
    const t = setTimeout(() => {
      setFlashSlotIds((prev) => {
        const next = new Set(prev);
        next.delete(slotId);
        return next;
      });
      flashTimers.current.delete(slotId);
    }, 2500);
    flashTimers.current.set(slotId, t);
  }, []);

  useEffect(() => () => {
    flashTimers.current.forEach((t) => clearTimeout(t));
    flashTimers.current.clear();
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const slotId = (e as CustomEvent).detail?.slotId;
      if (slotId) flashSlot(slotId);
    };
    window.addEventListener("prayer:flash-slot", handler);
    return () => window.removeEventListener("prayer:flash-slot", handler);
  }, [flashSlot]);

  const cancelFlash = useCallback((slotId: string) => {
    if (!slotId) return;
    const t = flashTimers.current.get(slotId);
    if (t) { clearTimeout(t); flashTimers.current.delete(slotId); }
    setFlashSlotIds((prev) => {
      if (!prev.has(slotId)) return prev;
      const next = new Set(prev);
      next.delete(slotId);
      return next;
    });
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const slotId = (e as CustomEvent).detail?.slotId;
      if (slotId) cancelFlash(slotId);
    };
    window.addEventListener("prayer:flash-cancel", handler);
    return () => window.removeEventListener("prayer:flash-cancel", handler);
  }, [cancelFlash]);

  useEffect(() => {
    let cancel = false;
    const run = async () => {
      if (!user) { if (!cancel) setGender("f"); return; }
      const metaName =
        (user.user_metadata as any)?.full_name ||
        (user.user_metadata as any)?.name ||
        "";
      let name = metaName as string;
      if (!name) {
        const { data } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle();
        name = data?.full_name ?? "";
      }
      if (!cancel) setGender(detectGender(name));
    };
    run();
    return () => { cancel = true; };
  }, [user?.id]);

  useEffect(() => {
    const t = setInterval(() => setNowIndex(currentSlotIndex()), 30000);
    return () => clearInterval(t);
  }, []);

  // Reset automático à meia-noite: limpa "Orado hoje" e recarrega a grade.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 5, 0); // 5s depois da meia-noite p/ evitar borda
      const ms = next.getTime() - now.getTime();
      timer = setTimeout(async () => {
        setPrayedSlotIds(new Set());
        try { setPrayedSlotIds(await fetchPrayedSlotIdsToday()); } catch { /* ignore */ }
        scheduleMidnight();
      }, ms);
    };
    scheduleMidnight();
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loading && slots.length && !didScroll.current && currentRef.current) {
      didScroll.current = true;
      // pequeno delay para garantir layout pronto
      setTimeout(() => {
        currentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }
  }, [loading, slots]);

  // Fase 1: crítica — slots + orados hoje. Libera a grade rapidamente.
  // Fase 2: secundária — reservas próprias + histórico 90 dias (não bloqueia).
  const load = useCallback(async () => {
    try {
      const [slotsData, prayed] = await Promise.all([
        fetchSlotsWithReservations(),
        fetchPrayedSlotIdsToday(),
      ]);
      setSlots(slotsData);
      setPrayedSlotIds(prayed);
      setLoading(false);

      // Popula o cache de nomes a partir das reservas (evita consulta a profiles no realtime)
      slotsData.forEach((s) => s.intercessors.forEach((i) => {
        if (i.name && i.name !== "Intercessor") {
          // i.id é o id da reserva, não do user — não dá pra mapear direto aqui.
          // O cache será alimentado por queries pontuais quando necessário.
        }
      }));

      // Fase 2: dados secundários do usuário (background)
      if (user) {
        Promise.all([
          supabase.from("slot_reservations").select("slot_id").eq("user_id", user.id),
          fetchPrayedSlotIdsHistory(user.id, 90).catch(() => new Map()),
        ]).then(([{ data: mine }, history]) => {
          const mineSet = new Set((mine ?? []).map((r: any) => r.slot_id).filter(Boolean));
          setMySlotIds(mineSet);
          setPrayedHistory(history as Map<string, PrayedSlotHistoryEntry>);
          writeCache({
            slots: slotsData,
            prayedSlotIds: Array.from(prayed),
            mySlotIds: Array.from(mineSet),
          });
        }).catch((e) => console.warn("Fase 2 falhou:", e));
      } else {
        setMySlotIds(new Set());
        setPrayedHistory(new Map());
        writeCache({
          slots: slotsData,
          prayedSlotIds: Array.from(prayed),
          mySlotIds: [],
        });
      }
    }
    catch (e: any) {
      console.error(e);
      toast.error(e.message ?? "Erro ao carregar a Torre");
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { if (!authLoading) load(); }, [authLoading, duration, load]);

  // Deep-link: ?reserve=NN abre o dialog do slot correspondente
  useEffect(() => {
    if (loading || slots.length === 0) return;
    const r = searchParams.get("reserve");
    if (!r) return;
    const idx = Number(r);
    const target = slots.find((s) => s.index === idx);
    if (target) {
      setSelected(target);
      const next = new URLSearchParams(searchParams);
      next.delete("reserve");
      setSearchParams(next, { replace: true });
    }
  }, [loading, slots, searchParams, setSearchParams]);

  // Realtime: atualiza grade quando reservas mudam e notifica orações concluídas
  useEffect(() => {
    const reloadDebounced = (() => {
      let t: any;
      return () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const now = Date.now();
          if (now - lastRealtimeReloadRef.current < REALTIME_RELOAD_COOLDOWN_MS) return;
          lastRealtimeReloadRef.current = now;
          load();
        }, 450);
      };
    })();

    const channel = supabase
      .channel("torre-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "slot_reservations" },
        () => reloadDebounced()
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "prayer_logs" },
        async (payload: any) => {
          const row = payload.new ?? {};
          const ts = row.prayed_at ? new Date(row.prayed_at).getTime() : Date.now();

          if (row.slot_id) {
            setPrayedSlotIds((prev) => {
              if (prev.has(row.slot_id)) return prev;
              const next = new Set(prev);
              next.add(row.slot_id);
              return next;
            });
            if (user && row.user_id === user.id) {
              setPrayedHistory((prev) => {
                const next = new Map(prev);
                const cur = next.get(row.slot_id);
                next.set(row.slot_id, {
                  count: (cur?.count ?? 0) + 1,
                  lastAt: row.prayed_at ?? new Date().toISOString(),
                });
                return next;
              });
            }
          }

          if (ts < mountedAt.current - 5000) return;

          // Não flashar para o próprio usuário — isPrayed já colore o slot imediatamente
          if (user && row.user_id === user.id) return;

          if (row.slot_id) flashSlot(row.slot_id);

          let name = nameCache.current.get(row.user_id) ?? "";
          if (!name && row.user_id) {
            const { data: p } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", row.user_id)
              .maybeSingle();
            name = p?.full_name ?? "Um irmão";
            nameCache.current.set(row.user_id, name);
          }
          toast(`${name || "Um irmão"} acabou de orar`, {
            description: "Glória a Deus! A intercessão continua.",
            icon: <Flame className="h-4 w-4 text-secondary" />,
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "prayer_logs" },
        async () => {
          // Recarrega o conjunto do dia para refletir desfazer
          try { setPrayedSlotIds(await fetchPrayedSlotIdsToday()); } catch { /* ignore */ }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id, flashSlot, load]);

  const stats = useMemo(() => {
    const covered = slots.filter((s) => s.intercessors.length > 0).length;
    const total = slots.length || (1440 / duration);
    return { covered, empty: total - covered, pct: Math.round((covered / total) * 100) };
  }, [slots, duration]);

  // Agrupamento por período do dia
  const grouped = useMemo(() => {
    return PERIODS.map((p) => {
      const items = slots.filter((s) => s.startMinutes >= p.start && s.startMinutes < p.end);
      const covered = items.filter((s) => s.intercessors.length > 0).length;
      return { ...p, items, covered };
    });
  }, [slots]);

  const reserve = async () => {
    if (!selected) return;
    if (!user) { toast.info("Faça login para reservar um turno."); navigate("/login"); return; }
    const isSelectedMine = mySlotIds.has(selected.id);
    if (!isSelectedMine && mySlotIds.size > 0) {
      const proceed = confirm("Você já tem um turno reservado. Quer cobrir outro?");
      if (!proceed) return;
    }
    try {
      await reserveSlot(selected.id, user.id);
      toast.success("Que bênção! Você foi separado(a) para vigiar.", {
        description: `${formatSlotTime(selected.startMinutes)} — "Vigiai e orai" (Mateus 26:41)`,
      });
      setSelected(null);
      load();
      window.dispatchEvent(new CustomEvent("reservation:changed"));
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível reservar.");
    }
  };

  const [marking, setMarking] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const askPrayedSlotId = (): string | null => {
    const mineSlots = slots
      .filter((s) => mySlotIds.has(s.id))
      .sort((a, b) => a.startMinutes - b.startMinutes);

    if (mineSlots.length === 0) return null;
    if (mineSlots.length === 1) return mineSlots[0].id;

    const options = mineSlots
      .map((s, i) => `${i + 1} - ${formatSlotTime(s.startMinutes)}`)
      .join("\n");

    const answer = prompt(
      `Você tem mais de um turno reservado. Em qual turno você orou?\n\n${options}\n\nDigite o número da opção:`,
      "1",
    );
    if (!answer) return null;
    const idx = Number(answer.trim()) - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= mineSlots.length) {
      toast.error("Opção inválida.");
      return null;
    }
    return mineSlots[idx].id;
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

  const markPrayed = async () => {
    if (!selected || !user || marking) return;
    const chosenSlotId = askPrayedSlotId();
    if (!chosenSlotId) return;
    const chosenSlot = slots.find((s) => s.id === chosenSlotId) ?? selected;
    setMarking(true);
    try {
      const { error } = await supabase.from("prayer_logs").insert({
        user_id: user.id,
        slot_id: chosenSlotId,
        prayed_at: new Date().toISOString(),
      } as any);
      if (error) {
        if (error.code === "23505") {
          // Já marcado hoje — apenas atualiza o estado local
          setPrayedSlotIds((prev) => new Set(prev).add(chosenSlotId));
          return;
        }
        throw error;
      }
      setPrayedSlotIds((prev) => new Set(prev).add(chosenSlotId));
      window.dispatchEvent(new CustomEvent("prayer:logged"));
      const streakBefore = celebrationStreak;
      const [streakNow, weekNow, nameNow] = await Promise.all([
        fetchUserStreak(user.id).catch(() => 0),
        fetchUserPrayerWeek(user.id).catch(() => buildWeekFallback()),
        resolveDisplayName(),
      ]);
      const newlyUnlockedMilestone = STREAK_MILESTONES.find((m) => m.days === streakNow && streakNow > streakBefore);
      setCelebrationStreak(streakNow);
      setCelebrationWeek(weekNow);
      setDisplayName(nameNow);
      setUnlockedAchievement(newlyUnlockedMilestone ? getStreakAchievementByDays(newlyUnlockedMilestone.days) : null);
      setSelected(null);
      setCelebrationOpen(true);
      toast.success("Glória a Deus! Oração registrada.", {
        description: `Turno ${formatSlotTime(chosenSlot.startMinutes)} confirmado.`,
        icon: <Flame className="h-4 w-4 text-secondary" />,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Não foi possível registrar a oração.";
      toast.error(msg);
    } finally {
      setMarking(false);
    }
  };

  const cancelMyReservation = async () => {
    if (!selected || !user || canceling) return;
    setCanceling(true);
    try {
      await cancelReservation(selected.id, user.id);
      setMySlotIds((prev) => {
        const next = new Set(prev);
        next.delete(selected.id);
        return next;
      });
      toast.success("Reserva removida.", {
        description: "O turno está vago novamente.",
      });
      setSelected(null);
      load();
      window.dispatchEvent(new CustomEvent("reservation:changed"));
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível remover a reserva.");
    } finally {
      setCanceling(false);
    }
  };

  const handleSelect = useCallback((s: PrayerSlot) => setSelected(s), []);

  return (
    <div className="min-h-screen">
      <PrayerStreakCelebration
        open={celebrationOpen}
        onClose={() => setCelebrationOpen(false)}
        userName={displayName}
        streak={celebrationStreak}
        week={celebrationWeek}
        unlockedAchievement={unlockedAchievement}
      />
      <Header />
      <TorreHero gender={gender} />
      <AlvosOracao />
      <div className="container px-3 sm:px-6 pt-3">
        <AdminAnnouncementBanner />
      </div>
      <div className="container py-6 md:py-12 px-3 sm:px-6">
        <MobilizationAlertCard className="mb-4" />

        {loading && slots.length === 0 ? (
          <GradeSkeleton />
        ) : (
        <>
        {/* Convocação: turno órfão mais próximo */}
        <Link
          to="/biblia"
          className="md:hidden mb-4 flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-transparent border border-amber-500/30 px-4 py-3 shadow-sm active:scale-[0.99] transition"
        >
          <span className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-amber-500" />
            <span className="font-semibold">Bíblia completa</span>
          </span>
          <ChevronRight className="w-5 h-5 text-muted-foreground" />
        </Link>
        <PrayingNowMural className="mb-4" />
        <VerseRotator className="mb-6 max-w-3xl mx-auto" />
        <OrphanSlotCallout
          slots={slots}
          onCover={(s) => setSelected(s)}
          onSeeAll={() => document.getElementById("grade-slots")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="mb-8"
        />

        {/* Grade completa de turnos, agrupada por período do dia */}
        <section id="grade-slots" className="mb-16">
          <div className="flex items-end justify-between mb-6 flex-wrap gap-4">
            <div>
              <h2 className="font-serif text-3xl">Grade de turnos · 24h</h2>
              <p className="text-sm text-muted-foreground mt-1">
                O bloco em destaque é o horário atual.
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 text-[10px] sm:text-xs flex-wrap">
              <Legend color="bg-secondary" label="Agora" />
              <Legend color="bg-success" label="Coberto" />
              <Legend color="bg-flag-green" label="Orado hoje" />
              {user && <Legend color="bg-flag-green/40" label="Já orei aqui" />}
              <Legend color="bg-destructive/60" label="Vago" />
            </div>
          </div>

          <div className="space-y-4">
            {grouped.map((p) => {
              const Icon = p.icon;
              const hasNow = p.items.some((s) => s.index === nowIndex);
              const openByDefault = hasNow || !isMobile;
              return (
                <details
                  key={p.key}
                  open={openByDefault}
                  className="group rounded-xl border border-border/40 bg-card/40 overflow-hidden"
                >
                  <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden hover:bg-muted/30 transition">
                    <span className="flex items-center gap-3 min-w-0">
                      <span className={cn(
                        "h-9 w-9 rounded-lg flex items-center justify-center shrink-0",
                        hasNow ? "bg-gradient-gold text-secondary-foreground" : "bg-muted text-muted-foreground",
                      )}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-serif text-lg leading-tight truncate">
                          {p.label}
                          {hasNow && (
                            <span className="ml-2 text-[10px] uppercase tracking-[0.25em] text-secondary align-middle">
                              · agora
                            </span>
                          )}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">{p.hint}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                      <span className="hidden sm:inline">
                        {p.covered}/{p.items.length} cobertos
                      </span>
                      <span className="sm:hidden">{p.covered}/{p.items.length}</span>
                      <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
                    </span>
                  </summary>
                  <div className="px-2 pb-3 pt-1 sm:px-3">
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5 sm:gap-2">
                      {p.items.map((s) => {
                        const isNow = s.index === nowIndex;
                        const isMine = mySlotIds.has(s.id);
                        const isFlash = flashSlotIds.has(s.id);
                        const isPrayed = prayedSlotIds.has(s.id);
                        const history = prayedHistory.get(s.id);
                        return (
                          <SlotButton
                            key={s.index}
                            slot={s}
                            isNow={isNow}
                            isMine={isMine}
                            isFlash={isFlash}
                            isPrayed={isPrayed}
                            history={history}
                            onSelect={handleSelect}
                            currentRef={isNow ? currentRef : undefined}
                          />
                        );
                      })}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        </section>

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="glass rounded-xl p-6">
            <h3 className="font-serif text-2xl mb-4">Estado da Torre</h3>
            <Row label="Turnos cobertos" value={stats.covered} />
            <Row label="Turnos vagos" value={stats.empty} />
            <Row label="Cobertura" value={`${stats.pct}%`} />
            <div className="mt-4 h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-gold transition-all" style={{ width: `${stats.pct}%` }} />
            </div>
          </div>
          <div className="glass rounded-xl p-6">
            <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Legenda</p>
            <Legend color="bg-success" label="Coberto" />
            <Legend color="bg-secondary" label="Em andamento" />
            <Legend color="bg-destructive/60" label="Vago" />
          </div>
        </div>
        </>
        )}
      </div>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="glass border-secondary/30">
          {selected && (() => {
            const isSelectedMine = mySlotIds.has(selected.id);
            const isSelectedPrayed = prayedSlotIds.has(selected.id);
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="font-serif text-3xl">
                    {formatSlotTime(selected.startMinutes)}
                  </DialogTitle>
                  <DialogDescription>Turno de 15 minutos de intercessão</DialogDescription>
                </DialogHeader>

                {/* Marcar como orado — só aparece para o próprio turno reservado */}
                {isSelectedMine && (
                  <div className={cn(
                    "rounded-xl p-4 flex items-center gap-3",
                    isSelectedPrayed
                      ? "bg-flag-green/10 border border-flag-green/30"
                      : "bg-gradient-gold/10 border border-secondary/30",
                  )}>
                    {isSelectedPrayed ? (
                      <>
                        <Check className="h-5 w-5 text-flag-green shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-flag-green">Oração registrada hoje</p>
                          <p className="text-xs text-muted-foreground">Sua chama está acesa. Amém!</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Flame className="h-5 w-5 text-secondary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">Este é seu turno</p>
                          <p className="text-xs text-muted-foreground">Confirme sua oração de hoje.</p>
                        </div>
                        <Button
                          size="sm"
                          onClick={markPrayed}
                          disabled={marking}
                          className="bg-gradient-gold text-secondary-foreground shadow-glow shrink-0"
                        >
                          {marking ? "…" : "Já orei"}
                        </Button>
                      </>
                    )}
                  </div>
                )}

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
                    {!isSelectedMine && (
                      <Button onClick={reserve} variant="outline" className="w-full mt-4 glass border-secondary/30">
                        <Users className="mr-2 h-4 w-4" /> Orar junto neste turno
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <p className="verse text-muted-foreground mb-4">
                      "A seara é grande, mas os trabalhadores são poucos." — Lucas 10:2
                    </p>
                    <Button onClick={reserve} className="w-full bg-gradient-gold text-secondary-foreground shadow-glow">
                      Reservar este turno
                    </Button>
                  </div>
                )}

                {isSelectedMine && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={cancelMyReservation}
                    disabled={canceling}
                    className="w-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 mt-1"
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                    {canceling ? "Removendo…" : "Remover minha reserva"}
                  </Button>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ---------- Componentes auxiliares ----------

interface SlotButtonProps {
  slot: PrayerSlot;
  isNow: boolean;
  isMine: boolean;
  isFlash: boolean;
  isPrayed: boolean;
  history?: PrayedSlotHistoryEntry;
  onSelect: (s: PrayerSlot) => void;
  currentRef?: React.RefObject<HTMLButtonElement>;
}

const SlotButton = memo(function SlotButton({
  slot: s, isNow, isMine, isFlash, isPrayed, history, onSelect, currentRef,
}: SlotButtonProps) {
  const covered = s.intercessors.length > 0;
  const firstName = covered ? s.intercessors[0].name.trim().split(" ")[0] : "";
  const extra = s.intercessors.length - 1;
  const wasPrayedBefore = !!history && !isPrayed;
  const historyTitle = wasPrayedBefore
    ? `Você já orou neste turno ${history!.count} vez${history!.count === 1 ? "" : "es"} — última em ${new Date(history!.lastAt).toLocaleDateString("pt-BR")}`
    : undefined;

  // Determina comunidade dominante para coloração
  const allJeova = covered && s.intercessors.every((i) => i.churchId === CHURCH_JEOVA_ID);
  const someJeova = covered && s.intercessors.some((i) => i.churchId === CHURCH_JEOVA_ID);
  const isJeova = allJeova || (someJeova && !s.intercessors.some((i) => i.churchId && i.churchId !== CHURCH_JEOVA_ID));

  return (
    <button
      ref={currentRef}
      onClick={() => onSelect(s)}
      title={historyTitle}
      aria-label={`Turno ${formatSlotTime(s.startMinutes)}, ${isNow ? "agora" : covered ? `coberto por ${firstName}` : "vago"}${isMine ? ", seu turno" : ""}${isPrayed ? ", já orado hoje" : wasPrayedBefore ? ", você já orou aqui antes" : ""}`}
      className={cn(
        "relative rounded-lg p-1.5 sm:p-2 text-left border transition-all hover:scale-[1.03] hover:shadow-glow min-w-0 min-h-[64px] lg:min-h-[72px] overflow-hidden",
        isFlash
          ? "border-flag-green bg-flag-green ring-2 ring-flag-green text-flag-green-foreground shadow-[0_0_28px_hsl(var(--flag-green)/0.7)] animate-pulse-glow"
          : isNow
            ? "border-secondary bg-gradient-gold/20 ring-2 ring-secondary shadow-glow animate-pulse-glow"
            : covered && isJeova
              ? "border-sky-500/40 bg-sky-500/10 hover:border-sky-500/60"
              : covered
                ? "border-success/30 bg-success/10 hover:border-success/60"
                : "border-destructive/30 bg-destructive/5 hover:border-destructive/60",
        isPrayed && covered && !isFlash && !isNow && "border-flag-green bg-flag-green/15 ring-2 ring-flag-green/70 shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]",
      )}
    >
      {isMine && (
        <span className={cn(
          "absolute top-1 right-1 text-[8px] uppercase tracking-wider font-medium",
          isFlash || isNow ? "text-secondary" : "text-success",
        )}>
          meu
        </span>
      )}
      {isPrayed && !isFlash && (
        <span className="pointer-events-none absolute bottom-1 right-1">
          <Check className="h-3 w-3 text-flag-green" />
        </span>
      )}
      {wasPrayedBefore && !isFlash && (
        <span className="pointer-events-none absolute bottom-1 left-1 opacity-60">
          <Sparkle className="h-2.5 w-2.5 text-flag-green fill-flag-green" />
        </span>
      )}
      {isFlash && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center animate-scale-in">
          <Check className="h-7 w-7 text-flag-green-foreground drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" />
        </span>
      )}
      <p className={cn(
        "font-serif text-xs sm:text-sm leading-tight",
        isFlash ? "text-flag-green-foreground" : isNow ? "text-secondary" : covered && isPrayed ? "text-flag-green" : covered && isJeova ? "text-sky-400" : covered ? "text-foreground" : "text-muted-foreground",
      )}>
        {formatSlotTime(s.startMinutes)}
      </p>
      {covered ? (
        <p className={cn(
          "text-[10px] sm:text-[11px] font-medium mt-1 truncate",
          !isFlash && !isNow && !isPrayed && isJeova && "text-sky-400",
        )} title={s.intercessors.map((i) => i.name).join(", ")}>
          {isNow ? `Agora · ${firstName}` : firstName}
          {extra > 0 && <span className="opacity-60"> +{extra}</span>}
        </p>
      ) : (
        <p className="text-[10px] uppercase tracking-wider mt-1 opacity-70">
          {isNow ? "Agora" : "Vago"}
        </p>
      )}
    </button>
  );
});

const GradeSkeleton = () => (
  <div className="space-y-4" aria-hidden="true">
    {PERIODS.map((p) => (
      <div key={p.key} className="rounded-xl border border-border/40 bg-card/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-muted animate-pulse" />
            <div className="space-y-2">
              <div className="h-4 w-24 bg-muted rounded animate-pulse" />
              <div className="h-3 w-16 bg-muted/60 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-3 w-16 bg-muted/60 rounded animate-pulse" />
        </div>
        <div className="px-3 pb-3 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5 sm:gap-2">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="min-h-[64px] lg:min-h-[72px] rounded-lg bg-muted/40 animate-pulse" />
          ))}
        </div>
      </div>
    ))}
  </div>
);

const Row = ({ label, value }: { label: string; value: any }) => (
  <div className="flex justify-between items-baseline py-2 border-b border-border/40 last:border-0">
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="font-serif text-2xl text-gold">{value}</span>
  </div>
);
const Legend = ({ color, label }: { color: string; label: string }) => (
  <div className="flex items-center gap-2 py-1">
    <span className={`h-3 w-3 rounded-sm ${color}`} />
    <span className="text-sm">{label}</span>
  </div>
);

const TorreHero = ({ gender = "f" }: { gender?: "f" | "m" }) => {
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const suffix = gender === "m" ? "-m" : "";
  const poster = `/torre-hero${suffix}-poster.jpg`.replace("-poster", gender === "m" ? "-poster" : "-poster");
  const posterSrc = gender === "m" ? "/torre-hero-m-poster.jpg" : "/torre-hero-poster.jpg";
  const webm = gender === "m" ? "/torre-hero-m.webm" : "/torre-hero.webm";
  const mp4 = gender === "m" ? "/torre-hero-m.mp4" : "/torre-hero.mp4";
  return (
    <section className="relative w-full overflow-hidden h-[42vh] min-h-[300px] md:h-[70vh] md:min-h-[520px]">
      {!reduced ? (
        <video
          key={gender}
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster={posterSrc}
          aria-hidden="true"
        >
          <source src={webm} type="video/webm" />
          <source src={mp4} type="video/mp4" />
        </video>
      ) : (
        <img
          src={posterSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {/* Vinheta + degradê de baixo para integrar com a página */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 35%, hsl(var(--background) / 0.55) 100%)",
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background via-background/70 to-transparent" />

      <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
        <p className="text-[11px] md:text-xs uppercase tracking-[0.35em] text-secondary mb-4 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
          Vigília 24 horas
        </p>
        <h1 className="font-serif text-4xl md:text-7xl text-foreground drop-shadow-[0_4px_16px_rgba(0,0,0,0.7)]">
          A Torre de <span className="text-gold animate-gold-glow">Oração</span>
        </h1>
        <p className="mt-5 max-w-xl text-sm md:text-base text-foreground/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
          Toque em qualquer turno para conhecer o intercessor responsável ou reservar um horário vago.
        </p>
        <div className="mt-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.3em] text-secondary/80">
          <Flame className="h-3.5 w-3.5 animate-flicker" />
          A chama nunca se apaga
          <Flame className="h-3.5 w-3.5 animate-flicker" />
        </div>
      </div>
    </section>
  );
};

export default Torre;
