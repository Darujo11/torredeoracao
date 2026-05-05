import { Header } from "@/components/Header";
import { PrayerClock } from "@/components/PrayerClock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { currentSlotIndex, fetchSlotsWithReservations, formatSlotTime, reserveSlot, type PrayerSlot } from "@/lib/prayer-data";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Users, Flame } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const Torre = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [slots, setSlots] = useState<PrayerSlot[]>([]);
  const [selected, setSelected] = useState<PrayerSlot | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowIndex, setNowIndex] = useState(currentSlotIndex());
  const mountedAt = useRef<number>(Date.now());
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const didScroll = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNowIndex(currentSlotIndex()), 30000);
    return () => clearInterval(t);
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
    try { setSlots(await fetchSlotsWithReservations()); }
    catch (e: any) {
      console.error(e);
      toast.error(e.message ?? "Erro ao carregar a Torre");
    }
    finally { setLoading(false); }
  };

  useEffect(() => { if (!authLoading) load(); }, [authLoading]);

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
          if (ts < mountedAt.current - 5000) return;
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
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const stats = useMemo(() => {
    const covered = slots.filter((s) => s.intercessors.length > 0).length;
    const total = slots.length || 96;
    return { covered, empty: total - covered, pct: Math.round((covered / total) * 100) };
  }, [slots]);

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
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível reservar.");
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-3">Vigília 24 horas</p>
          <h1 className="font-serif text-4xl md:text-5xl mb-4">A Torre de Oração</h1>
          <p className="text-muted-foreground">
            Toque em qualquer turno para conhecer o intercessor responsável ou reservar um horário vago.
          </p>
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground">Carregando a Torre…</p>
        ) : (
        <>
        <div className="grid lg:grid-cols-[1fr_320px] gap-12 items-start">
          <PrayerClock slots={slots} onSelect={setSelected} />

          <aside className="space-y-4">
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
          </aside>
        </div>

        <div className="mt-16">
          <h2 className="font-serif text-3xl mb-6">Turnos que aguardam um intercessor</h2>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {slots.filter((s) => s.intercessors.length === 0).slice(0, 12).map((s) => (
              <button
                key={s.index}
                onClick={() => setSelected(s)}
                className="glass rounded-lg p-4 text-left hover:border-secondary/50 hover:shadow-glow transition-all"
              >
                <p className="font-serif text-xl text-gold">{formatSlotTime(s.startMinutes)}</p>
                <p className="text-xs text-muted-foreground mt-1">Reserve este horário</p>
              </button>
            ))}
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

export default Torre;
