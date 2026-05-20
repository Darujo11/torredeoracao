import { Header } from "@/components/Header";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { currentSlotIndex, fetchPrayedSlotIdsToday, fetchPrayedSlotIdsHistory, fetchSlotsWithReservations, formatSlotTime, reserveSlot, type PrayedSlotHistoryEntry, type PrayerSlot } from "@/lib/prayer-data";
import { useSlotDuration } from "@/lib/prayer-settings";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Users, Flame, Check, Sparkle, BookOpen, ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { detectGender } from "@/lib/gender";
import { OrphanSlotCallout } from "@/components/OrphanSlotCallout";
import { PrayingNowMural } from "@/components/PrayingNowMural";
import { VerseRotator } from "@/components/VerseRotator";
import { AdminAnnouncementBanner } from "@/components/AdminAnnouncementBanner";
import { MobilizationAlertCard } from "@/components/MobilizationAlertCard";

const Torre = () => {
  const duration = useSlotDuration();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [slots, setSlots] = useState<PrayerSlot[]>([]);
  const [selected, setSelected] = useState<PrayerSlot | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowIndex, setNowIndex] = useState(currentSlotIndex());
  const [gender, setGender] = useState<"f" | "m">("f");
  const mountedAt = useRef<number>(Date.now());
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const didScroll = useRef(false);
  const [mySlotIds, setMySlotIds] = useState<Set<string>>(new Set());
  const [flashSlotIds, setFlashSlotIds] = useState<Set<string>>(new Set());
  const [prayedSlotIds, setPrayedSlotIds] = useState<Set<string>>(new Set());
  const [prayedHistory, setPrayedHistory] = useState<Map<string, PrayedSlotHistoryEntry>>(new Map());
  const flashTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const flashSlot = (slotId: string) => {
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
  };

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
  }, []);

  const cancelFlash = (slotId: string) => {
    if (!slotId) return;
    const t = flashTimers.current.get(slotId);
    if (t) { clearTimeout(t); flashTimers.current.delete(slotId); }
    setFlashSlotIds((prev) => {
      if (!prev.has(slotId)) return prev;
      const next = new Set(prev);
      next.delete(slotId);
      return next;
    });
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const slotId = (e as CustomEvent).detail?.slotId;
      if (slotId) cancelFlash(slotId);
    };
    window.addEventListener("prayer:flash-cancel", handler);
    return () => window.removeEventListener("prayer:flash-cancel", handler);
  }, []);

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
        try { setPrayedSlotIds(await fetchPrayedSlotIdsToday()); } catch {}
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

  const load = async () => {
    try {
      const [slotsData, prayed] = await Promise.all([
        fetchSlotsWithReservations(),
        fetchPrayedSlotIdsToday(),
      ]);
      setSlots(slotsData);
      setPrayedSlotIds(prayed);
      if (user) {
        const [{ data: mine }, history] = await Promise.all([
          supabase.from("slot_reservations").select("slot_id").eq("user_id", user.id),
          fetchPrayedSlotIdsHistory(user.id, 90).catch(() => new Map()),
        ]);
        setMySlotIds(new Set((mine ?? []).map((r: any) => r.slot_id).filter(Boolean)));
        setPrayedHistory(history);
      } else {
        setMySlotIds(new Set());
        setPrayedHistory(new Map());
      }
    }
    catch (e: any) {
      console.error(e);
      toast.error(e.message ?? "Erro ao carregar a Torre");
    }
    finally { setLoading(false); }
  };

  useEffect(() => { if (!authLoading) load(); }, [authLoading, duration]);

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
      return () => { clearTimeout(t); t = setTimeout(load, 250); };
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

          if (row.slot_id) flashSlot(row.slot_id);

          if (user && row.user_id === user.id) return;

          let name = "Um irmão";
          if (row.user_id) {
            const { data: p } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", row.user_id)
              .maybeSingle();
            if (p?.full_name) name = p.full_name;
          }
          toast(`${name} acabou de orar`, {
            description: "Glória a Deus! A intercessão continua.",
            icon: <Flame className="h-4 w-4 text-secondary" />,
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "prayer_logs" },
        async () => {
          // Recarrega o conjunto do dia para refletir desfazer (DELETE não traz a linha completa via RLS)
          try { setPrayedSlotIds(await fetchPrayedSlotIdsToday()); } catch {}
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const stats = useMemo(() => {
    const covered = slots.filter((s) => s.intercessors.length > 0).length;
    const total = slots.length || (1440 / duration);
    return { covered, empty: total - covered, pct: Math.round((covered / total) * 100) };
  }, [slots, duration]);

  const reserve = async () => {
    if (!selected) return;
    if (!user) { toast.info("Faça login para reservar um turno."); navigate("/login"); return; }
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

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container px-3 sm:px-6 pt-3">
        <AdminAnnouncementBanner />
      </div>
      <TorreHero gender={gender} />
      <div className="container py-6 md:py-12 px-3 sm:px-6">
        <MobilizationAlertCard className="mb-4" />

        {loading ? (
          <p className="text-center text-muted-foreground">Carregando a Torre…</p>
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

        {/* Grade completa de turnos com slot atual em destaque */}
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
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-1.5 sm:gap-2">
            {slots.map((s) => {
              const isNow = s.index === nowIndex;
              const covered = s.intercessors.length > 0;
              const firstName = covered ? s.intercessors[0].name.trim().split(" ")[0] : "";
              const extra = s.intercessors.length - 1;
              const isMine = mySlotIds.has(s.id);
              const isFlash = flashSlotIds.has(s.id);
              const isPrayed = prayedSlotIds.has(s.id);
              const history = prayedHistory.get(s.id);
              const wasPrayedBefore = !!history && !isPrayed;
              const historyTitle = wasPrayedBefore
                ? `Você já orou neste turno ${history!.count} vez${history!.count === 1 ? "" : "es"} — última em ${new Date(history!.lastAt).toLocaleDateString("pt-BR")}`
                : undefined;
              return (
                <button
                  key={s.index}
                  ref={isNow ? currentRef : undefined}
                  onClick={() => setSelected(s)}
                  title={historyTitle}
                  aria-label={`Turno ${formatSlotTime(s.startMinutes)}, ${isNow ? "agora" : covered ? `coberto por ${firstName}` : "vago"}${isMine ? ", seu turno" : ""}${isPrayed ? ", já orado hoje" : wasPrayedBefore ? ", você já orou aqui antes" : ""}`}
                  className={cn(
                    "relative rounded-lg p-1.5 sm:p-2 text-left border transition-all hover:scale-[1.03] hover:shadow-glow min-w-0 min-h-[56px] overflow-hidden",
                    isFlash
                      ? "border-flag-green bg-flag-green ring-2 ring-flag-green text-flag-green-foreground shadow-[0_0_28px_hsl(var(--flag-green)/0.7)] animate-pulse-glow"
                      : isNow
                        ? "border-secondary bg-gradient-gold/20 ring-2 ring-secondary shadow-glow animate-pulse-glow"
                        : covered
                          ? "border-success/30 bg-success/10 hover:border-success/60"
                          : "border-destructive/30 bg-destructive/5 hover:border-destructive/60",
                    isPrayed && !isFlash && !isNow && "border-flag-green bg-flag-green/15 ring-2 ring-flag-green/70 shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]",
                    isMine && !isPrayed && !isFlash && !isNow && "border-flag-green/60 bg-flag-green/5 ring-1 ring-flag-green/40",
                  )}
                >
                  {isMine && (
                    <span className={cn(
                      "absolute top-1 right-1 text-[8px] uppercase tracking-wider font-medium",
                      isFlash || isNow ? "text-secondary" : "text-flag-green",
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
                    isFlash ? "text-flag-green-foreground" : isNow ? "text-secondary" : (isPrayed || isMine) ? "text-flag-green" : covered ? "text-foreground" : "text-muted-foreground",
                  )}>
                    {formatSlotTime(s.startMinutes)}
                  </p>
                  {covered ? (
                    <p className="text-[10px] sm:text-[11px] font-medium mt-1 truncate" title={s.intercessors.map((i) => i.name).join(", ")}>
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
                  <Button onClick={reserve} variant="outline" className="w-full mt-4 glass border-secondary/30">
                    <Users className="mr-2 h-4 w-4" /> Orar junto neste turno
                  </Button>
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
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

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
