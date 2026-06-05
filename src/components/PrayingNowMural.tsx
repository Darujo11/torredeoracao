import { Flame, Heart, Send, Sparkles, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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

interface MuralMessage {
  id: string;
  userId: string;
  name: string;
  avatar_url?: string | null;
  text: string;
  ts: number;
}

interface MuralLike {
  userId: string;
  ts: number;
}

const OPT_IN_KEY = "praying-mural:opt-in";
const MAX_SESSION_MS = 17 * 60 * 1000;
const COMMENT_COOLDOWN_MS = 1000;
const RETENTION_MS = 24 * 60 * 60 * 1000;
const messageSchema = z.string().trim().min(1).max(240);

const initials = (name: string) =>
  name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase() || "?";

const firstName = (name: string) => name.split(/\s+/)[0];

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
  const [messages, setMessages] = useState<MuralMessage[]>([]);
  const [messageLikes, setMessageLikes] = useState<Map<string, string[]>>(new Map());
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [, forceTick] = useState(0);
  const lastSentRef = useRef(0);

  const userId = user?.id ?? null;
  const profileName = profile?.name ?? null;
  const profileAvatarUrl = profile?.avatar_url ?? null;
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = chatScrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "instant" });
  }, []);

  // Atualiza slot a cada 30s + força re-render minutário (timestamps relativos)
  useEffect(() => {
    const t = setInterval(() => setSlotIdx(currentSlotIndex()), 30000);
    const tickT = setInterval(() => forceTick((n) => n + 1), 60000);
    return () => { clearInterval(t); clearInterval(tickT); };
  }, []);

  // Remove itens expirados a cada minuto
  useEffect(() => {
    const t = setInterval(() => {
      setLikes((prev) => prev.filter((l) => within24h(l.ts)));
      setMessages((prev) => prev.filter((m) => within24h(m.ts)));
    }, 60000);
    return () => clearInterval(t);
  }, []);

  // Carrega perfil (uma vez por usuário)
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("profiles")
      .select("full_name, avatar_url, phone")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        const d = data as { full_name: string | null; avatar_url: string | null; phone: string | null } | null;
        if (!d) return setProfile({ name: "Intercessor(a)", avatar_url: null });
        const digits = (d.phone ?? "").replace(/\D/g, "");
        const looksLikePhone = d.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
        setProfile({
          name: !d.full_name || looksLikePhone ? "Intercessor(a)" : d.full_name,
          avatar_url: d.avatar_url ?? null,
        });
      });
  }, [userId]);

  // Presença em tempo real
  useEffect(() => {
    const channel = supabase.channel(`presence:slot:${slotIdx}`, {
      config: { presence: { key: userId ?? `anon-${Math.random().toString(36).slice(2, 10)}` } },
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
      if (iAmIn && userId && profileName) {
        await channel.track({
          user_id: userId,
          name: profileName,
          avatar_url: profileAvatarUrl,
          joined_at: Date.now(),
        } as Presence);
        trackTimer = setTimeout(() => {
          setIAmIn(false);
          try { localStorage.removeItem(OPT_IN_KEY); } catch { /* ignore */ }
        }, MAX_SESSION_MS);
      }
    });

    return () => {
      if (trackTimer) clearTimeout(trackTimer);
      supabase.removeChannel(channel);
    };
  }, [slotIdx, iAmIn, userId, profileName, profileAvatarUrl]);

  // Mensagens + curtidas das últimas 24h + subscriptions em tempo real
  useEffect(() => {
    const since = new Date(Date.now() - RETENTION_MS).toISOString();
    let cancelled = false;

    (async () => {
      const [{ data: msgs }, { data: lks }] = await Promise.all([
        supabase
          .from("mural_messages" as never)
          .select("id, user_id, name, avatar_url, text, created_at")
          .gte("created_at", since)
          .order("created_at", { ascending: true })
          .limit(200),
        supabase
          .from("mural_likes" as never)
          .select("user_id, created_at")
          .gte("created_at", since)
          .limit(500),
      ]);
      if (cancelled) return;

      const loadedMsgs: MuralMessage[] = ((msgs ?? []) as Array<{
        id: string; user_id: string; name: string; avatar_url: string | null; text: string; created_at: string;
      }>).map((r) => ({
        id: r.id, userId: r.user_id, name: r.name,
        avatar_url: r.avatar_url, text: r.text,
        ts: new Date(r.created_at).getTime(),
      }));
      setMessages(loadedMsgs);
      setLikes(((lks ?? []) as Array<{ user_id: string; created_at: string }>).map((r) => ({
        userId: r.user_id, ts: new Date(r.created_at).getTime(),
      })));

      const msgIds = loadedMsgs.map((m) => m.id);
      if (msgIds.length > 0) {
        const { data: mlks } = await supabase
          .from("mural_message_likes" as never)
          .select("message_id, user_id")
          .in("message_id", msgIds);
        const map = new Map<string, string[]>();
        for (const r of ((mlks ?? []) as Array<{ message_id: string; user_id: string }>)) {
          if (!map.has(r.message_id)) map.set(r.message_id, []);
          map.get(r.message_id)!.push(r.user_id);
        }
        if (!cancelled) setMessageLikes(map);
      }

      requestAnimationFrame(() => scrollToBottom());
    })();

    const channel = supabase
      .channel("mural:db")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_messages" },
        ({ new: row }: { new: Record<string, unknown> }) => {
          const ts = row.created_at ? new Date(row.created_at as string).getTime() : Date.now();
          if (!within24h(ts)) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            return [...prev, {
              id: row.id as string, userId: row.user_id as string,
              name: row.name as string, avatar_url: row.avatar_url as string | null,
              text: row.text as string, ts,
            }];
          });
          requestAnimationFrame(() => scrollToBottom(true));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_likes" },
        ({ new: row }: { new: Record<string, unknown> }) => {
          const ts = row.created_at ? new Date(row.created_at as string).getTime() : Date.now();
          if (!within24h(ts)) return;
          setLikes((prev) => [...prev, { userId: row.user_id as string, ts }]);
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mural_message_likes" },
        ({ new: row }: { new: Record<string, unknown> }) => {
          setMessageLikes((prev) => {
            const next = new Map(prev);
            const users = next.get(row.message_id as string) ?? [];
            if (users.includes(row.user_id as string)) return prev;
            next.set(row.message_id as string, [...users, row.user_id as string]);
            return next;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "mural_message_likes" },
        ({ old: row }: { old: Record<string, unknown> }) => {
          setMessageLikes((prev) => {
            const next = new Map(prev);
            next.set(
              row.message_id as string,
              (next.get(row.message_id as string) ?? []).filter((u) => u !== row.user_id),
            );
            return next;
          });
        },
      )
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, [scrollToBottom]);

  const total = presences.length;
  const likeCount = likes.length;
  const todayKey = new Date().toISOString().slice(0, 10);
  const likedByMe = !!user && likes.some(
    (l) => l.userId === user.id && new Date(l.ts).toISOString().slice(0, 10) === todayKey,
  );

  const enter = () => {
    if (!user) { toast.info("Faça login para entrar no mural ao vivo."); return; }
    try { localStorage.setItem(OPT_IN_KEY, "1"); } catch { /* ignore */ }
    setIAmIn(true);
  };

  const leave = () => {
    try { localStorage.removeItem(OPT_IN_KEY); } catch { /* ignore */ }
    setIAmIn(false);
  };

  const toggleLike = async () => {
    if (!user) { toast.info("Faça login para enviar um amém."); return; }
    if (likedByMe) return;
    const { error } = await supabase
      .from("mural_likes" as never)
      .insert({ slot_index: slotIdx, user_id: user.id } as never);
    if (error) {
      const msg = `${error.message}`.toLowerCase();
      if (msg.includes("duplicate") || msg.includes("unique")) return;
      toast.error("Falha ao curtir.");
    }
  };

  const sendMessage = async () => {
    if (!user || !profile) { toast.info("Faça login para participar do chat."); return; }
    const parsed = messageSchema.safeParse(draft);
    if (!parsed.success) { toast.error("Mensagem inválida (1–240 caracteres)."); return; }
    const now = Date.now();
    if (now - lastSentRef.current < COMMENT_COOLDOWN_MS) {
      toast.info("Aguarde um instante antes de enviar outra mensagem.");
      return;
    }
    lastSentRef.current = now;
    setSending(true);
    const prevDraft = draft;
    setDraft("");
    const { error } = await supabase.from("mural_messages" as never).insert({
      slot_index: slotIdx,
      user_id: user.id,
      name: profile.name,
      avatar_url: profile.avatar_url,
      text: parsed.data,
    } as never);
    setSending(false);
    if (error) {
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
      await supabase
        .from("mural_message_likes" as never)
        .delete()
        .eq("message_id", messageId)
        .eq("user_id", user.id);
    } else {
      const { error } = await supabase
        .from("mural_message_likes" as never)
        .insert({ message_id: messageId, user_id: user.id } as never);
      if (error && !`${error.message}`.toLowerCase().includes("unique")) {
        toast.error("Falha ao curtir.");
      }
    }
  };

  const adminDeleteMessage = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm("Apagar esta mensagem do mural?")) return;
    const prev = messages;
    setMessages((cur) => cur.filter((x) => x.id !== id));
    const { error } = await supabase.from("mural_messages" as never).delete().eq("id", id);
    if (error) {
      toast.error("Falha ao apagar.");
      setMessages(prev);
    }
  };

  // Auto opt-in se já consentiu antes
  useEffect(() => {
    try {
      if (localStorage.getItem(OPT_IN_KEY) === "1" && userId && profileName) setIAmIn(true);
    } catch { /* ignore */ }
  }, [userId, profileName]);

  const time = formatSlotTime(slotIdx * getSlotDuration());

  // Mensagens em ordem cronológica (mais antiga primeiro)
  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => a.ts - b.ts),
    [messages],
  );

  return (
    <aside
      className={cn(
        "rounded-xl border border-flag-green/40 bg-flag-green/8 overflow-hidden shadow-[0_0_24px_hsl(var(--flag-green)/0.15)]",
        className,
      )}
      aria-label="Mural de oração ao vivo"
    >
      {/* Header: status + ações */}
      <div className="px-4 py-3 md:px-5 md:py-4 border-b border-flag-green/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className={cn("relative flex h-2.5 w-2.5 shrink-0", total === 0 && "opacity-40")}>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-flag-green opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-flag-green" />
            </span>
            <p className="text-sm font-medium" aria-live="polite">
              {total === 0 ? (
                <span className="text-muted-foreground">Ninguém orando agora</span>
              ) : (
                <>
                  <span className="text-flag-green">{total}</span>{" "}
                  {total === 1 ? "intercessor orando agora" : "intercessores orando agora"}
                </>
              )}
              <span className="text-muted-foreground"> · {time}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
            {!iAmIn ? (
              <Button
                size="sm"
                onClick={enter}
                className="bg-flag-green text-background hover:bg-flag-green/90 shadow-[0_0_12px_hsl(var(--flag-green)/0.35)]"
              >
                <Flame className="h-3.5 w-3.5 mr-1.5" /> Estou orando
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={leave}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5 mr-1.5" /> Sair
              </Button>
            )}
          </div>
        </div>

        {/* Quem está online — avatar + primeiro nome */}
        {total > 0 && (
          <div className="mt-3 flex items-end gap-3 overflow-x-auto pb-0.5 scrollbar-none">
            <TooltipProvider delayDuration={150}>
              {presences.map((p) => (
                <Tooltip key={p.user_id}>
                  <TooltipTrigger asChild>
                    <div className="flex flex-col items-center gap-1 shrink-0 cursor-default">
                      <div className="relative">
                        <Avatar className="h-8 w-8 ring-2 ring-background border border-flag-green/40">
                          <AvatarImage src={p.avatar_url ?? undefined} />
                          <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-[10px]">
                            {initials(p.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-flag-green border-2 border-background" />
                      </div>
                      <span className="text-[10px] text-muted-foreground max-w-[52px] truncate leading-none text-center">
                        {p.user_id === user?.id ? "Você" : firstName(p.name)}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    {p.name}{p.user_id === user?.id ? " (você)" : ""}
                  </TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
          </div>
        )}
      </div>

      {/* Área de chat */}
      <div
        ref={chatScrollRef}
        className="flex flex-col gap-2 px-4 py-3 overflow-y-auto max-h-72 md:max-h-80"
      >
        {sortedMessages.length === 0 ? (
          <p className="text-xs text-muted-foreground italic text-center py-6">
            Seja o primeiro a compartilhar uma palavra de fé.
          </p>
        ) : (
          sortedMessages.map((msg, i) => {
            const isMe = msg.userId === user?.id;
            const msgLikeUsers = messageLikes.get(msg.id) ?? [];
            const msgLikedByMe = !!user && msgLikeUsers.includes(user.id);
            const msgLikeCount = msgLikeUsers.length;
            const prevMsg = sortedMessages[i - 1];
            const grouped = prevMsg?.userId === msg.userId;

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex items-end gap-2 group",
                  isMe ? "flex-row-reverse" : "flex-row",
                  grouped ? "mt-0.5" : "mt-2",
                )}
              >
                {/* Avatar (oculto quando agrupado) */}
                <div className="w-7 shrink-0">
                  {!grouped && (
                    <Avatar className="h-7 w-7 border border-flag-green/20">
                      <AvatarImage src={msg.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-[10px]">
                        {initials(msg.name)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>

                {/* Balão */}
                <div className={cn("flex flex-col gap-0.5 max-w-[75%]", isMe ? "items-end" : "items-start")}>
                  {!grouped && (
                    <span className="text-[10px] text-muted-foreground px-1">
                      {isMe ? "Você" : msg.name}
                    </span>
                  )}
                  <div
                    className={cn(
                      "rounded-2xl px-3 py-1.5",
                      isMe
                        ? "bg-flag-green/20 border border-flag-green/30 rounded-br-sm"
                        : "bg-background/60 border border-border/40 rounded-bl-sm",
                    )}
                  >
                    <p className="text-sm break-words whitespace-pre-wrap leading-snug">{msg.text}</p>
                    <div className={cn("flex items-center gap-1.5 mt-1", isMe ? "justify-end" : "justify-start")}>
                      <button
                        onClick={() => toggleMessageLike(msg.id)}
                        className={cn(
                          "flex items-center gap-0.5 text-[10px] transition-colors",
                          msgLikedByMe ? "text-flag-green" : "text-muted-foreground/50 hover:text-flag-green",
                        )}
                        title={msgLikedByMe ? "Remover amém" : "Amém!"}
                      >
                        <Heart className={cn("h-3 w-3", msgLikedByMe && "fill-current")} />
                        {msgLikeCount > 0 && <span className="tabular-nums">{msgLikeCount}</span>}
                      </button>
                      <span className="text-[10px] text-muted-foreground/40">{relTime(msg.ts)}</span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => adminDeleteMessage(msg.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground/40 hover:text-destructive p-1 mb-5"
                    aria-label="Apagar mensagem"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Input de mensagem */}
      <div className="px-4 py-3 border-t border-flag-green/20">
        {user ? (
          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            className="flex items-center gap-2"
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, 240))}
              placeholder="Escreva uma palavra de fé…"
              maxLength={240}
              className="h-9 text-sm bg-background/40 border-border/40 focus-visible:border-flag-green/50"
              aria-label="Enviar mensagem no mural"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
              }}
            />
            <Button
              type="submit"
              size="sm"
              disabled={!draft.trim() || sending}
              className="h-9 w-9 p-0 shrink-0 bg-flag-green text-background hover:bg-flag-green/90"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        ) : (
          <p className="text-xs text-muted-foreground italic text-center py-1">
            Faça login para participar do chat.
          </p>
        )}
        <p className="mt-2 text-[11px] uppercase tracking-wider text-flag-green/70 inline-flex items-center gap-1.5">
          <Sparkles className="h-3 w-3" /> Estamos juntos sobre os muros
        </p>
      </div>
    </aside>
  );
};
