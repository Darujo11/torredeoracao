// Mural ao vivo: presença efêmera (Realtime Presence) + comentários/curtidas persistidos por 24h.
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ChevronDown, Flame, Heart, MessageCircle, Send, Sparkles, Trash2, X } from "lucide-react";
import { currentSlotIndex, formatSlotTime } from "@/lib/prayer-data";
import { getSlotDuration, useSlotDuration } from "@/lib/prayer-settings";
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
  ts: number; // ms epoch
}

interface MuralLike {
  userId: string;
  ts: number;
}

const OPT_IN_KEY = "praying-mural:opt-in";
const MAX_SESSION_MS = 17 * 60 * 1000;
const COMMENT_COOLDOWN_MS = 1000;
const RETENTION_MS = 24 * 60 * 60 * 1000;
const commentSchema = z.string().trim().min(1).max(240);

const initials = (name: string) =>
  name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase() || "?";

const relTime = (ts: number) => {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return "agora";
  if (d < 3600) return `${Math.floor(d / 60)}min`;
  if (d < 86400) return `${Math.floor(d / 3600)}h`;
  return `${Math.floor(d / 86400)}d`;
};

const within24h = (ts: number) => Date.now() - ts < RETENTION_MS;

export const PrayingNowMural = ({ className }: { className?: string }) => {
  useSlotDuration();
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const [slotIdx, setSlotIdx] = useState(currentSlotIndex());
  const [presences, setPresences] = useState<Presence[]>([]);
  const [iAmIn, setIAmIn] = useState(false);
  const [profile, setProfile] = useState<{ name: string; avatar_url: string | null } | null>(null);

  const [likes, setLikes] = useState<MuralLike[]>([]);
  const [comments, setComments] = useState<MuralComment[]>([]);
  // messageId → userIds que curtiram
  const [messageLikes, setMessageLikes] = useState<Map<string, string[]>>(new Map());
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [, forceTick] = useState(0);
  const lastSentRef = useRef(0);
  const commentsScrollRef = useRef<HTMLDivElement | null>(null);

  // Atualiza slot a cada 30s + força re-render minutário (timestamps relativos)
  useEffect(() => {
    const t = setInterval(() => setSlotIdx(currentSlotIndex()), 30000);
    const tickT = setInterval(() => forceTick((n) => n + 1), 60000);
    return () => { clearInterval(t); clearInterval(tickT); };
  }, []);

  // Filtro de retenção: a cada minuto remove itens > 24h
  useEffect(() => {
    const t = setInterval(() => {
      setLikes((prev) => prev.filter((l) => within24h(l.ts)));
      setComments((prev) => prev.filter((c) => within24h(c.ts)));
    }, 60000);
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

  // Carrega comentários e curtidas das últimas 24h + subscribe a INSERTs
  useEffect(() => {
    const since = new Date(Date.now() - RETENTION_MS).toISOString();
    let cancelled = false;

    (async () => {
      const [{ data: msgs }, { data: lks }] = await Promise.all([
        supabase
          .from("mural_messages" as any)
          .select("id, user_id, name, avatar_url, text, created_at")
          .gte("created_at", since)
          .order("created_at", { ascending: true })
          .limit(200),
        supabase
          .from("mural_likes" as any)
          .select("user_id, created_at")
          .gte("created_at", since)
          .limit(500),
      ]);
      if (cancelled) return;
      const loadedMsgs = (msgs ?? []).map((r: any) => ({
        id: r.id, userId: r.user_id, name: r.name,
        avatar_url: r.avatar_url, text: r.text,
        ts: new Date(r.created_at).getTime(),
      }));
      setComments(loadedMsgs);
      setLikes((lks ?? []).map((r: any) => ({ userId: r.user_id, ts: new Date(r.created_at).getTime() })));

      // Carrega curtidas por mensagem
      const msgIds = loadedMsgs.map((m) => m.id);
      if (msgIds.length > 0) {
        const { data: mlks } = await supabase
          .from("mural_message_likes" as any)
          .select("message_id, user_id")
          .in("message_id", msgIds);
        const map = new Map<string, string[]>();
        for (const r of (mlks ?? []) as any[]) {
          if (!map.has(r.message_id)) map.set(r.message_id, []);
          map.get(r.message_id)!.push(r.user_id);
        }
        if (!cancelled) setMessageLikes(map);
      }
    })();

    const channel = supabase
      .channel("mural:db")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_messages" },
        ({ new: row }: any) => {
          const ts = row.created_at ? new Date(row.created_at).getTime() : Date.now();
          if (!within24h(ts)) return;
          setComments((prev) => {
            if (prev.some((c) => c.id === row.id)) return prev;
            return [...prev, {
              id: row.id, userId: row.user_id, name: row.name,
              avatar_url: row.avatar_url, text: row.text, ts,
            }];
          });
          requestAnimationFrame(() => {
            const el = commentsScrollRef.current;
            if (el) el.scrollTop = el.scrollHeight;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_likes" },
        ({ new: row }: any) => {
          const ts = row.created_at ? new Date(row.created_at).getTime() : Date.now();
          if (!within24h(ts)) return;
          setLikes((prev) => [...prev, { userId: row.user_id, ts }]);
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_message_likes" },
        ({ new: row }: any) => {
          setMessageLikes((prev) => {
            const next = new Map(prev);
            const users = next.get(row.message_id) ?? [];
            if (users.includes(row.user_id)) return prev;
            next.set(row.message_id, [...users, row.user_id]);
            return next;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "mural_message_likes" },
        ({ old: row }: any) => {
          setMessageLikes((prev) => {
            const next = new Map(prev);
            next.set(row.message_id, (next.get(row.message_id) ?? []).filter((u) => u !== row.user_id));
            return next;
          });
        },
      )
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, []);

  const total = presences.length;
  const likeCount = likes.length;
  const todayKey = new Date().toISOString().slice(0, 10);
  const likedByMe = !!user && likes.some((l) =>
    l.userId === user.id && new Date(l.ts).toISOString().slice(0, 10) === todayKey,
  );

  const enter = () => {
    if (!user) {
      toast.info("Faça login para entrar no mural ao vivo.");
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
    if (likedByMe) return;
    const { error } = await supabase
      .from("mural_likes" as any)
      .insert({ slot_index: slotIdx, user_id: user.id } as any);
    if (error) {
      const msg = `${error.message}`.toLowerCase();
      if (msg.includes("duplicate") || msg.includes("unique")) return; // já curtiu hoje
      console.warn("[mural] like error:", error);
      toast.error("Falha ao curtir.");
    }
  };

  const sendComment = async () => {
    if (!user || !profile) { toast.info("Faça login para comentar."); return; }
    const parsed = commentSchema.safeParse(draft);
    if (!parsed.success) { toast.error("Comentário inválido (1–240 caracteres)."); return; }
    const now = Date.now();
    if (now - lastSentRef.current < COMMENT_COOLDOWN_MS) {
      toast.info("Aguarde um instante antes de enviar outro.");
      return;
    }
    lastSentRef.current = now;
    setSending(true);
    const prevDraft = draft;
    setDraft("");
    setCommentsOpen(true);
    const { error } = await supabase.from("mural_messages" as any).insert({
      slot_index: slotIdx,
      user_id: user.id,
      name: profile.name,
      avatar_url: profile.avatar_url,
      text: parsed.data,
    } as any);
    setSending(false);
    if (error) {
      console.warn("[mural] comment error:", error);
      toast.error("Falha ao enviar, tente novamente.");
      lastSentRef.current = 0;
      setDraft(prevDraft);
    }
  };

  const toggleMessageLike = async (messageId: string) => {
    if (!user) { toast.info("Faça login para curtir."); return; }
    const users = messageLikes.get(messageId) ?? [];
    const liked = users.includes(user.id);
    if (liked) {
      await supabase.from("mural_message_likes" as any).delete()
        .eq("message_id", messageId).eq("user_id", user.id);
    } else {
      const { error } = await supabase.from("mural_message_likes" as any)
        .insert({ message_id: messageId, user_id: user.id } as any);
      if (error && !`${error.message}`.toLowerCase().includes("unique")) {
        toast.error("Falha ao curtir.");
      }
    }
  };

  const adminDeleteComment = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm("Apagar esta mensagem do mural?")) return;
    const prev = comments;
    setComments((cur) => cur.filter((x) => x.id !== id));
    const { error } = await supabase.from("mural_messages" as any).delete().eq("id", id);
    if (error) {
      console.warn("[mural] admin delete error:", error);
      toast.error("Falha ao apagar.");
      setComments(prev);
    }
  };

  // Auto-opt-in se já consentiu antes
  useEffect(() => {
    try {
      if (localStorage.getItem(OPT_IN_KEY) === "1" && user && profile) setIAmIn(true);
    } catch {}
  }, [user?.id, profile?.name]);

  const time = formatSlotTime(slotIdx * getSlotDuration());
  const visible = presences.slice(0, 8);

  const ctaButton = !iAmIn ? (
    <Button
      size="sm"
      onClick={enter}
      className={cn(
        "bg-flag-green text-background hover:bg-flag-green/90",
        "shadow-[0_0_18px_hsl(var(--flag-green)/0.45)]",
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
        "rounded-xl border border-flag-green/40 bg-flag-green/8 px-4 py-3 md:px-5 md:py-4 shadow-[0_0_24px_hsl(var(--flag-green)/0.15)]",
        className,
      )}
      aria-label="Mural de quem está orando agora"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className={cn("relative flex h-2.5 w-2.5 shrink-0", total === 0 && "opacity-40")}>
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-flag-green opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-flag-green" />
          </span>
          <p className="text-sm font-medium" aria-live="polite">
            {total === 0 ? (
              <span className="text-muted-foreground">Ninguém marcando presença agora</span>
            ) : (
              <>
                <span className="text-flag-green">{total}</span>{" "}
                {total === 1 ? "intercessor orando agora" : "intercessores orando agora"}
              </>
            )}
            <span className="text-muted-foreground"> · {time}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            size="sm"
            variant="ghost"
            onClick={toggleLike}
            aria-pressed={likedByMe}
            className={cn(
              "h-8 px-2 gap-1.5",
              likedByMe ? "text-flag-green" : "text-muted-foreground hover:text-flag-green",
            )}
            title={likedByMe ? "Você já deu um amém hoje" : "Dar um amém"}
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

      {(() => {
        const sorted = [...comments].sort((a, b) => b.ts - a.ts);
        const preview = sorted.slice(0, 3);
        const hasMore = sorted.length > 3;
        const renderItem = (c: MuralComment) => {
          const msgLikeUsers = messageLikes.get(c.id) ?? [];
          const msgLikedByMe = !!user && msgLikeUsers.includes(user.id);
          const msgLikeCount = msgLikeUsers.length;
          return (
            <div key={c.id} className="flex items-start gap-2 group">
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
                <button
                  onClick={() => toggleMessageLike(c.id)}
                  className={cn(
                    "mt-1 flex items-center gap-1 text-[11px] transition-colors",
                    msgLikedByMe ? "text-flag-green" : "text-muted-foreground hover:text-flag-green",
                  )}
                  title={msgLikedByMe ? "Remover amém" : "Amém!"}
                >
                  <Heart className={cn("h-3 w-3", msgLikedByMe && "fill-current")} />
                  {msgLikeCount > 0 && <span className="tabular-nums">{msgLikeCount}</span>}
                </button>
              </div>
              {isAdmin && (
                <button
                  onClick={() => adminDeleteComment(c.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1"
                  aria-label="Apagar mensagem (admin)"
                  title="Apagar mensagem (admin)"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        };

        return (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Conversas das últimas 24h ({comments.length})</span>
            </div>

            {!commentsOpen && (
              <div className="space-y-2">
                {preview.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic px-1 py-1">
                    Seja o primeiro a compartilhar uma palavra.
                  </p>
                ) : (
                  preview.map(renderItem)
                )}
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => setCommentsOpen(true)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Ver todas ({comments.length})
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {commentsOpen && (
              <div className="space-y-2">
                <div ref={commentsScrollRef} className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {sorted.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic px-1 py-2">
                      Seja o primeiro a compartilhar uma palavra.
                    </p>
                  ) : (
                    [...sorted].reverse().map(renderItem)
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setCommentsOpen(false)}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  Recolher
                  <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                </button>
              </div>
            )}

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
                  disabled={!draft.trim() || sending}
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
        );
      })()}

      <p className="mt-2 text-[11px] uppercase tracking-wider text-flag-green/80 inline-flex items-center gap-1.5">
        <Sparkles className="h-3 w-3" /> Estamos juntos sobre os muros
      </p>
    </aside>
  );
};
