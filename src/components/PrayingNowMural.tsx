// Presence "Quem está orando agora" — não persiste, só usa Realtime Presence + Broadcast.
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ChevronDown, Flame, Heart, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { currentSlotIndex, formatSlotTime } from "@/lib/prayer-data";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Presence {
  user_id: string;
  name: string;
  avatar_url?: string | null;
  joined_at: number;
}

interface MuralComment {
  id: string;
  userId: string;
  name: string;
  avatar_url?: string | null;
  text: string;
  ts: number;
}

const OPT_IN_KEY = "praying-mural:opt-in";

const MAX_SESSION_MS = 17 * 60 * 1000;
const COMMENT_COOLDOWN_MS = 1000;
const commentSchema = z.string().trim().min(1).max(240);

const initials = (name: string) =>
  name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase() || "?";

const relTime = (ts: number) => {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return "agora";
  if (d < 3600) return `${Math.floor(d / 60)}min`;
  return `${Math.floor(d / 3600)}h`;
};

export const PrayingNowMural = ({ className }: { className?: string }) => {
  const { user } = useAuth();
  const [slotIdx, setSlotIdx] = useState(currentSlotIndex());
  const [presences, setPresences] = useState<Presence[]>([]);
  const [iAmIn, setIAmIn] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [profile, setProfile] = useState<{ name: string; avatar_url: string | null } | null>(null);

  // Estado efêmero do slot
  const [likeUserIds, setLikeUserIds] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<MuralComment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [broadcastReady, setBroadcastReady] = useState(false);
  const [, forceTick] = useState(0);
  const broadcastRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastSentRef = useRef(0);
  const commentsScrollRef = useRef<HTMLDivElement | null>(null);

  // Atualiza slot a cada 30s (mura sai/entra automaticamente)
  useEffect(() => {
    const t = setInterval(() => setSlotIdx(currentSlotIndex()), 30000);
    const tickT = setInterval(() => forceTick((n) => n + 1), 60000);
    return () => { clearInterval(t); clearInterval(tickT); };
  }, []);

  // Limpa estado efêmero ao virar slot
  useEffect(() => {
    setLikeUserIds(new Set());
    setComments([]);
  }, [slotIdx]);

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

  // Verifica se sou dono do slot atual
  useEffect(() => {
    let cancelled = false;
    if (!user) { setIsOwner(false); return; }
    (async () => {
      const { data: slot } = await supabase
        .from("prayer_slots").select("id").eq("slot_index", slotIdx).maybeSingle();
      if (cancelled) return;
      if (!slot?.id) { setIsOwner(false); return; }
      const { data: res } = await supabase
        .from("slot_reservations").select("id")
        .eq("slot_id", slot.id).eq("user_id", user.id).maybeSingle();
      if (cancelled) return;
      setIsOwner(!!res?.id);
    })();
    return () => { cancelled = true; };
  }, [user?.id, slotIdx]);

  // Subscribe ao canal de PRESENÇA do slot atual
  useEffect(() => {
    const channel = supabase.channel(`presence:slot:${slotIdx}`, {
      config: { presence: { key: user?.id ?? `anon-${Math.random().toString(36).slice(2, 10)}` } },
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Presence[]>;
      const flat = Object.values(state).flat();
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

  // Subscribe ao canal de BROADCAST (likes + comentários) do slot
  useEffect(() => {
    const channel = supabase.channel(`mural:slot:${slotIdx}`, {
      config: { broadcast: { self: true } },
    });
    channel.on("broadcast", { event: "like" }, ({ payload }) => {
      const uid = payload?.userId as string | undefined;
      if (!uid) return;
      setLikeUserIds((prev) => {
        if (prev.has(uid)) return prev;
        const next = new Set(prev);
        next.add(uid);
        return next;
      });
    });
    channel.on("broadcast", { event: "comment" }, ({ payload }) => {
      const c = payload as MuralComment | undefined;
      if (!c?.id || !c.text) return;
      setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c].slice(-100)));
      requestAnimationFrame(() => {
        const el = commentsScrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      });
    });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") setBroadcastReady(true);
    });
    broadcastRef.current = channel;
    return () => {
      setBroadcastReady(false);
      supabase.removeChannel(channel);
      broadcastRef.current = null;
    };
  }, [slotIdx]);

  const others = useMemo(() => presences.filter((p) => p.user_id !== user?.id), [presences, user?.id]);
  const total = presences.length;
  const likedByMe = !!user && likeUserIds.has(user.id);
  const likeCount = likeUserIds.size;

  const enter = () => {
    if (!user) {
      toast.info("Faça login para entrar no mural ao vivo.");
      return;
    }
    if (!isOwner) {
      toast.info("Este turno não é seu.", {
        description: "Reserve este horário na agenda para marcar presença.",
        action: {
          label: "Ver agenda",
          onClick: () => {
            const el = document.getElementById("agenda");
            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
            else window.location.href = "/torre#agenda";
          },
        },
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

  const toggleLike = async () => {
    if (!user) { toast.info("Faça login para enviar um amém."); return; }
    if (likedByMe) return; // sem unlike no efêmero
    if (!broadcastReady || !broadcastRef.current) {
      toast.info("Conectando ao mural… tente novamente em instantes.");
      return;
    }
    try {
      const res = await broadcastRef.current.send({
        type: "broadcast", event: "like", payload: { userId: user.id },
      });
      if (res !== "ok") {
        console.warn("[mural] like send result:", res);
        toast.error("Falha ao enviar, verifique sua conexão.");
      }
    } catch (e) {
      console.warn("[mural] like send error:", e);
      toast.error("Falha ao enviar, verifique sua conexão.");
    }
  };

  const sendComment = async () => {
    if (!user || !profile) { toast.info("Faça login para comentar."); return; }
    const parsed = commentSchema.safeParse(draft);
    if (!parsed.success) { toast.error("Comentário inválido (1–240 caracteres)."); return; }
    if (!broadcastReady || !broadcastRef.current) {
      toast.info("Conectando ao mural… tente novamente em instantes.");
      return;
    }
    const now = Date.now();
    if (now - lastSentRef.current < COMMENT_COOLDOWN_MS) {
      toast.info("Aguarde um instante antes de enviar outro.");
      return;
    }
    lastSentRef.current = now;
    const c: MuralComment = {
      id: `${user.id}-${now}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      name: profile.name,
      avatar_url: profile.avatar_url,
      text: parsed.data,
      ts: now,
    };
    const prevDraft = draft;
    setDraft("");
    setCommentsOpen(true);
    try {
      const res = await broadcastRef.current.send({
        type: "broadcast", event: "comment", payload: c,
      });
      if (res !== "ok") {
        console.warn("[mural] comment send result:", res);
        toast.error("Falha ao enviar, verifique sua conexão.");
        lastSentRef.current = 0;
        setDraft(prevDraft);
      }
    } catch (e) {
      console.warn("[mural] comment send error:", e);
      toast.error("Falha ao enviar, verifique sua conexão.");
      lastSentRef.current = 0;
      setDraft(prevDraft);
    }
  };

  // Auto-opt-in se já consentiu antes E for dono do slot atual
  useEffect(() => {
    try {
      if (localStorage.getItem(OPT_IN_KEY) === "1" && user && profile && isOwner) {
        setIAmIn(true);
      } else if (!isOwner && iAmIn) {
        setIAmIn(false);
        try { localStorage.removeItem(OPT_IN_KEY); } catch {}
      }
    } catch {}
  }, [user?.id, profile?.name, isOwner]);

  const time = formatSlotTime(slotIdx * 15);
  const visible = presences.slice(0, 8);
  const isEmpty = total === 0 && !iAmIn;

  const canEnter = !!user && isOwner;
  const ctaButton = !iAmIn ? (
    <Button
      size="sm"
      onClick={enter}
      title={!user ? "Faça login" : !isOwner ? "Este turno não é seu — reserve na agenda" : undefined}
      className={cn(
        "bg-flag-green text-background hover:bg-flag-green/90",
        canEnter
          ? "shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]"
          : "opacity-50 hover:bg-flag-green",
      )}
    >
      <Flame className="h-3.5 w-3.5 mr-1.5" /> Estou orando agora
    </Button>
  ) : (
    <Button size="sm" variant="ghost" onClick={leave} className="text-muted-foreground hover:text-foreground">
      <X className="h-3.5 w-3.5 mr-1.5" /> Sair do mural
    </Button>
  );

  return (
    <aside
      className={cn(
        "rounded-xl border bg-flag-green/8 px-4 py-3 md:px-5 md:py-4",
        isEmpty ? "border-flag-green/25 bg-flag-green/5" : "border-flag-green/40 shadow-[0_0_24px_hsl(var(--flag-green)/0.15)]",
        className,
      )}
      aria-label="Mural de quem está orando agora"
    >
      {isEmpty ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {user && !isOwner
              ? "Este turno é de outro intercessor. Reserve seu horário na agenda."
              : "Ninguém está marcando presença agora. Quer ser o primeiro?"}
          </p>
          <div className="sm:shrink-0">{ctaButton}</div>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-flag-green opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-flag-green" />
              </span>
              <p className="text-sm font-medium" aria-live="polite">
                <span className="text-flag-green">{total}</span>{" "}
                {total === 1 ? "intercessor orando agora" : "intercessores orando agora"}
                <span className="text-muted-foreground"> · {time}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                size="sm"
                variant="ghost"
                onClick={toggleLike}
                aria-pressed={likedByMe}
                disabled={!broadcastReady}
                className={cn(
                  "h-8 px-2 gap-1.5",
                  likedByMe ? "text-flag-green" : "text-muted-foreground hover:text-flag-green",
                  !broadcastReady && "opacity-60",
                )}
                title={broadcastReady ? "Dar um amém" : "Conectando…"}
              >
                <Heart className={cn("h-4 w-4", likedByMe && "fill-current")} />
                <span className="text-xs tabular-nums">{likeCount}</span>
              </Button>
              <div className="ml-auto sm:ml-0">{ctaButton}</div>
            </div>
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

          <button
            type="button"
            onClick={() => setCommentsOpen((v) => !v)}
            aria-expanded={commentsOpen}
            className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Conversas deste turno ({comments.length})
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", commentsOpen && "rotate-180")} />
          </button>

          {commentsOpen && (
            <div className="mt-2 space-y-2">
              <div
                ref={commentsScrollRef}
                className="max-h-60 overflow-y-auto space-y-2 pr-1"
              >
                {comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic px-1 py-2">
                    Seja o primeiro a compartilhar uma palavra neste turno.
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2">
                      <Avatar className="h-7 w-7 shrink-0 border border-flag-green/20">
                        <AvatarImage src={c.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-[10px]">
                          {initials(c.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="rounded-lg bg-background/60 border border-border/40 px-3 py-1.5 flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-medium truncate">
                            {c.name}{c.userId === user?.id ? " (você)" : ""}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0">{relTime(c.ts)}</span>
                        </div>
                        <p className="text-sm break-words whitespace-pre-wrap">{c.text}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {user ? (
                <form
                  onSubmit={(e) => { e.preventDefault(); sendComment(); }}
                  className="flex items-center gap-2"
                >
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.slice(0, 240))}
                    placeholder="Escreva uma palavra de fé…"
                    maxLength={240}
                    className="h-9 text-sm"
                    aria-label="Comentar no mural"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!draft.trim() || !broadcastReady}
                    className="h-9 bg-flag-green text-background hover:bg-flag-green/90"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-muted-foreground italic px-1">
                  Faça login para curtir e comentar.
                </p>
              )}
            </div>
          )}

          <p className="mt-2 text-[11px] uppercase tracking-wider text-flag-green/80 inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Estamos juntos sobre os muros
          </p>
        </>
      )}
    </aside>
  );
};
