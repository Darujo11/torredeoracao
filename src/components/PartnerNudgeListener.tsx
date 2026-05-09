// Listener global do parceiro de oração:
// - Convite recebido (toast)
// - Parceiro orou hoje (toast informativo)
// - Encorajamento por broadcast
// - Nudge passivo 1x/dia se parceiro orou e eu não
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Heart, Users } from "lucide-react";
import {
  acceptPartnership,
  endPartnership,
  fetchMyPartnerships,
  fetchPrayerDaysSet,
  todayKey,
  type Partnership,
} from "@/lib/partnerships";

const NUDGE_KEY = (uid: string) => `partner-nudge:${uid}:${todayKey()}`;

export const PartnerNudgeListener = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const mountedAt = useRef<number>(Date.now());
  const partnership = useRef<Partnership | null>(null);

  // Reload partnerships e dispara nudge passivo
  const refresh = async () => {
    if (!user) return;
    try {
      const list = await fetchMyPartnerships(user.id);
      const active = list.find((p) => p.status === "active") ?? null;
      partnership.current = active;
      if (!active) return;

      // Nudge passivo
      const key = NUDGE_KEY(user.id);
      let alreadyNudged = false;
      try { alreadyNudged = localStorage.getItem(key) === "1"; } catch {}
      if (alreadyNudged) return;
      const [mine, theirs] = await Promise.all([
        fetchPrayerDaysSet(user.id, 2),
        fetchPrayerDaysSet(active.partner.id, 2),
      ]);
      const td = new Date().toDateString();
      if (theirs.has(td) && !mine.has(td)) {
        try { localStorage.setItem(key, "1"); } catch {}
        toast(`${active.partner.name.split(" ")[0]} já orou hoje`, {
          description: "Caminham juntos. Que tal subir à Torre agora?",
          icon: <Users className="h-4 w-4 text-secondary" />,
          duration: 14000,
          action: { label: "Ir agora", onClick: () => navigate("/torre") },
        });
      }
    } catch (e) { console.warn("PartnerNudge:", e); }
  };

  useEffect(() => {
    if (!user) return;
    mountedAt.current = Date.now();
    refresh();
    /* eslint-disable-next-line */
  }, [user?.id]);

  // Convites e mudanças de parceria
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("partner-nudge-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "prayer_partnerships", filter: `partner_id=eq.${user.id}` },
        async (payload: any) => {
          const row = payload.new ?? {};
          if (row.status !== "pending") return;
          // busca nome do requester
          const { data } = await supabase.from("profiles").select("full_name, phone").eq("id", row.requester_id).maybeSingle();
          const d: any = data;
          const digits = (d?.phone ?? "").replace(/\D/g, "");
          const looksLikePhone = d?.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
          const name = !d?.full_name || looksLikePhone ? "Um(a) intercessor(a)" : d.full_name;
          toast(`${name} quer ser seu parceiro de oração`, {
            description: "Caminhem juntos na vigília.",
            icon: <Users className="h-4 w-4 text-secondary" />,
            duration: 20000,
            action: {
              label: "Aceitar",
              onClick: async () => {
                try { await acceptPartnership(row.id); toast.success("Parceria firmada!"); refresh(); }
                catch (e: any) { toast.error(e?.message ?? "Erro"); }
              },
            },
            cancel: {
              label: "Recusar",
              onClick: async () => { try { await endPartnership(row.id); } catch {} },
            },
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "prayer_partnerships" },
        (payload: any) => {
          const row = payload.new ?? {};
          if (row.status === "active" && row.requester_id === user.id) {
            toast.success("Seu convite foi aceito 🕊️");
          }
          refresh();
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  // Parceiro orou (toast informativo se eu ainda não orei hoje)
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("partner-prayer-watch")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "prayer_logs" },
        async (payload: any) => {
          const row = payload.new ?? {};
          const ts = row.prayed_at ? new Date(row.prayed_at).getTime() : Date.now();
          if (ts < mountedAt.current - 5000) return;
          const part = partnership.current;
          if (!part || row.user_id !== part.partner.id) return;
          toast(`${part.partner.name.split(" ")[0]} acabou de orar 🔥`, {
            description: "Vocês caminham juntos. Sua oração também é esperada hoje.",
            icon: <Heart className="h-4 w-4 text-secondary" />,
            duration: 10000,
            action: { label: "Ir à Torre", onClick: () => navigate("/torre") },
          });
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  // Broadcast "encorajar"
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`partner:${user.id}`)
      .on("broadcast", { event: "encourage" }, () => {
        const part = partnership.current;
        const name = part?.partner.name.split(" ")[0] ?? "Seu parceiro";
        toast(`${name} está orando por você`, {
          description: "Vamos juntos? A Torre te espera.",
          icon: <Heart className="h-4 w-4 text-secondary fill-secondary/30" />,
          duration: 12000,
          action: { label: "Subir à Torre", onClick: () => navigate("/torre") },
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  return null;
};
