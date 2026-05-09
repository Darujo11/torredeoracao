// Presence "Quem está orando agora" — não persiste, só usa Realtime Presence.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Flame, Sparkles, X } from "lucide-react";
import { currentSlotIndex, formatSlotTime } from "@/lib/prayer-data";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Presence {
  user_id: string;
  name: string;
  avatar_url?: string | null;
  joined_at: number;
}

const OPT_IN_KEY = "praying-mural:opt-in";
const ASKED_KEY = "praying-mural:asked";
const MAX_SESSION_MS = 17 * 60 * 1000;

const initials = (name: string) =>
  name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase() || "?";

export const PrayingNowMural = ({ className }: { className?: string }) => {
  const { user } = useAuth();
  const [slotIdx, setSlotIdx] = useState(currentSlotIndex());
  const [presences, setPresences] = useState<Presence[]>([]);
  const [iAmIn, setIAmIn] = useState(false);
  const [profile, setProfile] = useState<{ name: string; avatar_url: string | null } | null>(null);

  // Atualiza slot a cada 30s (mura sai/entra automaticamente)
  useEffect(() => {
    const t = setInterval(() => setSlotIdx(currentSlotIndex()), 30000);
    return () => clearInterval(t);
  }, []);

  // Carrega meu perfil (uma vez)
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, avatar_url, phone").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        const d: any = data;
        if (!d) return setProfile({ name: "Intercessor(a)", avatar_url: null });
        const digits = (d.phone ?? "").replace(/\D/g, "");
        const looksLikePhone = d.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
        setProfile({
          name: !d.full_name || looksLikePhone ? "Intercessor(a)" : d.full_name,
          avatar_url: d.avatar_url ?? null,
        });
      });
  }, [user?.id]);

  // Subscribe ao canal do slot atual (sempre ouve, opcionalmente publica)
  useEffect(() => {
    const channel = supabase.channel(`presence:slot:${slotIdx}`, {
      config: { presence: { key: user?.id ?? `anon-${Math.random().toString(36).slice(2, 10)}` } },
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Presence[]>;
      const flat = Object.values(state).flat();
      // dedupe por user_id (caso múltiplas abas)
      const byId = new Map<string, Presence>();
      flat.forEach((p) => { if (p?.user_id) byId.set(p.user_id, p); });
      setPresences(Array.from(byId.values()).sort((a, b) => a.joined_at - b.joined_at));
    });

    let trackTimer: ReturnType<typeof setTimeout> | null = null;
    channel.subscribe(async (status) => {
      if (status !== "SUBSCRIBED") return;
      if (iAmIn && user && profile) {
        await channel.track({
          user_id: user.id,
          name: profile.name,
          avatar_url: profile.avatar_url,
          joined_at: Date.now(),
        } as Presence);
        // sai automaticamente após 17min de segurança
        trackTimer = setTimeout(() => {
          setIAmIn(false);
          try { localStorage.removeItem(OPT_IN_KEY); } catch {}
        }, MAX_SESSION_MS);
      }
    });

    return () => {
      if (trackTimer) clearTimeout(trackTimer);
      supabase.removeChannel(channel);
    };
  }, [slotIdx, iAmIn, user?.id, profile?.name]);

  const others = useMemo(() => presences.filter((p) => p.user_id !== user?.id), [presences, user?.id]);
  const total = presences.length;

  const enter = () => {
    if (!user) {
      toast.info("Faça login para entrar no mural ao vivo.");
      return;
    }
    const asked = (() => { try { return localStorage.getItem(ASKED_KEY); } catch { return null; } })();
    if (!asked) {
      try { localStorage.setItem(ASKED_KEY, "1"); } catch {}
      toast("Aparecer no mural ao vivo?", {
        description: "Outros intercessores verão seu nome e avatar enquanto você ora.",
        action: {
          label: "Sim, entrar",
          onClick: () => {
            try { localStorage.setItem(OPT_IN_KEY, "1"); } catch {}
            setIAmIn(true);
          },
        },
        duration: 12000,
      });
      return;
    }
    try { localStorage.setItem(OPT_IN_KEY, "1"); } catch {}
    setIAmIn(true);
  };

  const leave = () => {
    try { localStorage.removeItem(OPT_IN_KEY); } catch {}
    setIAmIn(false);
  };

  // Auto-opt-in se já consentiu antes
  useEffect(() => {
    try {
      if (localStorage.getItem(OPT_IN_KEY) === "1" && user && profile) setIAmIn(true);
    } catch {}
  }, [user?.id, profile?.name]);

  if (total === 0 && !iAmIn) {
    // Mostra só o convite discreto pra entrar (não cria pressão negativa)
    return (
      <div className={cn("rounded-xl border border-flag-green/25 bg-flag-green/5 px-4 py-3 flex items-center justify-between gap-3", className)}>
        <p className="text-sm text-muted-foreground">
          Ninguém está marcando presença agora. Quer ser o primeiro?
        </p>
        <Button size="sm" variant="outline" className="glass border-flag-green/40 text-flag-green hover:text-flag-green" onClick={enter}>
          <Flame className="h-3.5 w-3.5 mr-1.5" /> Estou orando agora
        </Button>
      </div>
    );
  }

  const time = formatSlotTime(slotIdx * 15);
  const visible = presences.slice(0, 8);

  return (
    <aside
      className={cn(
        "rounded-xl border border-flag-green/40 bg-flag-green/8 px-4 py-3 md:px-5 md:py-4",
        "shadow-[0_0_24px_hsl(var(--flag-green)/0.15)]",
        className,
      )}
      aria-label="Mural de quem está orando agora"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-flag-green opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-flag-green" />
          </span>
          <p className="text-sm font-medium">
            <span className="text-flag-green">{total}</span>{" "}
            {total === 1 ? "intercessor orando agora" : "intercessores orando agora"}
            <span className="text-muted-foreground"> · {time}</span>
          </p>
        </div>
        {iAmIn ? (
          <Button size="sm" variant="ghost" onClick={leave} className="text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5 mr-1.5" /> Sair do mural
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="glass border-flag-green/40 text-flag-green hover:text-flag-green" onClick={enter}>
            <Flame className="h-3.5 w-3.5 mr-1.5" /> Entrar
          </Button>
        )}
      </div>

      {total > 0 && (
        <div className="mt-3 flex items-center gap-1">
          <TooltipProvider delayDuration={150}>
            <div className="flex">
              {visible.map((p) => (
                <Tooltip key={p.user_id}>
                  <TooltipTrigger asChild>
                    <Avatar className="h-9 w-9 -ml-2 first:ml-0 ring-2 ring-background border border-flag-green/30">
                      <AvatarImage src={p.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-xs">
                        {initials(p.name)}
                      </AvatarFallback>
                    </Avatar>
                  </TooltipTrigger>
                  <TooltipContent>{p.name}{p.user_id === user?.id ? " (você)" : ""}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </TooltipProvider>
          {total > visible.length && (
            <span className="ml-2 text-xs text-muted-foreground">+{total - visible.length}</span>
          )}
        </div>
      )}

      <p className="mt-2 text-[11px] uppercase tracking-wider text-flag-green/80 inline-flex items-center gap-1.5">
        <Sparkles className="h-3 w-3" /> Estamos juntos sobre os muros
      </p>
    </aside>
  );
};
