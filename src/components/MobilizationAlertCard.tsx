// Card persistente do alerta de mobilização — visível por 24h após o envio.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Heart, Megaphone, MessageCircle, Send, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatSlotTime } from "@/lib/prayer-data";
import { getSlotDuration, useSlotDuration } from "@/lib/prayer-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { z } from "zod";

interface AlertRow {
  id: string;
  message: string;
  empty_slot_indexes: number[] | null;
  created_at: string;
}

interface MobLike {
  userId: string;
}

interface MobComment {
  id: string;
  userId: string;
  name: string;
  avatar_url?: string | null;
  text: string;
  createdAt: string;
}

const DISMISS_KEY = "mobilization-alert:dismissed";
const TTL_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 1500;
const commentSchema = z.string().trim().min(1).max(280);

const initials = (name: string) =>
  name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase() || "?";

const relTime = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return "agora";
  if (d < 3600) return `${Math.floor(d / 60)}min`;
  if (d < 86400) return `${Math.floor(d / 3600)}h`;
  return `${Math.floor(d / 86400)}d`;
};

interface Props {
  className?: string;
}

export const MobilizationAlertCard = ({ className }: Props) => {
  useSlotDuration();
  const { user } = useAuth();
  const { isAdmin } = useUserRole();

  const [item, setItem] = useState<AlertRow | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try { return localStorage.getItem(DISMISS_KEY); } catch { return null; }
  });
  const [expandedMsg, setExpandedMsg] = useState(false);

  // reactions
  const [likes, setLikes] = useState<MobLike[]>([]);
  const [comments, setComments] = useState<MobComment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const lastSentRef = useRef(0);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);

  // profile para comentar
  const [profile, setProfile] = useState<{ name: string; avatar_url: string | null } | null>(null);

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

  const load = async () => {
    const { data } = await supabase
      .from("mobilization_alerts")
      .select("id, message, empty_slot_indexes, created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) { setItem(null); return; }
    const ageMs = Date.now() - new Date((data as any).created_at).getTime();
    if (ageMs > TTL_MS) { setItem(null); return; }
    setItem(data as any);
  };

  const loadReactions = async (alertId: string) => {
    const [{ data: lks }, { data: cms }] = await Promise.all([
      supabase.from("mobilization_likes" as any).select("user_id").eq("alert_id", alertId),
      supabase.from("mobilization_comments" as any)
        .select("id, user_id, name, text, created_at")
        .eq("alert_id", alertId)
        .order("created_at", { ascending: true }),
    ]);
    setLikes((lks ?? []).map((r: any) => ({ userId: r.user_id })));
    setComments((cms ?? []).map((r: any) => ({
      id: r.id, userId: r.user_id, name: r.name,
      text: r.text, createdAt: r.created_at,
    })));
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("mobilization-alerts-card")
      .on("postgres_changes", { event: "*", schema: "public", table: "mobilization_alerts" }, () => load())
      .subscribe();
    const t = setInterval(load, 10 * 60 * 1000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, []);

  // Carrega e escuta reações quando o alerta muda
  useEffect(() => {
    if (!item) return;
    loadReactions(item.id);

    const ch = supabase
      .channel(`mob-reactions:${item.id}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "mobilization_likes", filter: `alert_id=eq.${item.id}` },
        ({ new: row }: any) => setLikes((prev) => {
          if (prev.some((l) => l.userId === row.user_id)) return prev;
          return [...prev, { userId: row.user_id }];
        }),
      )
      .on("postgres_changes",
        { event: "DELETE", schema: "public", table: "mobilization_likes", filter: `alert_id=eq.${item.id}` },
        ({ old: row }: any) => setLikes((prev) => prev.filter((l) => l.userId !== row.user_id)),
      )
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "mobilization_comments", filter: `alert_id=eq.${item.id}` },
        ({ new: row }: any) => {
          setComments((prev) => {
            if (prev.some((c) => c.id === row.id)) return prev;
            return [...prev, { id: row.id, userId: row.user_id, name: row.name, text: row.text, createdAt: row.created_at }];
          });
          requestAnimationFrame(() => commentsEndRef.current?.scrollIntoView({ behavior: "smooth" }));
        },
      )
      .on("postgres_changes",
        { event: "DELETE", schema: "public", table: "mobilization_comments", filter: `alert_id=eq.${item.id}` },
        ({ old: row }: any) => setComments((prev) => prev.filter((c) => c.id !== row.id)),
      )
      .subscribe();

    return () => { supabase.removeChannel(ch); };
  }, [item?.id]);

  if (!item || dismissedId === item.id) return null;

  const slots = item.empty_slot_indexes ?? [];
  const dur = getSlotDuration();
  const preview = slots.slice(0, 4).map((i) => formatSlotTime(i * dur));
  const more = slots.length > 4 ? slots.length - 4 : 0;

  const likedByMe = !!user && likes.some((l) => l.userId === user.id);
  const likeCount = likes.length;
  const commentCount = comments.length;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, item.id); } catch {}
    setDismissedId(item.id);
  };

  const goToGrid = () => {
    document.getElementById("grade-slots")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleLike = async () => {
    if (!user) { toast.info("Faça login para reagir."); return; }
    if (likedByMe) {
      await supabase.from("mobilization_likes" as any).delete()
        .eq("alert_id", item.id).eq("user_id", user.id);
    } else {
      const { error } = await supabase.from("mobilization_likes" as any)
        .insert({ alert_id: item.id, user_id: user.id } as any);
      if (error && !error.message.includes("unique")) {
        toast.error("Falha ao curtir.");
      }
    }
  };

  const sendComment = async () => {
    if (!user || !profile) { toast.info("Faça login para comentar."); return; }
    const parsed = commentSchema.safeParse(draft);
    if (!parsed.success) { toast.error("Comentário inválido (1–280 caracteres)."); return; }
    const now = Date.now();
    if (now - lastSentRef.current < COOLDOWN_MS) { toast.info("Aguarde um instante."); return; }
    lastSentRef.current = now;
    setSending(true);
    const prevDraft = draft;
    setDraft("");
    const { error } = await supabase.from("mobilization_comments" as any).insert({
      alert_id: item.id,
      user_id: user.id,
      name: profile.name,
      text: parsed.data,
    } as any);
    setSending(false);
    if (error) {
      toast.error("Falha ao enviar.");
      setDraft(prevDraft);
      lastSentRef.current = 0;
    }
  };

  const deleteComment = async (id: string) => {
    if (!confirm("Apagar este comentário?")) return;
    await supabase.from("mobilization_comments" as any).delete().eq("id", id);
  };

  return (
    <div
      role="status"
      className={cn(
        "relative rounded-2xl border border-secondary/40 overflow-hidden",
        "bg-gradient-to-r from-secondary/25 via-secondary/10 to-secondary/25",
        "shadow-glow",
        className,
      )}
    >
      {/* ── Cabeçalho da mensagem ── */}
      <div className="flex items-start gap-3 p-4">
        <div className="rounded-full bg-secondary/30 p-2 shrink-0">
          <Megaphone className="h-4 w-4 text-secondary animate-pulse" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-wider text-secondary font-semibold mb-1">
            Mobilização
          </p>
          <p className={cn(
            "text-sm text-foreground/90 whitespace-pre-line break-words",
            !expandedMsg && item.message.length > 200 && "line-clamp-3",
            item.message.length > 200 ? "mb-1" : "mb-2",
          )}>
            {item.message}
          </p>
          {item.message.length > 200 && (
            <button
              onClick={() => setExpandedMsg((v) => !v)}
              className="text-xs text-secondary hover:underline mb-2"
            >
              {expandedMsg ? "ver menos" : "ver mais"}
            </button>
          )}
          {slots.length > 0 && (
            <p className="text-xs text-muted-foreground mb-3">
              Turnos vagos: <span className="text-foreground/80">{preview.join(" • ")}</span>
              {more > 0 && <span> (+{more})</span>}
            </p>
          )}

          {/* ── Ações ── */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="outline" onClick={goToGrid}>
              Ver grade <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>

            {/* Curtir */}
            <button
              onClick={toggleLike}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors border",
                likedByMe
                  ? "border-secondary/60 bg-secondary/15 text-secondary"
                  : "border-border/50 text-muted-foreground hover:border-secondary/40 hover:text-secondary",
              )}
              title={likedByMe ? "Remover amém" : "Amém!"}
            >
              <Heart className={cn("h-3.5 w-3.5", likedByMe && "fill-current")} />
              <span className="tabular-nums">{likeCount > 0 ? likeCount : ""} Amém</span>
            </button>

            {/* Comentários toggle */}
            <button
              onClick={() => setCommentsOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border border-border/50 text-muted-foreground hover:border-secondary/40 hover:text-secondary transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="tabular-nums">{commentCount > 0 ? commentCount : ""} Comentários</span>
              <ChevronDown className={cn("h-3 w-3 transition-transform", commentsOpen && "rotate-180")} />
            </button>
          </div>
        </div>

        {/* Fechar */}
        <button
          onClick={dismiss}
          aria-label="Fechar mobilização"
          className="text-muted-foreground hover:text-foreground p-1 -m-1 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Seção de comentários ── */}
      {commentsOpen && (
        <div className="border-t border-secondary/20 px-4 pb-4 pt-3 space-y-3">
          {/* Lista */}
          {comments.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">Seja o primeiro a comentar.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 group">
                  <Avatar className="h-6 w-6 shrink-0 border border-secondary/20">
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
                      <span className="text-[10px] text-muted-foreground shrink-0">{relTime(c.createdAt)}</span>
                    </div>
                    <p className="text-sm break-words whitespace-pre-wrap">{c.text}</p>
                  </div>
                  {(isAdmin || c.userId === user?.id) && (
                    <button
                      onClick={() => deleteComment(c.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1 shrink-0"
                      title="Apagar comentário"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <div ref={commentsEndRef} />
            </div>
          )}

          {/* Input */}
          {user ? (
            <form
              onSubmit={(e) => { e.preventDefault(); sendComment(); }}
              className="flex items-center gap-2"
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 280))}
                placeholder="Escreva um amém ou palavra de fé…"
                maxLength={280}
                className="h-9 text-sm bg-background/40"
                aria-label="Comentar na mobilização"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!draft.trim() || sending}
                className="h-9 bg-gradient-gold text-secondary-foreground shadow-glow shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              Faça login para curtir e comentar.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
