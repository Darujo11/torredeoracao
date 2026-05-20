import { Link, useLocation, useNavigate } from "react-router-dom";
import { Flame, Heart, Users, LayoutDashboard, Check, Loader2, Shield } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { userHasAnyReservation } from "@/lib/prayer-data";
import { getSlotDuration } from "@/lib/prayer-settings";
import { toast } from "sonner";

const leftTabs = [
  { to: "/torre", label: "Torre", icon: Flame },
  { to: "/pedidos", label: "Pedidos", icon: Heart },
];

export const MobileTabBar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const rightTabs = [
    { to: "/comunidade", label: "Comunidade", icon: Users },
    isAdmin
      ? { to: "/admin", label: "Admin", icon: Shield }
      : { to: "/dashboard", label: "Painel", icon: LayoutDashboard },
  ];
  const [prayedToday, setPrayedToday] = useState(false);
  const [hasReservation, setHasReservation] = useState<boolean | null>(null);
  const [marking, setMarking] = useState(false);
  const [pulse, setPulse] = useState(false);

  const checkToday = useCallback(async () => {
    if (!user) { setPrayedToday(false); setHasReservation(null); return; }
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [{ count }, hasRes] = await Promise.all([
      supabase
        .from("prayer_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("prayed_at", startOfDay.toISOString()),
      userHasAnyReservation(user.id).catch(() => false),
    ]);
    setPrayedToday((count ?? 0) > 0);
    setHasReservation(hasRes);
  }, [user]);

  useEffect(() => { checkToday(); }, [checkToday, pathname]);

  useEffect(() => {
    const onLogged = () => checkToday();
    window.addEventListener("prayer:logged", onLogged);
    window.addEventListener("reservation:changed", onLogged);
    return () => {
      window.removeEventListener("prayer:logged", onLogged);
      window.removeEventListener("reservation:changed", onLogged);
    };
  }, [checkToday]);

  const handleQuickPray = async () => {
    if (!user) { navigate("/login"); return; }
    if (prayedToday) {
      toast("Você já orou hoje 🔥", { description: "Volte amanhã para manter sua sequência." });
      return;
    }
    // Sempre re-checa no servidor para evitar cache desatualizado após reservar
    const allowed = await userHasAnyReservation(user.id).catch(() => false);
    setHasReservation(allowed);
    if (!allowed) {
      toast.info("Reserve um turno antes de marcar sua oração", {
        description: "Escolha pelo menos 1 horário na agenda da Torre.",
        action: { label: "Ir à agenda", onClick: () => navigate("/torre#agenda") },
      });
      return;
    }
    setMarking(true);
    try {
      // Resolve o slot do horário atual (janela de 15 min) — slot_id é NOT NULL no schema
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const dur = getSlotDuration();
      const startMin = Math.floor(nowMin / dur) * dur;
      let slotId: string | null = null;
      const { data: slotRow } = await supabase
        .from("prayer_slots")
        .select("id")
        .eq("start_minutes", startMin)
        .maybeSingle();
      slotId = slotRow?.id ?? null;
      if (!slotId) {
        // fallback: pega qualquer slot existente
        const { data: any1 } = await supabase.from("prayer_slots").select("id").limit(1).maybeSingle();
        slotId = any1?.id ?? null;
      }
      if (!slotId) throw new Error("Nenhum turno disponível para registrar a oração.");

      const { data, error } = await supabase.from("prayer_logs").insert({
        user_id: user.id,
        slot_id: slotId,
        prayed_at: now.toISOString(),
      } as any).select("id").single();
      if (error) {
        if (error.code === "23505") { setPrayedToday(true); window.dispatchEvent(new CustomEvent("prayer:logged")); return; }
        throw error;
      }
      setPrayedToday(true);
      setPulse(true);
      setTimeout(() => setPulse(false), 1400);
      window.dispatchEvent(new CustomEvent("prayer:logged"));
      toast.success("Oração registrada — Deus ouviu sua vigília 🔥", {
        action: data?.id ? {
          label: "Desfazer",
          onClick: async () => {
            await supabase.from("prayer_logs").delete().eq("id", data.id);
            setPrayedToday(false);
            window.dispatchEvent(new CustomEvent("prayer:logged"));
            toast("Marcação desfeita");
          },
        } : undefined,
        duration: 8000,
      });
    } catch (err: any) {
      toast.error(err.message ?? "Não foi possível registrar a oração");
    } finally {
      setMarking(false);
    }
  };

  if (pathname.startsWith("/login")) return null;

  const renderTab = ({ to, label, icon: Icon }: typeof leftTabs[number]) => {
    const active = pathname === to || (to === "/torre" && pathname === "/");
    return (
      <li key={to}>
        <Link
          to={to}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-2.5 min-h-[56px] text-[10px] uppercase tracking-wider transition-colors relative",
            active ? "text-secondary" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_6px_hsl(var(--secondary)/0.6)]")} />
          <span>{label}</span>
          {active && <span className="absolute top-1 h-1 w-1 rounded-full bg-secondary" />}
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 glass border-t border-border/40 safe-bottom"
    >
      <ul className="grid grid-cols-5 relative">
        {leftTabs.map(renderTab)}

        {/* FAB central */}
        <li className="relative">
          <button
            type="button"
            onClick={handleQuickPray}
            disabled={marking}
            aria-label={prayedToday ? "Você já orou hoje" : "Marcar como orado agora"}
            className={cn(
              "absolute left-1/2 -translate-x-1/2 -top-6 h-14 w-14 rounded-full flex items-center justify-center",
              "ring-4 ring-background transition-all focus-visible:outline-none focus-visible:ring-secondary",
              prayedToday
                ? "bg-flag-green/20 border border-flag-green text-flag-green shadow-[0_0_24px_hsl(var(--flag-green)/0.5)]"
                : "bg-gradient-gold text-secondary-foreground shadow-glow",
              pulse && "animate-scale-in",
              marking && "opacity-80"
            )}
          >
            {marking ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : prayedToday ? (
              <Check className={cn("h-6 w-6", pulse && "animate-pulse")} />
            ) : (
              <Flame className="h-6 w-6" />
            )}
          </button>
          <span className="block pt-9 text-center text-[10px] uppercase tracking-wider text-muted-foreground">
            {prayedToday ? "Orado" : "Orar"}
          </span>
        </li>

        {rightTabs.map(renderTab)}
      </ul>
    </nav>
  );
};
